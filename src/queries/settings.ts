import { inArray } from 'drizzle-orm'
import { type DbExecutor, db } from '@/db'
import type { Setting } from '@/db/schema'
import { settings } from '@/db/schema'

export const settingsRepository = {
	/** Строки settings по ключам (значения — строки, парсинг и фолбэки у потребителей) */
	async listByKeys(keys: readonly string[]): Promise<Setting[]> {
		return await db
			.select()
			.from(settings)
			.where(inArray(settings.key, [...keys]))
	},

	/** Upsert по ключу (tx upsert'ов saveDeliverySettings) */
	async upsert(tx: DbExecutor, entry: { key: string; value: string }): Promise<void> {
		await tx
			.insert(settings)
			.values({ ...entry, updatedAt: new Date() })
			.onConflictDoUpdate({
				target: settings.key,
				set: { value: entry.value, updatedAt: new Date() },
			})
	},
}
