import type { OrderStatus } from '@/db/schema'
import { STATUS_LABELS } from '@/lib/format'
import {
	cancelPath,
	fulfillmentOf,
	isOrderStatus,
	isTerminalStatus,
	kitchenGated,
	nextStatuses,
} from '@/lib/order-timeline'

/**
 * Презентационная вью заказа (этап 18, improve-codebase-architecture №7) —
 * ЕДИНСТВЕННЫЙ источник правил «как заказ выглядит» для обоих клиентов:
 * RSC-страницы и клиентские компоненты на DTO-данных. Было: FSM платежа
 * пере-кодировалась в JSX трижды (PaymentChip трекинга, PaymentBadge админки,
 * баннеры/Dialog в OrderTracker), гвард кухни зеркалился в админ-селекте —
 * новый платёжный статус правился в ядре И в UI. Теперь клиент рендерит
 * поля view, правила — здесь. Чистая (client-safe): vitest-матрица.
 * DTO поллинга не тронут (минимальный, Q11a) — клиент зовёт view сам.
 */

/** Платёжный чип: null = скрыть (семантический шум «Ожидает оплаты» на отменённом) */
export type PaymentChipView = { label: string; tone: 'info' | 'success' | 'neutral' } | null

export type OrderTrackingView = {
	/** подпись статуса (aria-live и бейдж); null внутри = text-колонка не распознана */
	statusLabel: string | null
	paymentChip: PaymentChipView
	/** CTA «Оплатить заказ» на страницу провайдера */
	canPay: boolean
	/** кнопка отмены — матрица cancelPath (клиентский путь), сервер авторитетен */
	canCancel: boolean
	/** текст баннера отмены (destructive-блок вместо таймлайна); null = не отменён */
	cancelBanner: string | null
	/** приписка Dialog отмены про деньги; null = приписки нет */
	refundNote: string | null
}

export function orderTrackingView(order: {
	status: string
	paymentMethod: string
	paymentStatus: string
}): OrderTrackingView {
	const { status, paymentMethod, paymentStatus } = order

	const statusLabel = isOrderStatus(status) ? STATUS_LABELS[status] : status

	// Платёжный чип (этап 9, Q9; этап 14 — refund-статусы): на отменённых скрыт,
	// КРОМЕ возвратов — «Возвращено»/«Возврат выполняется» рядом с «Отменён» —
	// ответ на вопрос «а деньги?» (ревью этапа 9 скрывало «Ожидает оплаты» как шум)
	let paymentChip: PaymentChipView
	const cancelled = status.startsWith('cancelled_')
	if (cancelled && paymentStatus !== 'refunded' && paymentStatus !== 'refunding') {
		paymentChip = null
	} else if (paymentMethod !== 'online') {
		// on_receipt: после получения заказ уже оплачен (Q21) — «При получении» без лжи
		const collected = isTerminalStatus(status) && paymentStatus === 'paid'
		paymentChip = { label: collected ? 'Оплачено при получении' : 'При получении', tone: 'neutral' }
	} else if (paymentStatus === 'refunded') {
		paymentChip = { label: 'Возвращено', tone: 'success' }
	} else if (paymentStatus === 'refunding') {
		paymentChip = { label: 'Возврат выполняется', tone: 'success' }
	} else if (paymentStatus === 'paid') {
		paymentChip = { label: 'Оплачено', tone: 'success' }
	} else {
		paymentChip = { label: 'Ожидает оплаты', tone: 'info' }
	}

	// Баннер отмены + возврат (этап 14): оплаченный заказ → дополнение про деньги.
	// timeout — свой текст без suffix (платёж cancelled — возврата нет, этап 9 Q17)
	let cancelBanner: string | null = null
	if (status === 'cancelled_by_customer') {
		cancelBanner = refundSuffix('Вы отменили этот заказ', paymentStatus)
	} else if (status === 'cancelled_by_vendor') {
		cancelBanner = refundSuffix('Заказ отклонён заведением — не принят', paymentStatus)
	} else if (status === 'cancelled_by_timeout') {
		cancelBanner = 'Время оплаты истекло — заказ отменён автоматически'
	}

	return {
		statusLabel,
		paymentChip,
		// CTA оплаты (этап 9, Q9): онлайн + неоплачен + живой заказ
		canPay: paymentMethod === 'online' && paymentStatus === 'pending' && !isTerminalStatus(status),
		// легальность клиентской отмены — та же матрица, что исполняет cancelOrderCore
		// (этап 15): paid + online → refund-путь тоже отменяем (e2e P3-4)
		canCancel:
			isOrderStatus(status) &&
			cancelPath('customer', status, paymentMethod, paymentStatus).data !== null,
		cancelBanner,
		// Dialog отмены: оплаченный онлайн вернёт деньги (этап 14)
		refundNote: paymentStatus === 'paid' ? ' Средства вернутся на счёт.' : null,
	}
}

function refundSuffix(base: string, paymentStatus: string): string {
	if (paymentStatus === 'refunded') return `${base} — возврат выполнен`
	if (paymentStatus === 'paid') return `${base} — средства вернутся на счёт`
	return base
}

/** Опции смены статуса для админ-селекта: карта nextStatuses, гвартованная кухней (Q18) */
export function adminStatusOptions(order: {
	status: string
	fulfillment: string
	paymentMethod: string
	paymentStatus: string
}): { options: OrderStatus[]; gated: boolean } {
	const gated = kitchenGated(order)
	const legal =
		isOrderStatus(order.status) && !isTerminalStatus(order.status)
			? nextStatuses(order.status, fulfillmentOf(order.fulfillment))
			: []
	// неоплаченный онлайн не стартует кухней — из опций остаётся только живой
	// отказ (cancelled_by_vendor); серверный гвард страхует preparing. Select НЕ
	// дизейблится целиком — иначе админ не смог бы отказать (спека требует обе половины)
	return {
		options: gated ? legal.filter((next) => next === 'cancelled_by_vendor') : [...legal],
		gated,
	}
}

/** Бейдж оплаты в списке админки (read-only: переворот делает webhook, Q10) */
export function adminPaymentBadge(paymentStatus: string): {
	label: string
	tone: 'success' | 'muted'
} {
	if (paymentStatus === 'refunded') return { label: 'Возврат выполнен', tone: 'success' }
	// refunding — «Возврат выполняется» (этап 18: было ветки нет → лживое «Ожидает»)
	if (paymentStatus === 'refunding') return { label: 'Возврат выполняется', tone: 'success' }
	if (paymentStatus === 'paid') return { label: 'Оплачен', tone: 'success' }
	return { label: 'Ожидает', tone: 'muted' }
}
