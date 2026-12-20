import { and, asc, eq, inArray, lt, ne, notInArray } from 'drizzle-orm'
import { type DbExecutor, db } from '@/db'
import type { Order, Payment, PaymentMethod } from '@/db/schema'
import { orders, paymentMethods, payments } from '@/db/schema'
import { ACTIVE_STATUSES } from '@/lib/order-timeline'
import { paymentWindowCutoff } from '@/lib/payments/window'

/**
 * Терминальные отмены заказа — платёж разрешить нельзя (Q5: paid на отменённом
 * не появится). Живёт рядом с RG-предикатами, которые его употребляют.
 */
export const CANCELLED_ORDER_STATUSES = [
	'cancelled_by_customer',
	'cancelled_by_vendor',
	'cancelled_by_timeout',
] as const

export type PayContext = {
	order: Order
	payment: Payment | null
	providers: PaymentMethod[]
}

// ─── Чтения ─────────────────────────────────────────────────────────────────

export async function getPayContext(orderId: string): Promise<PayContext | null> {
	const [order] = await db.select().from(orders).where(eq(orders.id, orderId))
	if (!order) return null

	const [payment] = await db.select().from(payments).where(eq(payments.orderId, orderId))
	const providers = await db
		.select()
		.from(paymentMethods)
		.where(and(eq(paymentMethods.isActive, true)))
		.orderBy(asc(paymentMethods.position))

	return { order, payment: payment ?? null, providers }
}

export async function hasActivePaymentProvider(): Promise<boolean> {
	const [found] = await db
		.select({ id: paymentMethods.id })
		.from(paymentMethods)
		.where(eq(paymentMethods.isActive, true))
		.limit(1)
	return found !== undefined
}

export async function getPaymentProviders() {
	return await db.select().from(paymentMethods).orderBy(asc(paymentMethods.position))
}

export type PaymentProvider = Awaited<ReturnType<typeof getPaymentProviders>>[number]

/** Строка payment для события webhook'а (идемпотентное применение) */
export async function findPaymentById(paymentId: string): Promise<Payment | null> {
	const [payment] = await db.select().from(payments).where(eq(payments.id, paymentId))
	return payment ?? null
}

/** Срез заказа для гвардов события: терминальная отмена и просрочка Окна оплаты */
export async function getOrderForPaymentEvent(orderId: string) {
	const [order] = await db
		.select({
			id: orders.id,
			status: orders.status,
			paymentStatus: orders.paymentStatus,
			paymentMethod: orders.paymentMethod,
			createdAt: orders.createdAt,
		})
		.from(orders)
		.where(eq(orders.id, orderId))
	return order ?? null
}

/** Строка payment по заказу (старт оплаты; одна на заказ — Q2) */
export async function findPaymentIdByOrderId(orderId: string): Promise<string | null> {
	const [payment] = await db
		.select({ id: payments.id })
		.from(payments)
		.where(eq(payments.orderId, orderId))
	return payment?.id ?? null
}

/** Платёж к возврату: caller гвардит !externalId (строка без initiate не возвращается) */
export async function findPaymentForRefund(
	orderId: string,
): Promise<{ id: string; externalId: string | null; amount: number } | null> {
	const [payment] = await db
		.select({ id: payments.id, externalId: payments.externalId, amount: payments.amount })
		.from(payments)
		.where(eq(payments.orderId, orderId))
	return payment ?? null
}

/** Способ оплаты по коду (страница админки тумблерит по code) */
export async function findPaymentMethodByCode(code: string): Promise<PaymentMethod | null> {
	const [found] = await db.select().from(paymentMethods).where(eq(paymentMethods.code, code))
	return found ?? null
}

/**
 * Тумблер способа оплаты: WHERE isActive <> target — повторный клик по уже
 * выставленному тумблеру ничего не пишет (0 строк = идемпотентный успех).
 */
export async function togglePaymentMethodActive(
	tx: DbExecutor,
	code: string,
	isActive: boolean,
): Promise<number> {
	const rows = await tx
		.update(paymentMethods)
		.set({ isActive })
		.where(and(eq(paymentMethods.code, code), ne(paymentMethods.isActive, isActive)))
		.returning({ code: paymentMethods.code })
	return rows.length
}

// ─── Записи (RG-conditional UPDATE: гонка webhook'а/отмены гасится WHERE) ────

/** Строка payment рождается вместе с онлайн-заказом (Q2 — одна на заказ) */
export async function insertPayment(
	tx: DbExecutor,
	values: typeof payments.$inferInsert,
): Promise<void> {
	await tx.insert(payments).values(values)
}

/** initiate принят: строка → processing с externalId провайдера (повтор = та же строка, Q7) */
export async function markPaymentProcessing(
	tx: DbExecutor,
	paymentId: string,
	values: { provider?: string; externalId: string },
): Promise<number> {
	const rows = await tx
		.update(payments)
		.set({
			// undefined (createOrder) → колонка не входит в UPDATE
			provider: values.provider,
			status: 'processing',
			externalId: values.externalId,
			updatedAt: new Date(),
		})
		.where(
			and(
				eq(payments.id, paymentId),
				inArray(payments.status, ['created', 'failed', 'processing']),
			),
		)
		.returning({ id: payments.id })
	return rows.length
}

