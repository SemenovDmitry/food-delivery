import { AsyncLocalStorage } from 'node:async_hooks'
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

/**
 * Ambient-транзакция (вариант ALS, 2026-12-20): withTransaction открывает
 * drizzle-транзакцию и кладёт tx в AsyncLocalStorage — все асинхронные потомки
 * колбэка наследуют контекст, репозитории извлекают исполнитель через
 * currentExecutor() и передавать его не нужно. Снаружи scope getStore() пуст →
 * глобальный пул. Правила: без detached-промисов внутри scope (tx может
 * закоммититься раньше) и внешние вызовы провайдеров — вне scope (держат
 * соединение). db.transaction живёт ТОЛЬКО здесь; сырой db импортируют
 * только движок (src/db/**) и осознанные исключения — импорт-гвард
 * db-guard.test.ts.
 */
const txStorage = new AsyncLocalStorage<{ tx: DbTx }>()

/** Исполнитель текущего контекста: tx внутри withTransaction, иначе глобальный пул */
export const currentExecutor = (): DbExecutor => txStorage.getStore()?.tx ?? db

export function withTransaction<T>(fn: () => Promise<T>): Promise<T> {
	return db.transaction((tx) => txStorage.run({ tx }, fn))
}
