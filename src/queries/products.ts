import { and, asc, count, desc, eq, inArray } from 'drizzle-orm'
import { currentExecutor, db } from '@/db'
import type { NewProduct, NewSetItem } from '@/db/schema'
import { categories, products, setItems } from '@/db/schema'
import type { ProductType } from '@/lib/constants'

export type AdminProduct = {
	id: string
	name: string
	emoji: string
	price: number
	type: ProductType
	isActive: boolean
	position: number
	categoryId: number
	categoryName: string
}

export type AdminSetComponent = {
	productId: string
	name: string
	price: number
	qty: number
}

export const productRepository = {
	async findActiveId(productId: string): Promise<string | null> {
		const [found] = await db
			.select({ id: products.id })
			.from(products)
			.where(and(eq(products.id, productId), eq(products.isActive, true)))
		return found?.id ?? null
	},

	async findExistingIds(ids: readonly string[]): Promise<string[]> {
		const found = await db
			.select({ id: products.id })
			.from(products)
			.where(inArray(products.id, [...ids]))
		return found.map((row) => row.id)
	},

	async lastPositionInCategory(categoryId: number): Promise<number | null> {
		const [last] = await db
			.select({ position: products.position })
			.from(products)
			.where(eq(products.categoryId, categoryId))
			.orderBy(desc(products.position))
			.limit(1)
		return last?.position ?? null
	},

	async findImage(productId: string): Promise<{ id: string; imageUrl: string | null } | null> {
		const [product] = await db
			.select({ id: products.id, imageUrl: products.imageUrl })
			.from(products)
			.where(eq(products.id, productId))
		return product ?? null
	},

	async countSetItems(productId: string): Promise<number> {
		const [{ value }] = await db
			.select({ value: count() })
			.from(setItems)
			.where(eq(setItems.productId, productId))
		return value
	},

	async countInCategory(categoryId: number): Promise<number> {
		const [{ value }] = await db
			.select({ value: count() })
			.from(products)
			.where(eq(products.categoryId, categoryId))
		return value
	},

	async listAdmin({
		categoryId,
		page,
		perPage,
	}: {
		categoryId: number | null
		page: number
		perPage: number
	}): Promise<{
		rows: AdminProduct[]
		total: number
	}> {
		const where = categoryId ? eq(products.categoryId, categoryId) : undefined

		const rows = await db
			.select({
				id: products.id,
				name: products.name,
				emoji: products.emoji,
				price: products.price,
				type: products.type,
				isActive: products.isActive,
				position: products.position,
				categoryId: products.categoryId,
				categoryName: categories.name,
			})
			.from(products)
			.innerJoin(categories, eq(products.categoryId, categories.id))
			.where(where)
			.orderBy(asc(categories.position), asc(products.position), asc(products.id))
			.limit(perPage)
			.offset((page - 1) * perPage)

		const [{ value: total }] = await db.select({ value: count() }).from(products).where(where)

		return { rows, total }
	},

	async findAdmin(id: string): Promise<{
		product: typeof products.$inferSelect
		components: AdminSetComponent[]
	} | null> {
		const [product] = await db.select().from(products).where(eq(products.id, id))
		if (!product) return null

		const components =
			product.type === 'set'
				? await db
						.select({
							productId: setItems.productId,
							name: products.name,
							price: products.price,
							qty: setItems.qty,
						})
						.from(setItems)
						.innerJoin(products, eq(setItems.productId, products.id))
						.where(eq(setItems.setId, product.id))
						.orderBy(asc(setItems.id))
				: []

		return { product, components }
	},

	async listByCategory(categoryId: number) {
		return await db
			.select({
				id: products.id,
				name: products.name,
				emoji: products.emoji,
				price: products.price,
				type: products.type,
				isActive: products.isActive,
			})
			.from(products)
			.where(eq(products.categoryId, categoryId))
			.orderBy(asc(products.position), asc(products.id))
	},

	async listOptions() {
		return await db
			.select({ id: products.id, name: products.name, type: products.type })
			.from(products)
			.orderBy(asc(products.name))
	},

	async create(values: NewProduct): Promise<{ id: string }> {
		const tx = currentExecutor()
		const [created] = await tx.insert(products).values(values).returning({ id: products.id })
		return created
	},

	async update(id: string, values: Partial<NewProduct>): Promise<void> {
		const tx = currentExecutor()
		await tx.update(products).set(values).where(eq(products.id, id))
	},

	async setActive(id: string, isActive: boolean): Promise<void> {
		const tx = currentExecutor()
		await tx.update(products).set({ isActive, updatedAt: new Date() }).where(eq(products.id, id))
	},

	async delete(id: string): Promise<void> {
		const tx = currentExecutor()
		await tx.delete(products).where(eq(products.id, id))
	},

	async setPosition(id: string, position: number): Promise<void> {
		const tx = currentExecutor()
		await tx.update(products).set({ position, updatedAt: new Date() }).where(eq(products.id, id))
	},

	async createSetItems(values: NewSetItem[]): Promise<void> {
		const tx = currentExecutor()
		await tx.insert(setItems).values(values)
	},

	async deleteSetItems(setId: string): Promise<void> {
		const tx = currentExecutor()
		await tx.delete(setItems).where(eq(setItems.setId, setId))
	},

	async setImage(productId: string, imageKey: string | null): Promise<void> {
		const tx = currentExecutor()
		await tx
			.update(products)
			.set({ imageUrl: imageKey, updatedAt: new Date() })
			.where(eq(products.id, productId))
	},
}
