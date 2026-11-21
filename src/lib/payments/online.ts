import { and, eq, inArray } from 'drizzle-orm'
import { db } from '@/db'
import { payments } from '@/db/schema'
import { getPaymentProvider } from './index'
import type { InitiateResult } from './types'

/**
 * Старт онлайн-оплаты (этап 15): «initiate + жизнь payment-строки» — в одном
 * модуле (было: руками в createOrder и confirm-роуте — инвариант «initiate вне
 * транзакции» и state machine строки дублировались). initiate — ВНЕ транзакции
 * (types.ts), затем один conditional UPDATE: строка уходит в processing,
 * externalId присваивает провайдер, код банка оседает при выбранном (Q12).
 * Повтор = та же строка (unique order_id), новый externalId (Q7); гонка с
 * webhook'ом гасится conditional UPDATE по незрелым статусам.
 *
 * Границы: валидация банков (availability, Q20) — у callers (confirm-роут
 * проверяет выбранный банк, createOrder — «хотя бы один активный»); вставку
 * строки делает tx заказа (атомарно с созданием).
 */
export type StartOutcome =
	| { kind: 'started'; redirectUrl: string }
	/** Строка уже matured (paid/cancelled/refunding/refunded) или отсутствует */
	| { kind: 'conflict' }
	/** initiate бросил — строка не тронута, повтор или CTA позже (Q8) */
	| { kind: 'provider-failed' }

export async function startOnlinePayment(input: {
	orderId: string
	amount: number
	/** Выбранный банк (confirm-роут); createOrder инициирует без банка (Q6) */
	providerCode?: string
}): Promise<StartOutcome> {
	const [payment] = await db
		.select({ id: payments.id })
		.from(payments)
		.where(eq(payments.orderId, input.orderId))
	if (!payment) return { kind: 'conflict' }

	let initiated: InitiateResult
	try {
		initiated = await getPaymentProvider().initiate({
			orderId: input.orderId,
			amount: input.amount,
		})
	} catch {
		return { kind: 'provider-failed' }
	}

	const updated = await db
		.update(payments)
		.set({
			// undefined (createOrder) → колонка не входит в UPDATE
			provider: input.providerCode,
			status: 'processing',
			externalId: initiated.externalId,
			updatedAt: new Date(),
		})
		.where(
			and(
				eq(payments.id, payment.id),
				inArray(payments.status, ['created', 'failed', 'processing']),
			),
		)
		.returning({ id: payments.id })
	if (updated.length === 0) return { kind: 'conflict' }

	return { kind: 'started', redirectUrl: initiated.redirectUrl }
}
