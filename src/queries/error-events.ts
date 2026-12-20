import { db } from '@/db'
import { errorEvents } from '@/db/schema'

export const errorEventRepository = {
	/**
	 * DB-sink логгера (этап 11, GLOSSARY «Sink»): записи level ≥ 40 fire-and-forget'ом
	 * падают в error_events — задел под Sentry (§9). Сбой вставки МОЛЧИТ: error_events
	 * никогда не логирует сам себя, stdout-запись не зависит от БД.
	 */
	async create(values: typeof errorEvents.$inferInsert): Promise<void> {
		await db
			.insert(errorEvents)
			.values(values)
			.catch(() => {})
	},
}
