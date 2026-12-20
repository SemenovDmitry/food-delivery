import { and, asc, eq, inArray, lt, ne, notInArray } from 'drizzle-orm'
import { currentExecutor, db } from '@/db'
import type { NewPayment, Order, Payment, PaymentMethod } from '@/db/schema'
import { orders, paymentMethods, payments } from '@/db/schema'
import { ACTIVE_STATUSES } from '@/lib/order-timeline'
import { paymentWindowCutoff } from '@/lib/payments/window'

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

export const paymentRepository = {
	async findContext(orderId: string): Promise<PayContext | null> {
		const [order] = await db.select().from(orders).where(eq(orders.id, orderId))
		if (!order) return null

		const [payment] = await db.select().from(payments).where(eq(payments.orderId, orderId))
		const providers = await db
			.select()
			.from(paymentMethods)
			.where(and(eq(paymentMethods.isActive, true)))
			.orderBy(asc(paymentMethods.position))

		return { order, payment: payment ?? null, providers }
	},

	async findById(paymentId: string): Promise<Payment | null> {
		const [payment] = await db.select().from(payments).where(eq(payments.id, paymentId))
		return payment ?? null
	},

	async findOrderForEvent(orderId: string) {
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
	},

	async findIdByOrderId(orderId: string): Promise<string | null> {
		const [payment] = await db
			.select({ id: payments.id })
			.from(payments)
			.where(eq(payments.orderId, orderId))
		return payment?.id ?? null
	},

	async findForRefund(
		orderId: string,
	): Promise<{ id: string; externalId: string | null; amount: number } | null> {
		const [payment] = await db
			.select({ id: payments.id, externalId: payments.externalId, amount: payments.amount })
			.from(payments)
			.where(eq(payments.orderId, orderId))
		return payment ?? null
	},

	async findLiveByOrderId(orderId: string): Promise<{ id: string; amount: number } | null> {
		const [payment] = await db
			.select({ id: payments.id, amount: payments.amount })
			.from(payments)
			.where(and(eq(payments.orderId, orderId), notInArray(payments.status, ['paid', 'cancelled'])))
		return payment ?? null
	},

	async create(values: NewPayment): Promise<void> {
		const tx = currentExecutor()
		await tx.insert(payments).values(values)
	},

	async markProcessing(
		paymentId: string,
		values: { provider?: string; externalId?: string },
	): Promise<number> {
		const tx = currentExecutor()
		const rows = await tx
			.update(payments)
			.set({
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
	},

	async closeOfCancelled(paymentId: string): Promise<void> {
		const tx = currentExecutor()
		await tx
			.update(payments)
			.set({ status: 'cancelled', updatedAt: new Date() })
			.where(and(eq(payments.id, paymentId), inArray(payments.status, ['created', 'processing'])))
	},

	async cancel(paymentId: string): Promise<void> {
		const tx = currentExecutor()
		await tx
			.update(payments)
			.set({ status: 'cancelled', updatedAt: new Date() })
			.where(eq(payments.id, paymentId))
	},

	async cancelForOrder(orderId: string): Promise<void> {
		const tx = currentExecutor()
		await tx
			.update(payments)
			.set({ status: 'cancelled', updatedAt: new Date() })
			.where(eq(payments.orderId, orderId))
	},

	async markPaid(paymentId: string): Promise<number> {
		const tx = currentExecutor()
		const rows = await tx
			.update(payments)
			.set({ status: 'paid', updatedAt: new Date() })
			.where(and(eq(payments.id, paymentId), inArray(payments.status, ['created', 'processing'])))
			.returning({ id: payments.id })
		return rows.length
	},

	async markOrderPaid(orderId: string): Promise<number> {
		const tx = currentExecutor()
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
	},

	async markFailed(paymentId: string): Promise<number> {
		const tx = currentExecutor()
		const rows = await tx
			.update(payments)
			.set({ status: 'failed', updatedAt: new Date() })
			.where(and(eq(payments.id, paymentId), inArray(payments.status, ['created', 'processing'])))
			.returning({ id: payments.id })
		return rows.length
	},

	async applyRefund(paymentId: string): Promise<number> {
		const tx = currentExecutor()
		const rows = await tx
			.update(payments)
			.set({ status: 'refunded', updatedAt: new Date() })
			.where(and(eq(payments.id, paymentId), inArray(payments.status, ['paid', 'refunding'])))
			.returning({ id: payments.id })
		return rows.length
	},

	async markRefundCompleted(paymentId: string): Promise<void> {
		const tx = currentExecutor()
		await tx
			.update(payments)
			.set({ status: 'refunded', updatedAt: new Date() })
			.where(and(eq(payments.id, paymentId), eq(payments.status, 'refunding')))
	},

	async markRefunding(paymentId: string): Promise<void> {
		const tx = currentExecutor()
		await tx
			.update(payments)
			.set({ status: 'refunding', updatedAt: new Date() })
			.where(and(eq(payments.id, paymentId), eq(payments.status, 'paid')))
	},

	async markOrderRefunded(orderId: string): Promise<void> {
		const tx = currentExecutor()
		await tx
			.update(orders)
			.set({ paymentStatus: 'refunded', updatedAt: new Date() })
			.where(and(eq(orders.id, orderId), eq(orders.paymentStatus, 'paid')))
	},

	async cancelTimedOut(orderId: string): Promise<boolean> {
		const tx = currentExecutor()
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
	},
}

export const paymentMethodRepository = {
	async findByCode(code: string): Promise<PaymentMethod | null> {
		const [found] = await db.select().from(paymentMethods).where(eq(paymentMethods.code, code))
		return found ?? null
	},

	async findActiveByCode(code: string): Promise<{ code: string } | null> {
		const [found] = await db
			.select({ code: paymentMethods.code })
			.from(paymentMethods)
			.where(and(eq(paymentMethods.code, code), eq(paymentMethods.isActive, true)))
		return found ?? null
	},

	async hasActive(): Promise<boolean> {
		const [found] = await db
			.select({ id: paymentMethods.id })
			.from(paymentMethods)
			.where(eq(paymentMethods.isActive, true))
			.limit(1)
		return found !== undefined
	},

	async listAll() {
		return await db.select().from(paymentMethods).orderBy(asc(paymentMethods.position))
	},

	async setActive(code: string, isActive: boolean): Promise<number> {
		const tx = currentExecutor()
		const rows = await tx
			.update(paymentMethods)
			.set({ isActive })
			.where(and(eq(paymentMethods.code, code), ne(paymentMethods.isActive, isActive)))
			.returning({ code: paymentMethods.code })
		return rows.length
	},
}

export type PaymentProvider = Awaited<ReturnType<typeof paymentMethodRepository.listAll>>[number]
