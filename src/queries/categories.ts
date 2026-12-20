import { and, asc, count, desc, eq, ne } from 'drizzle-orm'
import { type DbExecutor, db } from '@/db'
import { categories, products } from '@/db/schema'

// ─── Гварды/чтения для actions ──────────────────────────────────────────────

/** Уникальность slug при создании/редактировании (excludeId — не считать себя) */
export async function categorySlugTaken(slug: string, excludeId?: number): Promise<boolean> {
	const rows = await db
		.select({ id: categories.id })
		.from(categories)
		.where(
			excludeId
				? and(eq(categories.slug, slug), ne(categories.id, excludeId))
				: eq(categories.slug, slug),
		)
	return rows.length > 0
}

/** Позиция последней категории — новая встаёт в конец (Q26) */
export async function getLastCategoryPosition(): Promise<number | null> {
	const [last] = await db
		.select({ position: categories.position })
		.from(categories)
		.orderBy(desc(categories.position))
		.limit(1)
	return last?.position ?? null
}

export async function getCategoriesWithCounts() {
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
}

export type AdminCategory = Awaited<ReturnType<typeof getCategoriesWithCounts>>[number]

export async function getCategoryOptions() {
	return await db
		.select({ id: categories.id, name: categories.name })
		.from(categories)
		.orderBy(asc(categories.position), asc(categories.id))
}

export type CategoryOption = Awaited<ReturnType<typeof getCategoryOptions>>[number]

// ─── Записи (CRUD этапа 5) ──────────────────────────────────────────────────

export async function insertCategory(
	tx: DbExecutor,
	values: typeof categories.$inferInsert,
): Promise<{ id: number }> {
	const [created] = await tx.insert(categories).values(values).returning({ id: categories.id })
	return created
}

export async function updateCategoryRow(
	tx: DbExecutor,
	id: number,
	values: Partial<typeof categories.$inferInsert>,
): Promise<void> {
	await tx.update(categories).set(values).where(eq(categories.id, id))
}

/** Порядок после DnD: position = индекс массива, транзакция у reorderCategories */
export async function setCategoryPosition(
	tx: DbExecutor,
	id: number,
	position: number,
): Promise<void> {
	await tx.update(categories).set({ position }).where(eq(categories.id, id))
}

export async function deleteCategoryRow(tx: DbExecutor, id: number): Promise<void> {
	await tx.delete(categories).where(eq(categories.id, id))
}
