import { withTransaction } from '@/db'
import type { OrderStatus } from '@/db/schema'
import { isUuid } from '@/lib/id'
import { logger } from '@/lib/logger'
import { orderReadySms } from '@/lib/notifications/order-ready'
import {
	cancellableFor,
	cancelPath,
	fulfillmentOf,
	isOrderStatus,
	kitchenGated,
	nextStatuses,
	type OrderCanceller,
} from '@/lib/order-timeline'
import { getPaymentProvider } from '@/lib/payments'
import { notificationRepository } from '@/queries/notifications'
import { orderRepository } from '@/queries/orders'
import { paymentRepository } from '@/queries/payments'
import type { ActionResult } from '@/types/action-result'

const log = logger.child({ component: 'order-transition' })

/**
 * Ядро жизненного цикла Заказа (этапы 10/15) — без auth и без кеш-вызовов:
 * auth в обёртках (action: requireAdmin/enforceNotBlocked; джоба: системный
 * вызов), кеш в action-обёртке (джоба вне request-контекста).
 *
 * **transitionOrderStatus** — forward-переходы (админка и автоджоба через ОДИН
 * набор гвардов — «любая смена статуса пишет событие» по построению). Гварды
 * (унаследованы, тексты ошибок — дословно, UX админки не меняется): карта
 * nextStatuses (вперёд по своему fulfillment; отмены маршрутизируются дальше),
 * кухня не стартует неоплаченный онлайн-заказ (этап 9, Q18), сбор on_receipt
 * при передаче (этап 9, Q21). Гонка гасится conditional UPDATE (паттерн
 * cancelOrder). SMS «заказ готов» — строка аутбокса в той же транзакции
 * (этап 10, Q6): заказ проходит ready ровно один раз, значит строка рождается
 * ровно одна.
 *
 * **cancelOrderCore** (этап 15, было: lib/payments/refund.ts + гварды здесь —
 * «легальность в трёх местах, транзакция в двух») — ВСЕ отмены Заказа одним
 * module: легальность — чистая матрица cancelPath (order-timeline.ts),
 * исполнение здесь. Владеет транзакцией сама — callers (action клиента,
 * админский переход, рол автоджобы) tx в руках не держат (осознанная
 * асимметрия с timeoutExpiredOrder, встроенным в tx вебхука).
 * - unpaid: tx conditional UPDATE (WHERE по всему множеству отменяемых
 *   статусов — гонка «перешёл в preparing» не запрещает вендорскую отмену) +
 *   событие;
 * - refund (paid + online): tx1 отмена+refunding+событие → provider.refund()
 *   ВНЕ tx (мок мгновенный, настоящий — асинхронный, подтверждение webhook'ом
 *   refunded) → tx2 refunding→refunded conditional + order-level refunded
 *   (чип «Возвращено» через существующий поллинг-DTO, спека #8). Провал
 *   refund() между tx1 и tx2 оставляет refunding — warn (разбор вручную:
 *   webhook догонит / админ);
 * - «Оплаченный заказ отменить нельзя» — матрица гасит on_receipt+paid
 *   (страховка этапа 14: деньги получены при передаче).
 * Дословные тексты гонок сохранены у callers (этап 4 / этап 10) через
 * opts.raceError.
 */

export async function transitionOrderStatus(
	orderId: string,
	next: string,
): Promise<ActionResult<{ status: OrderStatus }>> {
	// кривой uuid роняет запрос в Postgres — отсекаем до БД (§5.24)
	if (!isUuid(orderId)) return { data: null, error: 'Заказ не найден' }
	if (!isOrderStatus(next)) return { data: null, error: 'Недопустимый статус' }

	// отмены — единая операция (этап 15): матрица cancelPath авторитетна,
	// здесь только маршрутизация (опции отмен в select рендерит nextStatuses)
	if (next === 'cancelled_by_customer' || next === 'cancelled_by_vendor') {
		const cancelled = await cancelOrderCore(
			orderId,
			next === 'cancelled_by_customer' ? 'customer' : 'vendor',
			{ raceError: 'Статус уже изменён — обновите список' },
		)
		if (cancelled.data === null) return cancelled
		return { data: { status: next }, error: null }
	}

	const order = await orderRepository.findForTransition(orderId)
	if (!order) return { data: null, error: 'Заказ не найден' }
	if (!isOrderStatus(order.status)) return { data: null, error: 'Заказ в недопустимом статусе' }

	const fulfillment = fulfillmentOf(order.fulfillment)
	if (!nextStatuses(order.status, fulfillment).includes(next)) {
		return { data: null, error: 'Недопустимый переход статуса' }
	}

	// этап 9, Q18: кухня не стартует неоплаченный онлайн-заказ — оплата резервом
	// (kitchenGated — инвариант в одной точке, этап 18: админ-селект фильтрует
	// опции тем же предикатом). Живой отказ админом неоплаченного не гвардится —
	// человек решает сам (cancel-ветка выше уходит в cancelOrderCore/матрицу)
	if (next === 'preparing' && kitchenGated(order)) {
		return { data: null, error: 'Заказ ожидает оплаты' }
	}

	// этап 9, Q21: при получении деньги собраны в момент передачи — доставка/выдача
	// оплаченного on_receipt-заказа переворачивает paymentStatus в той же транзакции
	const collectOnReceipt =
		order.paymentMethod === 'on_receipt' &&
		order.paymentStatus === 'pending' &&
		(next === 'delivered' || next === 'picked_up')

	const updated = await withTransaction(async (tx) => {
		const applied = await orderRepository.transition(
			orderId,
			order.status,
			next,
			collectOnReceipt,
			tx,
		)
		if (!applied) return false // гонка: статус ушёл вперёд между select и update

		await orderRepository.createStatusEvent(orderId, next, tx)

		// SMS «заказ готов» — аутбокс в той же транзакции, что и событие (§5.16):
		// откатится вместе со статусом, дубли не рождаются (ready проходится один раз)
		if (next === 'ready') {
			await notificationRepository.create(
				{
					channel: 'sms',
					event: 'order.ready',
					payload: {
						to: order.phone,
						text: orderReadySms(orderId, fulfillment),
						orderId,
						fulfillment,
					},
				},
				tx,
			)
		}
		return true
	})

	if (!updated) return { data: null, error: 'Статус уже изменён — обновите список' }

	return { data: { status: next }, error: null }
}

