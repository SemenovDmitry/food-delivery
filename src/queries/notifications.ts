import { asc, eq } from 'drizzle-orm'
import { type DbExecutor, db } from '@/db'
import type { Notification } from '@/db/schema'
import { notifications } from '@/db/schema'

export const notificationRepository = {
	async listPending(limit: number): Promise<Notification[]> {
		return await db
			.select()
			.from(notifications)
			.where(eq(notifications.status, 'pending'))
			.orderBy(asc(notifications.createdAt))
			.limit(limit)
	},

	async markSent(id: string, tx: DbExecutor = db): Promise<void> {
		await tx
			.update(notifications)
			.set({ status: 'sent', updatedAt: new Date() })
			.where(eq(notifications.id, id))
	},

	async markFailed(id: string, error: string, tx: DbExecutor = db): Promise<void> {
		await tx
			.update(notifications)
			.set({ status: 'failed', error, updatedAt: new Date() })
			.where(eq(notifications.id, id))
	},

	async create(values: typeof notifications.$inferInsert, tx: DbExecutor = db): Promise<void> {
		await tx.insert(notifications).values(values)
	},
}
