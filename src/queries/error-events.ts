import { db } from '@/db'
import type { NewErrorEvent } from '@/db/schema'
import { errorEvents } from '@/db/schema'

export const errorEventRepository = {
	async create(values: NewErrorEvent): Promise<void> {
		await db
			.insert(errorEvents)
			.values(values)
			.catch(() => {})
	},
}