/** Незрелый платёж отменённого заказа закрывается (Q5: paid на отменённом не появится) */
export async function closePaymentOfCancelledOrder(
	tx: DbExecutor,
	paymentId: string,
): Promise<void> {
	await tx
		.update(payments)
		.set({ status: 'cancelled', updatedAt: new Date() })
		.where(and(eq(payments.id, paymentId), inArray(payments.status, ['created', 'processing'])))
}

/** Платёж мёртвого заказа закрывается безусловно (aftermath already-resolved тайм-аута) */
export async function cancelPayment(tx: DbExecutor, paymentId: string): Promise<void> {
	await tx
		.update(payments)
		.set({ status: 'cancelled', updatedAt: new Date() })
		.where(eq(payments.id, paymentId))
}

/** Платёж просроченного заказа закрывается (операция Тайм-аута) */
export async function cancelPaymentByOrderId(tx: DbExecutor, orderId: string): Promise<void> {
	await tx
		.update(payments)
		.set({ status: 'cancelled', updatedAt: new Date() })
		.where(eq(payments.orderId, orderId))
}

/** Платёж оплачен: 0 строк = идемпотентный replay (уже оплачен) */
export async function markPaymentPaid(tx: DbExecutor, paymentId: string): Promise<number> {
	const rows = await tx
		.update(payments)
		.set({ status: 'paid', updatedAt: new Date() })
		.where(and(eq(payments.id, paymentId), inArray(payments.status, ['created', 'processing'])))
		.returning({ id: payments.id })
	return rows.length
}

/** Order-level paid: терминальные отмены исключены (деньги не спорят с жизнью заказа) */
export async function markOrderPaid(tx: DbExecutor, orderId: string): Promise<number> {
	const rows = await tx
		.update(orders)
		.set({ paymentStatus: 'paid', updatedAt: new Date() })
		.where(
			and(
				eq(orders.id, orderId),
				eq(orders.paymentStatus, 'pending'),
				notInArray(orders.status, [...CANCELLED_ORDER_STATUSES]),
			),
		)
		.returning({ id: orders.id })
	return rows.length
}

/** Банк ответил «failed» (Q19: «Отмена» на банке) — заказ не трогается, окно живёт */
export async function markPaymentFailed(tx: DbExecutor, paymentId: string): Promise<number> {
	const rows = await tx
		.update(payments)
		.set({ status: 'failed', updatedAt: new Date() })
		.where(and(eq(payments.id, paymentId), inArray(payments.status, ['created', 'processing'])))
		.returning({ id: payments.id })
	return rows.length
}

/** Провайдер подтвердил возврат: paid|refunding → refunded идемпотентно (этап 14) */
export async function applyRefundWebhook(tx: DbExecutor, paymentId: string): Promise<number> {
	const rows = await tx
		.update(payments)
		.set({ status: 'refunded', updatedAt: new Date() })
		.where(and(eq(payments.id, paymentId), inArray(payments.status, ['paid', 'refunding'])))
		.returning({ id: payments.id })
	return rows.length
}

/** Возврат выполнен после provider.refund(): refunding → refunded (этап 14) */
export async function markRefundCompleted(tx: DbExecutor, paymentId: string): Promise<void> {
	await tx
		.update(payments)
		.set({ status: 'refunded', updatedAt: new Date() })
		.where(and(eq(payments.id, paymentId), eq(payments.status, 'refunding')))
}

/** Open refund state в tx1 refund-потока: paid → refunding */
export async function markPaymentRefunding(tx: DbExecutor, paymentId: string): Promise<void> {
	await tx
		.update(payments)
		.set({ status: 'refunding', updatedAt: new Date() })
		.where(and(eq(payments.id, paymentId), eq(payments.status, 'paid')))
}

/** Order-level refunded: чип «Возвращено» через существующий поллинг-DTO (спека #8) */
export async function markOrderRefunded(tx: DbExecutor, orderId: string): Promise<void> {
	await tx
		.update(orders)
		.set({ paymentStatus: 'refunded', updatedAt: new Date() })
		.where(and(eq(orders.id, orderId), eq(orders.paymentStatus, 'paid')))
}

/**
 * Отмена строки просроченного заказа: предикат Окна оплаты встроен в WHERE
 * (pending + активный + просрочен) — операция не отменит не-просроченный,
 * даже если caller ошибся.
 */
export async function cancelTimedOutOrderRow(tx: DbExecutor, orderId: string): Promise<boolean> {
	const rows = await tx
		.update(orders)
		.set({ status: 'cancelled_by_timeout', updatedAt: new Date() })
		.where(
			and(
				eq(orders.id, orderId),
				eq(orders.paymentStatus, 'pending'),
				inArray(orders.status, [...ACTIVE_STATUSES]),
				lt(orders.createdAt, paymentWindowCutoff()),
			),
		)
		.returning({ id: orders.id })
	return rows.length > 0
}
