import { db } from '@/db'
import { errorEvents } from '@/db/schema'

export const errorEventRepository = {
	async create(values: typeof errorEvents.$inferInsert): Promise<void> {
		await db
			.insert(errorEvents)
			.values(values)
			.catch(() => {})
	},
}
