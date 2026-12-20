import { and, asc, count, desc, eq, ne } from 'drizzle-orm'
import { currentExecutor, db } from '@/db'
import type { NewCategory } from '@/db/schema'
import { categories, products } from '@/db/schema'

export const categoryRepository = {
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

	async exists(categoryId: number): Promise<boolean> {
		const [found] = await db
			.select({ id: categories.id })
			.from(categories)
			.where(eq(categories.id, categoryId))
		return found !== undefined
	},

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

	async create(values: NewCategory): Promise<{ id: number }> {
		const tx = currentExecutor()
		const [created] = await tx.insert(categories).values(values).returning({ id: categories.id })
		return created
	},

	async update(id: number, values: Partial<NewCategory>): Promise<void> {
		const tx = currentExecutor()
		await tx.update(categories).set(values).where(eq(categories.id, id))
	},

	/** Порядок после DnD: position = индекс массива, транзакция у reorderCategories */
	async setPosition(id: number, position: number): Promise<void> {
		const tx = currentExecutor()
		await tx.update(categories).set({ position }).where(eq(categories.id, id))
	},

	async delete(id: number): Promise<void> {
		const tx = currentExecutor()
		await tx.delete(categories).where(eq(categories.id, id))
	},
}

export type AdminCategory = Awaited<ReturnType<typeof categoryRepository.listWithCounts>>[number]

export type CategoryOption = Awaited<ReturnType<typeof categoryRepository.listOptions>>[number]
