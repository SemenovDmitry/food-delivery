import type { OrderStatus } from '@/db/schema'
import { ORDER_STATUSES } from '@/db/schema'

/**
 * Константы жизненного цикла заказа (этап 4) — единый источник для трекера,
 * action'а отмены и карточек главной. Паттерн compute-cart-totals: без server-only.
 * Историю смен статусов пишет order_status_events (пишатели: createOrder,
 * cancelOrder, этап 5, этап 10) — цепочка шагов в UI заменена бейджем
 * (этап 4-бис, 2026-11-16), времена шагов из events пригодятся,
 * если таймлайн вернётся (чекбокс этапа 10).
 */

/** Активные заказы — карточка на главной и «Текущий заказ» /orders (Q10) */
export const ACTIVE_STATUSES: readonly OrderStatus[] = [
	'created',
	'preparing',
	'ready',
	'in_delivery',
]

/** Терминальные: поллинг трекинга останавливается, из активных карточек исчезают */
export const TERMINAL_STATUSES: readonly OrderStatus[] = [
	'delivered',
	'picked_up',
	'cancelled_by_customer',
	'cancelled_by_vendor',
	'cancelled_by_timeout',
]

/** Клиент может отменить, пока кухня не закончила; сервер повторно проверяет в транзакции (Q12) */
export const CANCELLABLE_STATUSES: readonly OrderStatus[] = ['created', 'preparing']

/** Статус — текстом, не только цветом (a11y-чек-лист) */
export const STATUS_LABELS: Record<OrderStatus, string> = {
	created: 'Создан',
	preparing: 'Готовится',
	ready: 'Готов',
	in_delivery: 'В доставке',
	delivered: 'Доставлен',
	picked_up: 'Выдан',
	cancelled_by_customer: 'Отменён клиентом',
	cancelled_by_vendor: 'Отменён заведением (не принят)',
	cancelled_by_timeout: 'Отменён: не оплачен',
}

/** status — text-колонка: кривое значение из БД не роняет UI (ревью S7) */
export function isOrderStatus(value: string): value is OrderStatus {
	return (ORDER_STATUSES as readonly string[]).includes(value)
}

/** Терминальный статус — поллинг трекера замолкает (тело запроса не шлётся) */
export function isTerminalStatus(value: string): boolean {
	return isOrderStatus(value) && TERMINAL_STATUSES.includes(value)
}

/** Тип исполнения заказа: ветка цепочки статусов (GLOSSARY «Fulfillment») */
export type Fulfillment = 'delivery' | 'pickup'

/** fulfillment из text-колонки БД: кривое значение → delivery (дефолт ветки) */
export function fulfillmentOf(value: string): Fulfillment {
	return value === 'pickup' ? 'pickup' : 'delivery'
}

/**
 * Легальные следующие статусы для админ-смены (этап 5, Q3): только вперёд по
 * цепочке своего fulfillment, назад никогда; `cancelled_by_vendor` — из
 * created|preparing|ready (опции отмены рендерит UI; серверная легальность
 * отмен — матрица cancelPath ниже, этап 15). Чистая (client-safe): опции
 * select'а в /admin/orders и серверная валидация forward-переходов.
 */
export function nextStatuses(
	status: OrderStatus,
	fulfillment: Fulfillment,
): readonly OrderStatus[] {
	if (isTerminalStatus(status)) return []
	const vendorCancel: readonly OrderStatus[] = ['cancelled_by_vendor']
	switch (status) {
		case 'created':
			return ['preparing', ...vendorCancel]
		case 'preparing':
			return ['ready', ...vendorCancel]
		case 'ready':
			return fulfillment === 'delivery'
				? ['in_delivery', ...vendorCancel]
				: ['picked_up', ...vendorCancel]
		case 'in_delivery':
			return ['delivered']
		default:
			return []
	}
}

/**
 * Гвард кухни (этап 9, Q18) — инвариант в ОДНОЙ точке (этап 18): неоплаченный
 * онлайн-заказ не стартует кухней. Зовут и сервер (order-transition.ts —
 * «Заказ ожидает оплаты»), и админ-селект (order-view.adminStatusOptions —
 * фильтр опций до живого отказа): новый гвард правится один раз.
 * Чистая (client-safe).
 */
export function kitchenGated(order: { paymentMethod: string; paymentStatus: string }): boolean {
	return order.paymentMethod === 'online' && order.paymentStatus === 'pending'
}

/** Кто отменяет заказ (GLOSSARY «Отмена заказа») */
export type OrderCanceller = 'customer' | 'vendor'

/** Статусы, из которых легальна отмена этим canceller'ом (матрица + WHERE executor'а) */
export function cancellableFor(cancelledBy: OrderCanceller): readonly OrderStatus[] {
	return cancelledBy === 'vendor' ? [...CANCELLABLE_STATUSES, 'ready'] : [...CANCELLABLE_STATUSES]
}

/**
 * Легальность отмены — единственный источник (этап 15; было: карта nextStatuses
 * + гварды refund.ts + чек клиента order-tracker'а — три копии одного правила).
 * Матрица canceller × статус × оплата:
 * - 'unpaid' — обычная отмена неоплаченного;
 * - 'refund' — paid + online (исполняет cancelOrderCore, lib/order-transition.ts);
 * - «Оплаченный заказ отменить нельзя» — страховка on_receipt: деньги получены
 *   при передаче, возврата нет (недостижимо на активных статусах, матрица не
 *   должна молча пропустить).
 * Ошибки — дословные тексты этапов 4/5 (UI не меняется). Чистая (client-safe):
 * vitest-матрица; клиентский чек кнопки отмены остаётся UX-пред-чеком по
 * CANCELLABLE_STATUSES, сервер авторитетен.
 */
export function cancelPath(
	cancelledBy: OrderCanceller,
	status: OrderStatus,
	/** paymentMethod из text-колонки БД: матрица различает только 'online' */
	paymentMethod: string,
	paymentStatus: string,
): { data: 'unpaid' | 'refund'; error: null } | { data: null; error: string } {
	if (!(cancellableFor(cancelledBy) as readonly string[]).includes(status)) {
		return {
			data: null,
			error:
				cancelledBy === 'customer'
					? 'Заказ уже в работе — отменить нельзя'
					: 'Недопустимый переход статуса',
		}
	}
	if (paymentStatus === 'paid') {
		if (paymentMethod !== 'online') {
			return { data: null, error: 'Оплаченный заказ отменить нельзя' }
		}
		return { data: 'refund', error: null }
	}
	return { data: 'unpaid', error: null }
}
