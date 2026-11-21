import { and, eq, inArray, lt } from 'drizzle-orm'
import type { db } from '@/db'
import { orderStatusEvents, orders, payments } from '@/db/schema'
import { ACTIVE_STATUSES } from '@/lib/order-timeline'
import { paymentWindowCutoff } from './window'

/** Транзакция caller'а — извлечена из сигнатуры db.transaction (drizzle postgres-js) */
export type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

/** Исходы операции Тайм-аута: канонический путь исполнен | заказ уже разрешили (гонка) */
export type TimeoutOutcome = 'timed-out' | 'already-resolved'

/**
 * Тайм-аут Окна оплаты (этап 15) — единственный писатель cancelled_by_timeout:
 * условный UPDATE orders → cancelled_by_timeout + payments → cancelled +
 * строка в order_status_events. Запись идёт ВНУТРИ tx caller'а — операция не
 * владеет транзакцией (обе ветки-caller'а уже имеют свою; осознанная асимметрия
 * с cancelOrderCore, который владеет tx сам).
 *
 * Предикат окна встроен в WHERE (pending + активный + просрочен): операция не
 * может отменить не-просроченный заказ, даже если caller ошибся.
 *
 * Callers — обе ветки одного исхода «просрочка»:
 * - TTL-гард webhook-core (ленивая проверка при вебхуке) — внутри tx вебхука;
 * - Свип автоджобы (батч-обход, GLOSSARY) — по-заказные транзакции, дисциплина
 *   «сбой одного не роняет партию» остаётся у Свипа.
 *
 * 'already-resolved' — conditional UPDATE дал 0 строк: заказ разрешили между
 * выборкой и tx (оплачен/отменён). Операция ничего не пишет; aftermath — у
 * caller'а: webhook-core закрывает платёж мёртвого заказа (webhook-домен),
 * Свип тихо пропускает (платёж закрыл тот, кто отменил заказ).
 */
export async function timeoutExpiredOrder(tx: DbTx, orderId: string): Promise<TimeoutOutcome> {
	const timedOut = await tx
		.update(orders)
		.set({ status: 'cancelled_by_timeout', updatedAt: new Date() })
		.where(
			and(
				eq(orders.id, orderId),
				eq(orders.paymentStatus, 'pending'),
				inArray(orders.status, [...ACTIVE_STATUSES]),
				lt(orders.createdAt, paymentWindowCutoff()),
			),
		)
		.returning({ id: orders.id })
	if (timedOut.length === 0) return 'already-resolved'

	await tx
		.update(payments)
		.set({ status: 'cancelled', updatedAt: new Date() })
		.where(eq(payments.orderId, orderId))
	await tx.insert(orderStatusEvents).values({ orderId, status: 'cancelled_by_timeout' })
	return 'timed-out'
}
