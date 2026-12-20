import { and, asc, eq } from 'drizzle-orm'
import { type DbExecutor, db } from '@/db'
import type { Order, Payment, PaymentMethod } from '@/db/schema'
import { orders, paymentMethods, payments } from '@/db/schema'

/** Строка payment рождается вместе с онлайн-заказом (Q2 — одна на заказ) */
export async function insertPayment(
	tx: DbExecutor,
	values: typeof payments.$inferInsert,
): Promise<void> {
	await tx.insert(payments).values(values)
}

export type PayContext = {
	order: Order
	payment: Payment | null
	providers: PaymentMethod[]
}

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
