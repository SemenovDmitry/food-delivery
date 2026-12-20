import { and, asc, count, desc, eq, ne } from 'drizzle-orm'
import { type DbExecutor, db } from '@/db'
import { categories, products } from '@/db/schema'

export const categoryRepository = {
	/** Уникальность slug при создании/редактировании (excludeId — не считать себя) */
	async slugTaken(slug: string, excludeId?: number): Promise<boolean> {
		const rows = await db
			.select({ id: categories.id })
			.from(categories)
			.where(
				excludeId
					? and(eq(categories.slug, slug), ne(categories.id, excludeId))
					: eq(categories.slug, slug),
			)
		return rows.length > 0
	},

	/** Существование категории (валидация формы товара) */
	async exists(categoryId: number): Promise<boolean> {
		const [found] = await db
			.select({ id: categories.id })
			.from(categories)
			.where(eq(categories.id, categoryId))
		return found !== undefined
	},

	/** Позиция последней категории — новая встаёт в конец (Q26) */
	async lastPosition(): Promise<number | null> {
		const [last] = await db
			.select({ position: categories.position })
			.from(categories)
			.orderBy(desc(categories.position))
			.limit(1)
		return last?.position ?? null
	},

	async listWithCounts() {
		return await db
			.select({
				id: categories.id,
				slug: categories.slug,
				name: categories.name,
				position: categories.position,
				productCount: count(products.id),
			})
			.from(categories)
			.leftJoin(products, eq(products.categoryId, categories.id))
			.groupBy(categories.id)
			.orderBy(asc(categories.position), asc(categories.id))
	},

	async listOptions() {
		return await db
			.select({ id: categories.id, name: categories.name })
			.from(categories)
			.orderBy(asc(categories.position), asc(categories.id))
	},

	async create(tx: DbExecutor, values: typeof categories.$inferInsert): Promise<{ id: number }> {
		const [created] = await tx.insert(categories).values(values).returning({ id: categories.id })
		return created
	},

	async update(
		tx: DbExecutor,
		id: number,
		values: Partial<typeof categories.$inferInsert>,
	): Promise<void> {
		await tx.update(categories).set(values).where(eq(categories.id, id))
	},

	/** Порядок после DnD: position = индекс массива, транзакция у reorderCategories */
	async setPosition(tx: DbExecutor, id: number, position: number): Promise<void> {
		await tx.update(categories).set({ position }).where(eq(categories.id, id))
	},

	async delete(tx: DbExecutor, id: number): Promise<void> {
		await tx.delete(categories).where(eq(categories.id, id))
	},
}

export type AdminCategory = Awaited<ReturnType<typeof categoryRepository.listWithCounts>>[number]

export type CategoryOption = Awaited<ReturnType<typeof categoryRepository.listOptions>>[number]
