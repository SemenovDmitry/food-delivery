import type { CartLineData, CartPromoData, DeliverySettingsData } from '@/types/cart'
import type { Fulfillment } from './delivery'
import { deliveryFeeFor } from './delivery'
import { calcDiscount } from './promo'

type CartTotals = {
	subtotal: number
	discountAmount: number
	deliveryCost: number
	deliveryFree: boolean
	total: number
}

export function computeCartTotals(
	lines: readonly CartLineData[],
	promo: CartPromoData | null,
	fulfillment: Fulfillment,
	delivery: DeliverySettingsData,
): CartTotals {
	const subtotal = lines.reduce((sum, line) => sum + line.price * line.qty, 0)
	const discount = promo && promo.stateReason === null ? calcDiscount(lines, promo) : null
	const discountAmount = discount?.applicable ? discount.amount : 0
	const deliveryCost = deliveryFeeFor(fulfillment, subtotal, delivery)

	return {
		subtotal,
		discountAmount,
		deliveryCost,
		deliveryFree: subtotal >= delivery.freeDeliveryThreshold,
		total: subtotal - discountAmount + deliveryCost,
	}
}
