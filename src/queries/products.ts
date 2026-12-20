import { and, asc, count, desc, eq, inArray } from 'drizzle-orm'
import { type DbExecutor, db } from '@/db'
import { categories, products, setItems } from '@/db/schema'
import type { ProductType } from '@/lib/constants'

/** Товар доступен для добавления в корзину: только isActive (скрытый не добавляется, Q16) */
export async function findActiveProductId(productId: string): Promise<string | null> {
	const [found] = await db
		.select({ id: products.id })
		.from(products)
		.where(and(eq(products.id, productId), eq(products.isActive, true)))
	return found?.id ?? null
}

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

/** Список товаров для /admin/products (этап 5): порядок витрины, join категории */
export async function getAdminProducts({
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
}

export type AdminSetComponent = {
	productId: string
	name: string
	price: number
	qty: number
}

export async function getAdminProduct(id: string): Promise<{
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
}

export async function getCategoryProducts(categoryId: number) {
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
}

export async function getProductOptions() {
	return await db
		.select({ id: products.id, name: products.name, type: products.type })
		.from(products)
		.orderBy(asc(products.name))
}

// ─── Гварды/чтения для actions ──────────────────────────────────────────────

/** Существование категории (валидация формы товара) */
export async function categoryExists(categoryId: number): Promise<boolean> {
	const [found] = await db
		.select({ id: categories.id })
		.from(categories)
		.where(eq(categories.id, categoryId))
	return found !== undefined
}

/** Существующие id из присланного списка (валидация состава сета) */
export async function getExistingProductIds(ids: readonly string[]): Promise<string[]> {
	const found = await db
		.select({ id: products.id })
		.from(products)
		.where(inArray(products.id, [...ids]))
	return found.map((row) => row.id)
}

/** Позиция последнего товара категории — новый встаёт в конец (Q26) */
export async function getLastProductPositionInCategory(categoryId: number): Promise<number | null> {
	const [last] = await db
		.select({ position: products.position })
		.from(products)
		.where(eq(products.categoryId, categoryId))
		.orderBy(desc(products.position))
		.limit(1)
	return last?.position ?? null
}

/** Существование товара + текущий ключ фото (upload/remove — старый объект бакета) */
export async function findProductImage(
	productId: string,
): Promise<{ id: string; imageUrl: string | null } | null> {
	const [product] = await db
		.select({ id: products.id, imageUrl: products.imageUrl })
		.from(products)
		.where(eq(products.id, productId))
	return product ?? null
}

/** Сколько сетов содержат товар — гвард удаления (FK restrict → осмысленная ошибка) */
export async function getSetItemsCount(productId: string): Promise<number> {
	const [{ value }] = await db
		.select({ value: count() })
		.from(setItems)
		.where(eq(setItems.productId, productId))
	return value
}

/** Сколько товаров в категории — гвард удаления категории (FK restrict) */
export async function getProductCountInCategory(categoryId: number): Promise<number> {
	const [{ value }] = await db
		.select({ value: count() })
		.from(products)
		.where(eq(products.categoryId, categoryId))
	return value
}

// ─── Записи (CRUD этапа 5) ──────────────────────────────────────────────────

export async function insertProduct(
	tx: DbExecutor,
	values: typeof products.$inferInsert,
): Promise<{ id: string }> {
	const [created] = await tx.insert(products).values(values).returning({ id: products.id })
	return created
}

export async function updateProductRow(
	tx: DbExecutor,
	id: string,
	values: Partial<typeof products.$inferInsert>,
): Promise<void> {
	await tx.update(products).set(values).where(eq(products.id, id))
}

/** Деактивация (Q16): скрывает из каталога, корзину не трогает */
export async function setProductIsActive(
	tx: DbExecutor,
	id: string,
	isActive: boolean,
): Promise<void> {
	await tx.update(products).set({ isActive, updatedAt: new Date() }).where(eq(products.id, id))
}

export async function deleteProductRow(tx: DbExecutor, id: string): Promise<void> {
	await tx.delete(products).where(eq(products.id, id))
}

/** Порядок после DnD внутри категории: position = индекс массива */
export async function setProductPosition(
	tx: DbExecutor,
	id: string,
	position: number,
): Promise<void> {
	await tx.update(products).set({ position, updatedAt: new Date() }).where(eq(products.id, id))
}

export async function insertSetItems(
	tx: DbExecutor,
	values: (typeof setItems.$inferInsert)[],
): Promise<void> {
	await tx.insert(setItems).values(values)
}

/** Уход из сета / пересоздание состава (паттерн сидера): состав пустеет */
export async function deleteSetItemsBySetId(tx: DbExecutor, setId: string): Promise<void> {
	await tx.delete(setItems).where(eq(setItems.setId, setId))
}

/** Ключ фото товара: контент-хэш → immutable-кеш безопасен (Q7/Q8) */
export async function setProductImageUrl(
	tx: DbExecutor,
	productId: string,
	key: string,
): Promise<void> {
	await tx
		.update(products)
		.set({ imageUrl: key, updatedAt: new Date() })
		.where(eq(products.id, productId))
}

/** «Убрать фото»: витрина вернётся к emoji-фолбэку */
export async function clearProductImage(tx: DbExecutor, productId: string): Promise<void> {
	await tx
		.update(products)
		.set({ imageUrl: null, updatedAt: new Date() })
		.where(eq(products.id, productId))
}
