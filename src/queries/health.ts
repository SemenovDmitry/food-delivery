import { sql } from 'drizzle-orm'
import { db } from '@/db'

/** Живость Postgres для health-роута (SELECT 1); таймаут и S3-пинг — у caller'а */
export async function pingDatabase(): Promise<void> {
	await db.execute(sql`SELECT 1`)
}
