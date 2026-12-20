import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import { env } from '@/lib/env'
import * as schema from './schema'

const client = postgres(env.DATABASE_URL, { max: 10 })

export const db = drizzle(client, { schema })

/** Транзакция caller'а — извлечена из сигнатуры db.transaction (drizzle postgres-js) */
export type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

/** db или транзакция caller'а: примитивы слоя queries работают в обоих режимах */
export type DbExecutor = typeof db | DbTx
