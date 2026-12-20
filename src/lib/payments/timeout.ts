import type { DbTx } from '@/db'
import { orderRepository } from '@/queries/orders'
import { paymentRepository } from '@/queries/payments'

export type { DbTx }

export type TimeoutOutcome = 'timed-out' | 'already-resolved'

export async function timeoutExpiredOrder(tx: DbTx, orderId: string): Promise<TimeoutOutcome> {
	const timedOut = await paymentRepository.cancelTimedOut(orderId, tx)
	if (!timedOut) return 'already-resolved'

	await paymentRepository.cancelForOrder(orderId, tx)
	await orderRepository.createStatusEvent(orderId, 'cancelled_by_timeout', tx)
	return 'timed-out'
}
