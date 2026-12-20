import type { Fulfillment } from '@/lib/order-timeline'

/**
 * Правила доставки (гриллинг этапа 1, Q17–Q18) — чистая функция БЕЗ 'server-only':
 * используется и в createOrder (истина), и в клиентском preview (computeCartTotals).
 * Тип Fulfillment — реэкспорт канона (order-timeline.ts, этап 15: было два
 * объявления — order-timeline.ts:44 и delivery.ts:7).
 */

export type { Fulfillment }

export type DeliverySettings = {
	deliveryFee: number
	freeDeliveryThreshold: number
}

/** Бесплатная от порога (порог — от суммы товаров ДО скидки), самовывоз всегда 0 */
export function deliveryFeeFor(
	fulfillment: Fulfillment,
	subtotal: number,
	settings: DeliverySettings,
): number {
	return fulfillment === 'delivery' && subtotal < settings.freeDeliveryThreshold
		? settings.deliveryFee
		: 0
}
