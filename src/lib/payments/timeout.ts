import { orderRepository } from '@/queries/orders'
import { paymentRepository } from '@/queries/payments'

export type TimeoutOutcome = 'timed-out' | 'already-resolved'

/** Callers — TTL-гард webhook-core и Свип автоджобы: оба зовут ВНУТРИ своего withTransaction */
export async function timeoutExpiredOrder(orderId: string): Promise<TimeoutOutcome> {
	const timedOut = await paymentRepository.cancelTimedOut(orderId)
	if (!timedOut) return 'already-resolved'

	await paymentRepository.cancelForOrder(orderId)
	await orderRepository.createStatusEvent(orderId, 'cancelled_by_timeout')
	return 'timed-out'
}
