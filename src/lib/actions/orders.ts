'use server'

import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db } from '@/db'
import type { OrderStatus } from '@/db/schema'
import { cartItems, carts, orderItems, orderStatusEvents, orders, payments } from '@/db/schema'
import { invalidateOrders, invalidateShop, parseOrError } from '@/lib/actions/kit'
import { bumpCartItem, getCartLines, getOrCreateCart, resolveCartPromo } from '@/lib/cart'
import { deliveryFeeFor } from '@/lib/delivery'
import { isUuid } from '@/lib/id'
import { logger } from '@/lib/logger'
import { getRequestId } from '@/lib/request-id'

const log = logger.child({ component: 'orders' })

import { cancelOrderCore, transitionOrderStatus } from '@/lib/order-transition'
import { startOnlinePayment } from '@/lib/payments/online'
import type { CheckoutFormValues } from '@/lib/schemas/checkout'
import { checkoutFormSchema } from '@/lib/schemas/checkout'
import { enforceNotBlocked, getSession, requireAdmin } from '@/lib/session'
import { getDeliverySettings } from '@/lib/settings'
import type { ActionResult } from '@/lib/types'
import { hasActivePaymentProvider } from '@/queries/payments'

export type CreateOrderPayload = CheckoutFormValues

/** payUrl доезжает только для онлайн-оплаты: редирект на страницу провайдера (этап 9) */
export type CreateOrderResult = { orderId: string; payUrl?: string }

/**
 * createOrder: состав из корзины в БД (не из клиента), снапшот цен,
 * ревалидация промокода И способа оплаты на сервере, транзакция,
 * revalidateTag('orders') (§5.10 + гриллинг этапа 1).
 * Валидация — та же zod-схема, что и на клиенте (единственный источник правил),
 * но парсим её ЗДЕСЬ: данные из клиента не доверяем (§5.10).
 * Оплата (этап 9, Q15/Q20): online ревалидируется против payment_methods
 * (паттерн промокода) — выключенный пока форма была открыта, отсекается здесь.
 */
export async function createOrder(
	payload: CreateOrderPayload,
): Promise<ActionResult<CreateOrderResult>> {
	await enforceNotBlocked() // бан/архив режут мутации (этап 5, Q14); гость проходит
	const parsed = parseOrError(checkoutFormSchema, payload, 'Проверьте данные заказа')
	if (parsed.data === null) return parsed
	const { customerName, phone, fulfillment, address, comment, paymentMethod } = parsed.data

	// ревалидация способа оплаты: on_receipt валиден всегда; online — только
	// при ≥1 активном провайдере (Q20: оба выключены → мягкий отказ до создания заказа)
	if (paymentMethod === 'online' && !(await hasActivePaymentProvider())) {
		return { data: null, error: 'Онлайн-оплата временно недоступна' }
	}

	const cart = await getOrCreateCart()
	const lines = await getCartLines(cart.id)
	if (lines.length === 0) {
		return { data: null, error: 'Корзина пуста' }
	}

	// Ревалидация промокода — resolveCartPromo (этап 17): состояние → состав,
	// протухшее снимается с корзины, заказ НЕ создаётся (Q12) — в одной точке
	const resolved = await resolveCartPromo(cart.id, cart.promoId, lines)
	if (resolved.data === null) return resolved
	const { promoId, discount: discountAmount } = resolved.data

	const subtotal = lines.reduce((sum, line) => sum + line.product.price * line.qty, 0)
	const delivery = await getDeliverySettings()
	// Порог бесплатной доставки — от суммы товаров ДО скидки; самовывоз всегда 0
	const deliveryFee = deliveryFeeFor(fulfillment, subtotal, delivery)

	const session = await getSession()

	// сумма платежа = всё уже посчитано сервером (скидка от корзины, доставка от settings)
	const paymentAmount = subtotal - discountAmount + deliveryFee
	let payUrl: string | undefined

	const orderId = await db.transaction(async (tx) => {
		const [order] = await tx
			.insert(orders)
			.values({
				userId: session?.user.id ?? null,
				customerName,
				phone,
				fulfillment,
				address: fulfillment === 'delivery' ? address : null,
				comment: comment || null,
				promoId,
				discountAmount,
				deliveryFee,
				status: 'created',
				paymentStatus: 'pending',
				paymentMethod,
			})
			.returning({ id: orders.id })

		await tx.insert(orderItems).values(
			lines.map((line) => ({
				orderId: order.id,
				productId: line.product.id,
				name: line.product.name, // снапшот названия и цены из БД
				price: line.product.price,
				qty: line.qty,
			})),
		)

		// история статусов (этап 4, Q15a): первая строка — момент создания;
		// писатели последующих смен — cancelOrder / этап 5 / этап 10
		await tx.insert(orderStatusEvents).values({ orderId: order.id, status: 'created' })

		// онлайн-оплата: строка payment рождается вместе с заказом (Q2 — одна
		// на заказ); externalId допишет initiate после коммита
		if (paymentMethod === 'online') {
			await tx.insert(payments).values({ orderId: order.id, amount: paymentAmount })
		}

		// корзина очищена после оформления
		await tx.delete(cartItems).where(eq(cartItems.cartId, cart.id))
		await tx.update(carts).set({ promoId: null }).where(eq(carts.id, cart.id))

		return order.id
	})

	// initiate + жизнь payment-строки — startOnlinePayment (этап 15, ВНЕ tx
	// заказа: внешний вызов не живёт в транзакциях, §5.10). Провал не откатывает
	// заказ (Q8): payment-строка есть, externalId допишет confirm при попытке
	// оплаты, пользователь платит через CTA на трекинге
	if (paymentMethod === 'online') {
		const started = await startOnlinePayment({ orderId, amount: paymentAmount })
		if (started.kind === 'started') {
			payUrl = started.redirectUrl
		} else {
			// осознанно warn (не error): handled-деградация — заказ жив, оплату
			// клиент сделает позже через CTA на трекинге; conflict на свежей
			// строке — аномалия, та же деградация
			log.warn(
				{ orderId, kind: started.kind, requestId: await getRequestId() },
				'createOrder: initiate не удался — оплата позже через CTA',
			)
		}
	}

	// Server Action + read-your-own-writes — invalidateOrders (§5.3)
	invalidateOrders('/')
	return { data: payUrl ? { orderId, payUrl } : { orderId }, error: null }
}

