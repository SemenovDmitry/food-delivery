import { inArray } from 'drizzle-orm'
import { currentExecutor, db } from '@/db'
import type { Setting } from '@/db/schema'
import { settings } from '@/db/schema'

export const settingsRepository = {
	async listByKeys(keys: readonly string[]): Promise<Setting[]> {
		return await db
			.select()
			.from(settings)
			.where(inArray(settings.key, [...keys]))
	},

	async upsert(entry: { key: string; value: string }): Promise<void> {
		const tx = currentExecutor()
		await tx
			.insert(settings)
			.values({ ...entry, updatedAt: new Date() })
			.onConflictDoUpdate({
				target: settings.key,
				set: { value: entry.value, updatedAt: new Date() },
			})
	},
}
