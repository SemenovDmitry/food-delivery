import { asc, count, eq } from 'drizzle-orm'
import { db } from '@/db'
import { categories, products } from '@/db/schema'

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

export type AdminCategoryRow = Awaited<ReturnType<typeof getCategoriesWithCounts>>[number]

export async function getCategoryOptions() {
	return await db
		.select({ id: categories.id, name: categories.name })
		.from(categories)
		.orderBy(asc(categories.position), asc(categories.id))
}

export type CategoryOption = Awaited<ReturnType<typeof getCategoryOptions>>[number]
