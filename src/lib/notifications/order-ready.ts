import { shortOrderId } from '@/lib/id'
import type { Fulfillment } from '@/lib/order-timeline'

export function orderReadySms(orderId: string, fulfillment: Fulfillment): string {
	const number = shortOrderId(orderId)
	return fulfillment === 'pickup'
		? `Ваш заказ № ${number} готов к самовывозу`
		: `Ваш заказ № ${number} готов — курьер скоро выедет`
}
