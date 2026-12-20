import type { SQL } from 'drizzle-orm'
import { and, asc, count, desc, eq, inArray } from 'drizzle-orm'

import { type DbExecutor, db } from '@/db'
import type { Order, OrderItem, OrderStatus, OrderStatusEvent, Promotion } from '@/db/schema'
import { orderItems, orderStatusEvents, orders, promotions } from '@/db/schema'
import { ACTIVE_STATUSES, isOrderStatus, TERMINAL_STATUSES } from '@/lib/order-timeline'
import type { OrdersStatusFilter } from '@/lib/schemas/admin-list'

// ─── Записи (tx caller'а: ядро заказа и actions держат транзакцию сами) ──────

export async function insertOrder(
	tx: DbExecutor,
	values: typeof orders.$inferInsert,
): Promise<{ id: string }> {
	const [order] = await tx.insert(orders).values(values).returning({ id: orders.id })
	return order
}

export async function insertOrderItems(
	tx: DbExecutor,
	values: (typeof orderItems.$inferInsert)[],
): Promise<void> {
	await tx.insert(orderItems).values(values)
}

/** История смен статусов (этап 4): писатели — createOrder/отмена/ядро/автоджоба */
export async function insertOrderStatusEvent(
	tx: DbExecutor,
	orderId: string,
	status: OrderStatus,
): Promise<void> {
	await tx.insert(orderStatusEvents).values({ orderId, status })
}

export type OrderDetails = {
	order: Order
	items: OrderItem[]
	promo: Promotion | null
}

export type UserOrder = {
	order: Order
	items: OrderItem[]
}

export async function getOrderById(orderId: string): Promise<OrderDetails | null> {
	const [order] = await db.select().from(orders).where(eq(orders.id, orderId))
	if (!order) return null

	const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id))

	let promo: Promotion | null = null
	if (order.promoId) {
		const [found] = await db.select().from(promotions).where(eq(promotions.id, order.promoId))
		promo = found ?? null
	}

	return { order, items, promo }
}

export async function getOrderStatusEvents(orderId: string): Promise<OrderStatusEvent[]> {
	return db
		.select()
		.from(orderStatusEvents)
		.where(eq(orderStatusEvents.orderId, orderId))
		.orderBy(asc(orderStatusEvents.createdAt))
}

async function fetchUserOrders(userId: string, extraWhere?: SQL): Promise<UserOrder[]> {
	const userOrders = await db
		.select()
		.from(orders)
		.where(extraWhere ? and(eq(orders.userId, userId), extraWhere) : eq(orders.userId, userId))
		.orderBy(desc(orders.createdAt))
	if (userOrders.length === 0) return []

	const items = await db
		.select()
		.from(orderItems)
		.where(
			inArray(
				orderItems.orderId,
				userOrders.map((order) => order.id),
			),
		)
		.orderBy(asc(orderItems.id))

	return userOrders.map((order) => ({
		order,
		items: items.filter((item) => item.orderId === order.id),
	}))
}

/** Активные заказы владельца — карточка на главной. Их мало по определению. */
export function getActiveOrders(userId: string): Promise<UserOrder[]> {
	return fetchUserOrders(userId, inArray(orders.status, [...ACTIVE_STATUSES]))
}

/** Терминальные заказы владельца — «История» на /orders. */
export function getTerminalOrders(userId: string): Promise<UserOrder[]> {
	return fetchUserOrders(userId, inArray(orders.status, [...TERMINAL_STATUSES]))
}

// ─── Админка (этап 5) ────────────────────────────────────────────────────────

export type AdminOrder = {
	order: Order
	itemCount: number
	total: number
}

export async function getAdminOrders({
	filter,
	page,
	perPage,
}: {
	filter: OrdersStatusFilter
	page: number
	perPage: number
}): Promise<{
	rows: AdminOrder[]
	total: number
}> {
	const where =
		filter === 'active'
			? inArray(orders.status, [...ACTIVE_STATUSES])
			: filter === 'terminal'
				? inArray(orders.status, [...TERMINAL_STATUSES])
				: isOrderStatus(filter)
					? eq(orders.status, filter)
					: undefined

	const list = await db
		.select()
		.from(orders)
		.where(where)
		.orderBy(desc(orders.createdAt))
		.limit(perPage)
		.offset((page - 1) * perPage)
	const [{ value: total }] = await db.select({ value: count() }).from(orders).where(where)
	if (list.length === 0) return { rows: [], total }

	const items = await db
		.select({ orderId: orderItems.orderId, price: orderItems.price, qty: orderItems.qty })
		.from(orderItems)
		.where(
			inArray(
				orderItems.orderId,
				list.map((order) => order.id),
			),
		)

	return {
		rows: list.map((order) => {
			const own = items.filter((item) => item.orderId === order.id)
			return {
				order,
				itemCount: own.reduce((sum, item) => sum + item.qty, 0),
				total:
					own.reduce((sum, item) => sum + item.price * item.qty, 0) -
					order.discountAmount +
					order.deliveryFee,
			}
		}),
		total,
	}
}
