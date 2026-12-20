import { and, asc, count, desc, eq, ne } from 'drizzle-orm'
import { cacheLife, cacheTag } from 'next/cache'
import { connection } from 'next/server'
import { type DbExecutor, db } from '@/db'
import type { Promotion } from '@/db/schema'
import { categories, promotions } from '@/db/schema'
import { filterPromosInWindow } from '@/lib/promo'

export type AdminPromotion = Promotion & { categoryName: string | null }

// Кешируемая витринная выборка — standalone-функция с 'use cache' (кеш живёт
// на функции; в репозиторий попадает ссылкой; §5.3: кешируем данные isActive+isPublic,
// окно startsAt/endsAt фильтруется на чтении вне кеша — listActive)
async function listActiveCached(): Promise<Promotion[]> {
	'use cache'
	cacheLife('hours')
	cacheTag('promos')

	return db
		.select()
		.from(promotions)
		.where(and(eq(promotions.isActive, true), eq(promotions.isPublic, true)))
		.orderBy(asc(promotions.createdAt))
}

async function listActive(): Promise<Promotion[]> {
	await connection()
	const promos = await listActiveCached()
	return filterPromosInWindow(promos, new Date())
}

export const promotionRepository = {
	/** Кешируемая витринная выборка (тег promos) — для ETag в GET /api/promotions */
	listActiveCached,

	listActive,

	async find(id: string): Promise<Promotion | null> {
		const [found] = await db.select().from(promotions).where(eq(promotions.id, id))
		return found ?? null
	},

	/** Поиск по коду с поля ввода (в т.ч. скрытые промокоды — единственный их путь) */
	async findByCode(code: string): Promise<Promotion | null> {
		const [found] = await db.select().from(promotions).where(eq(promotions.code, code))
		return found ?? null
	},

	/** Уникальность кода при создании/редактировании (excludeId — не считать себя) */
	async codeTaken(code: string | null, excludeId?: string): Promise<boolean> {
		if (!code) return false
		const rows = await db
			.select({ id: promotions.id })
			.from(promotions)
			.where(
				excludeId
					? and(eq(promotions.code, code), ne(promotions.id, excludeId))
					: eq(promotions.code, code),
			)
		return rows.length > 0
	},

	async listAdmin({
		page,
		perPage,
	}: {
		page: number
		perPage: number
	}): Promise<{ rows: AdminPromotion[]; total: number }> {
		const rows = await db
			.select({
				promotion: promotions,
				categoryName: categories.name,
			})
			.from(promotions)
			.leftJoin(categories, eq(promotions.categoryId, categories.id))
			.orderBy(desc(promotions.createdAt))
			.limit(perPage)
			.offset((page - 1) * perPage)

		const [{ value: total }] = await db.select({ value: count() }).from(promotions)

		return {
			rows: rows.map(({ promotion, categoryName }) => ({ ...promotion, categoryName })),
			total,
		}
	},

	// ─── Записи (CRUD этапа 5; FK orders.promoId/carts.promoId — set null) ────

	async create(tx: DbExecutor, values: typeof promotions.$inferInsert): Promise<{ id: string }> {
		const [created] = await tx.insert(promotions).values(values).returning({ id: promotions.id })
		return created
	},

	async update(
		tx: DbExecutor,
		id: string,
		values: Partial<typeof promotions.$inferInsert>,
	): Promise<void> {
		await tx.update(promotions).set(values).where(eq(promotions.id, id))
	},

	/** Тумблер акции: set БЕЗ updatedAt — как было (этап 5) */
	async setActive(tx: DbExecutor, id: string, isActive: boolean): Promise<void> {
		await tx.update(promotions).set({ isActive }).where(eq(promotions.id, id))
	},

	async delete(tx: DbExecutor, id: string): Promise<void> {
		await tx.delete(promotions).where(eq(promotions.id, id))
	},
}
