import { and, asc, count, desc, eq } from 'drizzle-orm'
import { cacheLife, cacheTag } from 'next/cache'
import { connection } from 'next/server'
import { db } from '@/db'
import type { Promotion } from '@/db/schema'
import { categories, promotions } from '@/db/schema'
import { filterPromosInWindow } from '@/lib/promo'

export async function getCachedActivePromotions(): Promise<Promotion[]> {
	'use cache'
	cacheLife('hours')
	cacheTag('promos')

	return db
		.select()
		.from(promotions)
		.where(and(eq(promotions.isActive, true), eq(promotions.isPublic, true)))
		.orderBy(asc(promotions.createdAt))
}

export async function getActivePromotions(): Promise<Promotion[]> {
	await connection()
	const promos = await getCachedActivePromotions()
	return filterPromosInWindow(promos, new Date())
}

export async function getPromotionById(id: string): Promise<Promotion | null> {
	const [found] = await db.select().from(promotions).where(eq(promotions.id, id))
	return found ?? null
}

export type AdminPromotionRow = Promotion & { categoryName: string | null }

export async function getAllPromotions({
	page,
	perPage,
}: {
	page: number
	perPage: number
}): Promise<{ rows: AdminPromotionRow[]; total: number }> {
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
}
