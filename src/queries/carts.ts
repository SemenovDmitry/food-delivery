import { and, asc, eq } from 'drizzle-orm'
import { type DbExecutor, db } from '@/db'
import type { Cart } from '@/db/schema'
import { cartItems, carts, products } from '@/db/schema'
import type { CartLine } from '@/lib/cart-types'
import { MAX_QTY } from '@/lib/constants'

/**
 * Корзина и её позиции. Записи принимают tx: DbExecutor первым параметром —
 * работают внутри транзакции caller'а и снаружи (словарь нейминга — GLOSSARY
 * «Именование запросов»).
 */
export const cartRepository = {
	async findByUserId(userId: string): Promise<Cart | null> {
		const [found] = await db.select().from(carts).where(eq(carts.userId, userId))
		return found ?? null
	},

	async findById(cartId: string): Promise<Cart | null> {
		const [found] = await db.select().from(carts).where(eq(carts.id, cartId))
		return found ?? null
	},

	async listLines(cartId: string): Promise<CartLine[]> {
		return await db
			.select({ product: products, qty: cartItems.qty })
			.from(cartItems)
			.innerJoin(products, eq(cartItems.productId, products.id))
			.where(eq(cartItems.cartId, cartId))
			.orderBy(asc(cartItems.id))
	},

	/** Строка корзины по товару (проверка перед update/delete в actions) */
	async findItem(
		cartId: string,
		productId: string,
		tx: DbExecutor = db,
	): Promise<typeof cartItems.$inferSelect | null> {
		const [found] = await tx
			.select()
			.from(cartItems)
			.where(and(eq(cartItems.cartId, cartId), eq(cartItems.productId, productId)))
		return found ?? null
	},

	async create(tx: DbExecutor, values: { userId?: string } = {}): Promise<Cart> {
		const [created] = await tx.insert(carts).values(values).returning()
		return created
	},

	async setPromo(tx: DbExecutor, cartId: string, promoId: string | null): Promise<void> {
		await tx.update(carts).set({ promoId, updatedAt: new Date() }).where(eq(carts.id, cartId))
	},

	/** Гостевая корзина становится корзиной пользователя при логине (этап 3) */
	async adopt(tx: DbExecutor, cartId: string, userId: string): Promise<void> {
		await tx.update(carts).set({ userId, updatedAt: new Date() }).where(eq(carts.id, cartId))
	},

	async setItemQty(tx: DbExecutor, itemId: string, qty: number): Promise<void> {
		await tx.update(cartItems).set({ qty }).where(eq(cartItems.id, itemId))
	},

	async deleteItem(tx: DbExecutor, itemId: string): Promise<void> {
		await tx.delete(cartItems).where(eq(cartItems.id, itemId))
	},

	/** Гостевая корзина удаляется после слияния — позиции уходят по onDelete: cascade */
	async delete(tx: DbExecutor, cartId: string): Promise<void> {
		await tx.delete(carts).where(eq(carts.id, cartId))
	},

	/**
	 * Очистка корзины после оформления: позиции удалены, промо снят. Без
	 * updatedAt — в отличие от setPromo, снапшот уже уехал в заказ.
	 */
	async clear(tx: DbExecutor, cartId: string): Promise<void> {
		await tx.delete(cartItems).where(eq(cartItems.cartId, cartId))
		await tx.update(carts).set({ promoId: null }).where(eq(carts.id, cartId))
	},

	/**
	 * Вставка позиции или наращивание с капом MAX_QTY — единый шейп трёх callers
	 * (addToCart, repeatOrder, mergeGuestCartOnAuth; было ×3 руками). Внутри tx
	 * caller'а: у addToCart одна мутация — всё равно в транзакции (дисциплина §5.10).
	 */
	async bump(tx: DbExecutor, cartId: string, productId: string, qty: number): Promise<void> {
		const existing = await this.findItem(cartId, productId, tx)
		if (existing) {
			await this.setItemQty(tx, existing.id, Math.min(MAX_QTY, existing.qty + qty))
		} else {
			await tx.insert(cartItems).values({ cartId, productId, qty })
		}
	},
}
