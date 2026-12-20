import { asc, eq } from 'drizzle-orm'
import { cacheLife, cacheTag } from 'next/cache'
import { db } from '@/db'
import type { Product } from '@/db/schema'
import { categories, products, setItems } from '@/db/schema'
import { isUuid } from '@/lib/id'
import { imageUrlFor } from '@/lib/s3'

// TODO: WAT: проекция setItems×products (productId/qty/name/price/emoji) написана дважды — listAll и find; вынести в общий select
export type MenuSetComponent = {
	productId: string
	name: string
	price: number
	emoji: string
	qty: number
}

export type MenuProduct = Product & {
	setComponents: MenuSetComponent[]
	/** сумма цен компонентов — зачёркнутая старая цена сета (GLOSSARY «Сет») */
	setOldPrice: number | null
	/**
	 * Полный URL фото (imageUrl хранит КЛЮЧ, Q7): строится на сервере из env
	 * текущего окружения — клиент env не видит, кеш — на deployment-скоуп.
	 */
	imageSrc: string | null
}

export type MenuCategory = {
	id: number
	slug: string
	name: string
	products: MenuProduct[]
}

// Кешируемые чтения — standalone-функции с 'use cache' (кеш живёт на функции,
// в репозиторий попадают ссылками; словарь нейминга — GLOSSARY «Именование запросов»)
async function listAll(): Promise<MenuCategory[]> {
	'use cache'
	cacheLife('hours')
	cacheTag('menu')

	const cats = await db
		.select()
		.from(categories)
		.orderBy(asc(categories.position), asc(categories.id))
	const allProducts = await db
		.select()
		.from(products)
		.orderBy(asc(products.position), asc(products.name))
	const items = await db
		.select({
			setId: setItems.setId,
			productId: setItems.productId,
			qty: setItems.qty,
			name: products.name,
			price: products.price,
			emoji: products.emoji,
		})
		.from(setItems)
		.innerJoin(products, eq(setItems.productId, products.id))

	const componentsBySet = new Map<string, MenuSetComponent[]>()

	for (const item of items) {
		const list = componentsBySet.get(item.setId) ?? []
		list.push({
			productId: item.productId,
			name: item.name,
			price: item.price,
			emoji: item.emoji,
			qty: item.qty,
		})
		componentsBySet.set(item.setId, list)
	}

	return cats.map((cat) => ({
		id: cat.id,
		slug: cat.slug,
		name: cat.name,
		products: allProducts
			.filter((p) => p.categoryId === cat.id && p.isActive)
			.map((p): MenuProduct => {
				if (p.type !== 'set') {
					return { ...p, setComponents: [], setOldPrice: null, imageSrc: imageUrlFor(p.imageUrl) }
				}
				const components = componentsBySet.get(p.id) ?? []
				const oldPrice = components.reduce((sum, c) => sum + c.price * c.qty, 0)
				return {
					...p,
					setComponents: components,
					setOldPrice: oldPrice,
					imageSrc: imageUrlFor(p.imageUrl),
				}
			}),
	}))
}

/** Один товар с составом (для страницы/модалки товара); кешируется с тегом `menu` */
async function find(id: string): Promise<MenuProduct | null> {
	'use cache'
	cacheLife('hours')
	cacheTag('menu')

	// невалидный uuid (обрезанная ссылка) роняет запрос в Postgres — отсекаем до БД (§5.24)
	if (!isUuid(id)) return null

	const [product] = await db.select().from(products).where(eq(products.id, id))
	if (!product) return null

	const components =
		product.type === 'set'
			? await db
					.select({
						productId: setItems.productId,
						qty: setItems.qty,
						name: products.name,
						price: products.price,
						emoji: products.emoji,
					})
					.from(setItems)
					.innerJoin(products, eq(setItems.productId, products.id))
					.where(eq(setItems.setId, product.id))
			: []

	const oldPrice = components.reduce((sum, c) => sum + c.price * c.qty, 0)
	return {
		...product,
		setComponents: product.type === 'set' ? components : [],
		setOldPrice: product.type === 'set' ? oldPrice : null,
		imageSrc: imageUrlFor(product.imageUrl),
	}
}

export const menuRepository = { listAll, find }
