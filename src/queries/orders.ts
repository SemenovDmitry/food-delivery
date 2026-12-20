import type { SQL } from 'drizzle-orm'
import { and, asc, count, desc, eq, inArray, lt, lte, ne, or } from 'drizzle-orm'

import { type DbExecutor, db } from '@/db'
import type { Order, OrderItem, OrderStatus, OrderStatusEvent, Promotion } from '@/db/schema'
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

/** Общий загрузчик «заказы + позиции одним inArray» (без N+1) */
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

/**
 * Заказы: жизненный цикл, события статусов, витринные и админские чтения.
 * Записи принимают tx: DbExecutor первым параметром — транзакцию держит
 * caller (ядро order-transition, actions, Свип); RG-предикаты — дословно
 * внутри методов. Словарь нейминга — GLOSSARY «Именование запросов».
 */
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

	/** Активные заказы владельца — карточка на главной. Их мало по определению. */
	listActive(userId: string): Promise<UserOrder[]> {
		return fetchUserOrders(userId, inArray(orders.status, [...ACTIVE_STATUSES]))
	},

	/** Терминальные заказы владельца — «История» на /orders. */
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

	/** Срез заказа для гвардов forward-перехода (transitionOrderStatus); phone — для SMS */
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

	/** Срез заказа для матрицы отмены (cancelOrderCore) */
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

	/** Свежий статус заказа внутри tx (диагностика частичного применения paid) */
	async findStatus(tx: DbExecutor, orderId: string): Promise<string | null> {
		const [row] = await tx
			.select({ status: orders.status })
			.from(orders)
			.where(eq(orders.id, orderId))
		return row?.status ?? null
	},

	async create(tx: DbExecutor, values: typeof orders.$inferInsert): Promise<{ id: string }> {
		const [order] = await tx.insert(orders).values(values).returning({ id: orders.id })
		return order
	},

	async createItems(tx: DbExecutor, values: (typeof orderItems.$inferInsert)[]): Promise<void> {
		await tx.insert(orderItems).values(values)
	},

	/** История смен статусов (этап 4): писатели — createOrder/отмена/ядро/автоджоба */
	async createStatusEvent(tx: DbExecutor, orderId: string, status: OrderStatus): Promise<void> {
		await tx.insert(orderStatusEvents).values({ orderId, status })
	},

	/**
	 * Forward-переход строки заказа: гонка «статус ушёл вперёд» между select
	 * гвардов и UPDATE → false. collectOnReceipt (Q21) переворачивает paymentStatus
	 * в том же UPDATE — деньги собраны в момент передачи.
	 */
	async transition(
		tx: DbExecutor,
		orderId: string,
		from: string,
		next: OrderStatus,
		collectOnReceipt: boolean,
	): Promise<boolean> {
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

	/**
	 * Условная отмена строки заказа: WHERE по всему множеству отменяемых статусов —
	 * гонка «кухня шагнула» вендорскую отмену не запрещает (легальность решает
	 * матрица cancelPath). paidOnly — refund-ветка (tx1): платёж должен остаться
	 * оплаченным.
	 */
	async cancel(
		tx: DbExecutor,
		orderId: string,
		cancellableStatuses: readonly OrderStatus[],
		nextStatus: OrderStatus,
		opts?: { paidOnly?: boolean },
	): Promise<boolean> {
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

	/** Кандидаты Свипа: неоплаченные онлайн-заказы за пределами Окна оплаты */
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

	/**
	 * Кандидаты продвижения автоджобы: активные и «застрявшие» дольше интервала.
	 * Неоплаченные online исключены здесь: их продвижение гвардится ядром, а судьбу
	 * решает Свип по окну — дёргать ядро ради отказа каждый тик незачем.
	 */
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
					// De Morgan: НЕ (online И pending) — тип not(and()) в drizzle | undefined
					or(ne(orders.paymentMethod, 'online'), ne(orders.paymentStatus, 'pending')),
				),
			)
	},
}