/**
 * Все сценарии отмены — для обоих callers (action клиента, админский переход,
 * рол автоджобы). Возвращает { cancelled, refunded } — баннеры/чипы клиентов
 * различают «отменено» и «деньги вернулись» (этап 14).
 */
export async function cancelOrderCore(
	orderId: string,
	cancelledBy: OrderCanceller,
	opts?: { raceError?: string },
): Promise<ActionResult<{ cancelled: true; refunded: boolean }>> {
	// дословные тексты гонок сохранены у callers (этап 4 / этап 10)
	const raceError = opts?.raceError ?? 'Статус уже изменён — обновите страницу'
	if (!isUuid(orderId)) return { data: null, error: 'Заказ не найден' }

	const order = await orderRepository.findForCancel(orderId)
	if (!order) return { data: null, error: 'Заказ не найден' }
	if (!isOrderStatus(order.status)) return { data: null, error: 'Заказ в недопустимом статусе' }

	// легальность — чистая матрица (order-timeline.ts): статусы + оплата
	const path = cancelPath(cancelledBy, order.status, order.paymentMethod, order.paymentStatus)
	if (path.data === null) return { data: null, error: path.error }

	const nextStatus = cancelledBy === 'customer' ? 'cancelled_by_customer' : 'cancelled_by_vendor'
	const targetStatuses = [...cancellableFor(cancelledBy)]

	if (path.data === 'refund') {
		const payment = await paymentRepository.findForRefund(orderId)
		if (!payment?.externalId) {
			return { data: null, error: 'Платёж не найден — возврат невозможен' }
		}
		const provider = getPaymentProvider()
		if (!provider.refund) {
			return { data: null, error: 'Провайдер оплаты не поддерживает возврат' }
		}

		const cancelled = await withTransaction(async (tx) => {
			const applied = await orderRepository.cancel(
				orderId,
				targetStatuses,
				nextStatus,
				{ paidOnly: true },
				tx,
			)
			if (!applied) return false // гонка: статус ушёл вперёд
			await paymentRepository.markRefunding(payment.id, tx)
			await orderRepository.createStatusEvent(orderId, nextStatus, tx)
			return true
		})
		if (!cancelled) return { data: null, error: raceError }

		// ВНЕ транзакции: внешний вызов провайдера (types.ts). Мок мгновенен;
		// настоящий — асинхронен, refunded придёт webhook'ом.
		try {
			await provider.refund({ externalId: payment.externalId, amount: payment.amount })
		} catch (error) {
			// платёж остаётся refunding — разбор вручную; настоящий провайдер
			// догонит webhook'ом refunded, повторный refund() — руками админа
			log.warn(
				{ err: error, paymentId: payment.id },
				'[refund] provider.refund провалился — платёж остался в refunding',
			)
			return { data: { cancelled: true, refunded: false }, error: null }
		}
		await paymentRepository.markRefundCompleted(payment.id)
		// order-level paymentStatus → refunded: чип «Возвращено» доезжает
		// существующим поллинг-DTO без его расширения (спека #8)
		await paymentRepository.markOrderRefunded(orderId)

		return { data: { cancelled: true, refunded: true }, error: null }
	}

	// Неоплаченный — прежний путь отмены (этап 4), conditional UPDATE по
	// множеству отменяемых статусов (гонка «кухня шагнула» вендорскую отмену
	// не запрещает — легальность решает матрица, не мгновенный срез)
	const cancelled = await withTransaction(async (tx) => {
		const applied = await orderRepository.cancel(orderId, targetStatuses, nextStatus, undefined, tx)
		if (!applied) return false
		await orderRepository.createStatusEvent(orderId, nextStatus, tx)
		return true
	})
	if (!cancelled) return { data: null, error: raceError }
	return { data: { cancelled: true, refunded: false }, error: null }
}
