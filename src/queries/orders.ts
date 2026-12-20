import type { SQL } from 'drizzle-orm'
import { and, asc, count, desc, eq, inArray, lt, lte, ne, or } from 'drizzle-orm'

import { currentExecutor, db } from '@/db'
import type {
	NewOrder,
	NewOrderItem,
	Order,
	OrderItem,
	OrderStatus,
	OrderStatusEvent,
	Promotion,
} from '@/db/schema'
import { orderItems, orderStatusEvents, orders, promotions } from '@/db/schema'
import { ACTIVE_STATUSES, isOrderStatus, TERMINAL_STATUSES } from '@/lib/order-timeline'
import type { OrdersStatusFilter } from '@/lib/schemas/admin-list'

export type OrderDetails = {
	order: Order
	items: OrderItem[]
	promo: Promotion | null
}

export type UserOrder = {
	order: Order
	items: OrderItem[]
}

export type AdminOrder = {
	order: Order
	itemCount: number
	total: number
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

export const orderRepository = {
	async findById(orderId: string): Promise<OrderDetails | null> {
		const [order] = await db.select().from(orders).where(eq(orders.id, orderId))
		if (!order) return null

		const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id))

		let promo: Promotion | null = null
		if (order.promoId) {
			const [found] = await db.select().from(promotions).where(eq(promotions.id, order.promoId))
			promo = found ?? null
		}

		return { order, items, promo }
	},

	async listStatusEvents(orderId: string): Promise<OrderStatusEvent[]> {
		return db
			.select()
			.from(orderStatusEvents)
			.where(eq(orderStatusEvents.orderId, orderId))
			.orderBy(asc(orderStatusEvents.createdAt))
	},

	listActive(userId: string): Promise<UserOrder[]> {
		return fetchUserOrders(userId, inArray(orders.status, [...ACTIVE_STATUSES]))
	},

	listTerminal(userId: string): Promise<UserOrder[]> {
		return fetchUserOrders(userId, inArray(orders.status, [...TERMINAL_STATUSES]))
	},

	async listAdmin({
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
	},

	async findForTransition(orderId: string) {
		const [order] = await db
			.select({
				status: orders.status,
				paymentStatus: orders.paymentStatus,
				paymentMethod: orders.paymentMethod,
				fulfillment: orders.fulfillment,
				phone: orders.phone,
			})
			.from(orders)
			.where(eq(orders.id, orderId))
		return order ?? null
	},

	async findForCancel(orderId: string) {
		const [order] = await db
			.select({
				status: orders.status,
				paymentStatus: orders.paymentStatus,
				paymentMethod: orders.paymentMethod,
			})
			.from(orders)
			.where(eq(orders.id, orderId))
		return order ?? null
	},

	async findStatus(orderId: string): Promise<string | null> {
		const tx = currentExecutor()
		const [row] = await tx
			.select({ status: orders.status })
			.from(orders)
			.where(eq(orders.id, orderId))
		return row?.status ?? null
	},

	async create(values: NewOrder): Promise<{ id: string }> {
		const tx = currentExecutor()
		const [order] = await tx.insert(orders).values(values).returning({ id: orders.id })
		return order
	},

	async createItems(values: NewOrderItem[]): Promise<void> {
		const tx = currentExecutor()
		await tx.insert(orderItems).values(values)
	},

	async createStatusEvent(orderId: string, status: OrderStatus): Promise<void> {
		const tx = currentExecutor()
		await tx.insert(orderStatusEvents).values({ orderId, status })
	},

	async transition(
		orderId: string,
		from: string,
		next: OrderStatus,
		collectOnReceipt: boolean,
	): Promise<boolean> {
		const tx = currentExecutor()
		const rows = await tx
			.update(orders)
			.set({
				status: next,
				...(collectOnReceipt ? { paymentStatus: 'paid' as const } : {}),
				updatedAt: new Date(),
			})
			.where(and(eq(orders.id, orderId), eq(orders.status, from)))
			.returning({ id: orders.id })
		return rows.length > 0
	},

	async cancel(
		orderId: string,
		cancellableStatuses: readonly OrderStatus[],
		nextStatus: OrderStatus,
		opts?: { paidOnly?: boolean },
	): Promise<boolean> {
		const tx = currentExecutor()
		const rows = await tx
			.update(orders)
			.set({ status: nextStatus, updatedAt: new Date() })
			.where(
				and(
					eq(orders.id, orderId),
					inArray(orders.status, [...cancellableStatuses]),
					...(opts?.paidOnly ? [eq(orders.paymentStatus, 'paid')] : []),
				),
			)
			.returning({ id: orders.id })
		return rows.length > 0
	},

	async listExpired(cutoff: Date): Promise<{ id: string }[]> {
		return await db
			.select({ id: orders.id })
			.from(orders)
			.where(
				and(
					eq(orders.paymentMethod, 'online'),
					eq(orders.paymentStatus, 'pending'),
					inArray(orders.status, [...ACTIVE_STATUSES]),
					lt(orders.createdAt, cutoff),
				),
			)
	},

	async listToAdvance(cutoff: Date) {
		return await db
			.select({
				id: orders.id,
				status: orders.status,
				fulfillment: orders.fulfillment,
				paymentMethod: orders.paymentMethod,
				paymentStatus: orders.paymentStatus,
			})
			.from(orders)
			.where(
				and(
					inArray(orders.status, [...ACTIVE_STATUSES]),
					lte(orders.updatedAt, cutoff),
					or(ne(orders.paymentMethod, 'online'), ne(orders.paymentStatus, 'pending')),
				),
			)
	},
}