/**
 * Повтор заказа (2026-11-16): позиции снапшота → текущая корзина (qty суммируются
 * с капом MAX_QTY). Доступ как у квитанции — владелец или uuid-ссылка (гостю тоже
 * можно: повтор уедет в гостевую корзину). Удалённые товары (productId = null через
 * onDelete: set null) пропускаются — added считает только добавленные позиции.
 */
export async function repeatOrder(orderId: string): Promise<ActionResult<{ added: number }>> {
	await enforceNotBlocked()
	// кривой uuid роняет запрос в Postgres — отсекаем до БД (§5.24)
	if (!isUuid(orderId)) return { data: null, error: 'Заказ не найден' }

	const [order] = await db.select({ id: orders.id }).from(orders).where(eq(orders.id, orderId))
	if (!order) return { data: null, error: 'Заказ не найден' }

	const items = await db
		.select({ productId: orderItems.productId, qty: orderItems.qty })
		.from(orderItems)
		.where(eq(orderItems.orderId, orderId))

	const cart = await getOrCreateCart()

	let added = 0
	await db.transaction(async (tx) => {
		for (const item of items) {
			if (!item.productId) continue // товар удалён из каталога — повторить позицию нельзя
			await bumpCartItem(tx, cart.id, item.productId, item.qty)
			added += 1
		}
	})

	invalidateShop()
	return { data: { added }, error: null }
}

/**
 * Отмена клиентом (этап 4, гриллинг Q12): легальность — матрица cancelPath,
 * исполнение — cancelOrderCore (этап 15; оплаченный онлайн — refund-ветка
 * этапа 14). Доступ — как у страницы: владелец или держатель uuid-ссылки,
 * отдельной проверки сессии нет. Гонка гасится conditional UPDATE
 * (тексты — дословно, этап 4).
 */
export async function cancelOrder(orderId: string): Promise<ActionResult<{ cancelled: true }>> {
	await enforceNotBlocked()

	const result = await cancelOrderCore(orderId, 'customer', {
		raceError: 'Заказ уже в работе — отменить нельзя',
	})
	if (result.data) revalidatePath('/orders')
	return result.data === null ? result : { data: { cancelled: true }, error: null }
}

/**
 * Смена статуса админкой (этап 5, Q3): тонкая обёртка над ядром
 * transitionOrderStatus (этап 10, Q3) — здесь только auth и кеш-вызовы,
 * все гварды/транзакция/события/SMS живут в ядре и общие с автоджобой.
 */
export async function updateOrderStatus(
	orderId: string,
	next: string,
): Promise<ActionResult<{ status: OrderStatus }>> {
	await requireAdmin() // живой гвард (этап 5, Q14); не-admin → срез сессии + /login

	const result = await transitionOrderStatus(orderId, next)
	if (result.data) {
		// Server Action + read-your-own-writes — invalidateOrders (§5.3)
		invalidateOrders('/admin/orders')
	}
	return result
}
