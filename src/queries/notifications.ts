import { asc, eq } from 'drizzle-orm'
import { currentExecutor, db } from '@/db'
import type { NewNotification, Notification } from '@/db/schema'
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

	async markSent(id: string): Promise<void> {
		const tx = currentExecutor()
		await tx
			.update(notifications)
			.set({ status: 'sent', updatedAt: new Date() })
			.where(eq(notifications.id, id))
	},

	async markFailed(id: string, error: string): Promise<void> {
		const tx = currentExecutor()
		await tx
			.update(notifications)
			.set({ status: 'failed', error, updatedAt: new Date() })
			.where(eq(notifications.id, id))
	},

	async create(values: NewNotification): Promise<void> {
		const tx = currentExecutor()
		await tx.insert(notifications).values(values)
	},
}
