import { db } from '@/db'
import { isUuid } from '@/lib/id'
import { findOrderStatus } from '@/queries/orders'
import {
	applyRefundWebhook,
	CANCELLED_ORDER_STATUSES,
	cancelPayment,
	closePaymentOfCancelledOrder,
	findPaymentById,
	getOrderForPaymentEvent,
	markOrderPaid,
	markOrderRefunded,
	markPaymentFailed,
	markPaymentPaid,
} from '@/queries/payments'
import { timeoutExpiredOrder } from './timeout'
import type { WebhookEvent } from './types'
import { paymentWindowCutoff } from './window'

/**
 * Общее ядро обработки события webhook'а (этап 9, Q5/Q17) — без HTTP: роут
 * /api/payments/mock/webhook маппит исходы в коды ответа. Идемпотентность —
 * conditional UPDATE: повторный webhook (replay) не меняет БД и даёт
 * 'duplicate'. Деньги не спорят с жизнью заказа: терминальная отмена и
 * просрочка окна проверяются ДО применения paid (409-семейство).
 */

/** Исходы → коды ответа в роуте: applied|duplicate → 200, missing → 404, conflict|expired → 409 */
export type PaymentEventOutcome = 'applied' | 'duplicate' | 'missing' | 'conflict' | 'expired'

export async function applyPaymentEvent(event: WebhookEvent): Promise<PaymentEventOutcome> {
	// кривой uuid роняет запрос в Postgres — отсекаем до БД (§5.24)
	if (!isUuid(event.paymentId)) return 'missing'

	const payment = await findPaymentById(event.paymentId)
	if (!payment) return 'missing'

	const order = await getOrderForPaymentEvent(payment.orderId)
	if (!order) return 'missing'

	return db.transaction(async (tx) => {
		// 1) заказ уже отменён (любая причина) — деньги не применяются (Q5). Платёж
		// закрывается только в «незрелых» статусах; paid/refunding/refunded не
		// затрагиваются — ими владеет refund-поток (этап 14: отмена оплаченного
		// легальна и платёж идёт refunding → refunded)
		if ((CANCELLED_ORDER_STATUSES as readonly string[]).includes(order.status)) {
			await closePaymentOfCancelledOrder(tx, payment.id)
			return 'conflict'
		}

		// 2) TTL-гард (ленивая проверка окна, Q17): просроченный онлайн-заказ
		// отменяется системой — paid сквозь просрочку не проходит. Запись —
		// операция Тайм-аута (этап 15, timeoutExpiredOrder): условный UPDATE +
		// платёж + событие внутри tx вебхука; предикат окна остаётся здесь —
		// он решает, заходим ли в ветку вообще
		const expired =
			order.paymentMethod === 'online' &&
			order.paymentStatus === 'pending' &&
			order.createdAt < paymentWindowCutoff()
		if (expired) {
			const timedOut = await timeoutExpiredOrder(tx, order.id)
			if (timedOut === 'already-resolved') {
				// гонка: заказ уже разрешили (customer/vendor/свип) — событие отмены
				// не наше, но платёж мёртвого заказа закрыть надо (webhook-домен,
				// как ветка 1)
				await cancelPayment(tx, payment.id)
				return 'conflict'
			}
			return 'expired'
		}

		if (event.status === 'paid') {
			// paid на failed/cancelled — деньги спорят с прошлым исходом; повтор =
			// новый externalId и processing (confirm), не обход webhook'ом
			if (payment.status === 'failed' || payment.status === 'cancelled') return 'conflict'
			const paidPayments = await markPaymentPaid(tx, payment.id)
			const paidOrders = await markOrderPaid(tx, order.id)
			if (paidPayments > 0 && paidOrders === 0) {
				// payment применился, заказ — нет: либо уже paid (replay частичного
				// применения), либо concurrently отменён (Q5: paid на отменённом не появится)
				const freshStatus = await findOrderStatus(tx, order.id)
				if (freshStatus && (CANCELLED_ORDER_STATUSES as readonly string[]).includes(freshStatus)) {
					await cancelPayment(tx, payment.id)
					return 'conflict'
				}
				return 'duplicate'
			}
			// 0 строк в обеих = идемпотентный replay (уже оплачен) — БД не изменилась
			return paidPayments === 0 && paidOrders === 0 ? 'duplicate' : 'applied'
		}

		// event.status === 'refunded' (этап 14): провайдер подтвердил возврат.
		// paid|refunding → refunded идемпотентно; на «незрелых» статусах — conflict
		// (деньги не списывались). Заказ не трогается — он уже отменён refund-потоком
		if (event.status === 'refunded') {
			const refundedRows = await applyRefundWebhook(tx, payment.id)
			// order-level paymentStatus → refunded (этап 14): чип через существующий DTO
			if (refundedRows > 0) {
				await markOrderRefunded(tx, order.id)
			}
			return refundedRows === 0 ? 'duplicate' : 'applied'
		}

		// event.status === 'failed' (Q19: «Отмена» на банке)
		if (payment.status === 'paid') return 'conflict' // деньги уже списаны — failed ложно
		const failedPayments = await markPaymentFailed(tx, payment.id)
		// заказ не трогается — окно ещё живёт, можно повторить (шаг 1 pay-страницы)
		return failedPayments === 0 ? 'duplicate' : 'applied'
	})
}
