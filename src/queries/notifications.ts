import { asc, eq } from 'drizzle-orm'
import { type DbExecutor, db } from '@/db'
import type { Notification } from '@/db/schema'
import { notifications } from '@/db/schema'

/** Батч флушера: pending по createdAt (батч 20, §5.16) */
export async function getPendingNotifications(limit: number): Promise<Notification[]> {
	return await db
		.select()
		.from(notifications)
		.where(eq(notifications.status, 'pending'))
		.orderBy(asc(notifications.createdAt))
		.limit(limit)
}

export async function markNotificationSent(tx: DbExecutor, id: string): Promise<void> {
	await tx
		.update(notifications)
		.set({ status: 'sent', updatedAt: new Date() })
		.where(eq(notifications.id, id))
}

/** failed — терминален, ретраев нет (§5.16) */
export async function markNotificationFailed(
	tx: DbExecutor,
	id: string,
	error: string,
): Promise<void> {
	await tx
		.update(notifications)
		.set({ status: 'failed', error, updatedAt: new Date() })
		.where(eq(notifications.id, id))
}

/**
 * Строка аутбокса. Событийные уведомления (SMS «заказ готов») пишутся в той
 * же транзакции, что событие (§5.16); интерактивные OTP шлются напрямую
 * (direct send, мимо флушера).
 */
export async function insertNotification(
	tx: DbExecutor,
	values: typeof notifications.$inferInsert,
): Promise<void> {
	await tx.insert(notifications).values(values)
}
