import { and, asc, eq } from 'drizzle-orm'
import { type DbExecutor, db } from '@/db'
import type { Cart } from '@/db/schema'
import { cartItems, carts, products } from '@/db/schema'
import type { CartLine } from '@/lib/cart-types'
import { MAX_QTY } from '@/lib/constants'

// ─── Чтения ─────────────────────────────────────────────────────────────────

export async function findCartByUserId(userId: string): Promise<Cart | null> {
	const [found] = await db.select().from(carts).where(eq(carts.userId, userId))
	return found ?? null
}

export async function findCartById(cartId: string): Promise<Cart | null> {
	const [found] = await db.select().from(carts).where(eq(carts.id, cartId))
	return found ?? null
}

export async function getCartLines(cartId: string): Promise<CartLine[]> {
	return await db
		.select({ product: products, qty: cartItems.qty })
		.from(cartItems)
		.innerJoin(products, eq(cartItems.productId, products.id))
		.where(eq(cartItems.cartId, cartId))
		.orderBy(asc(cartItems.id))
}

/** Строка корзины по товару (проверка перед update/delete в actions) */
export async function findCartItem(
	cartId: string,
	productId: string,
	tx: DbExecutor = db,
): Promise<typeof cartItems.$inferSelect | null> {
	const [found] = await tx
		.select()
		.from(cartItems)
		.where(and(eq(cartItems.cartId, cartId), eq(cartItems.productId, productId)))
	return found ?? null
}

// ─── Записи (tx: DbExecutor — работают внутри транзакции caller'а и снаружи) ──

export async function createCart(tx: DbExecutor, values: { userId?: string } = {}): Promise<Cart> {
	const [created] = await tx.insert(carts).values(values).returning()
	return created
}

export async function setCartPromo(
	tx: DbExecutor,
	cartId: string,
	promoId: string | null,
): Promise<void> {
	await tx.update(carts).set({ promoId, updatedAt: new Date() }).where(eq(carts.id, cartId))
}

/** Гостевая корзина становится корзиной пользователя при логине (этап 3) */
export async function adoptCart(tx: DbExecutor, cartId: string, userId: string): Promise<void> {
	await tx.update(carts).set({ userId, updatedAt: new Date() }).where(eq(carts.id, cartId))
}

export async function setCartItemQty(tx: DbExecutor, itemId: string, qty: number): Promise<void> {
	await tx.update(cartItems).set({ qty }).where(eq(cartItems.id, itemId))
}

export async function removeCartItem(tx: DbExecutor, itemId: string): Promise<void> {
	await tx.delete(cartItems).where(eq(cartItems.id, itemId))
}

/** Гостевая корзина удаляется после слияния — позиции уходят по onDelete: cascade */
export async function deleteCart(tx: DbExecutor, cartId: string): Promise<void> {
	await tx.delete(carts).where(eq(carts.id, cartId))
}

/**
 * Очистка корзины после оформления: позиции удалены, промо снят. Без
 * updatedAt — в отличие от setCartPromo, снапшот уже уехал в заказ.
 */
export async function clearCart(tx: DbExecutor, cartId: string): Promise<void> {
	await tx.delete(cartItems).where(eq(cartItems.cartId, cartId))
	await tx.update(carts).set({ promoId: null }).where(eq(carts.id, cartId))
}

/**
 * Вставка позиции или наращивание с капом MAX_QTY — единый шейп трёх callers
 * (addToCart, repeatOrder, mergeGuestCartOnAuth; было ×3 руками). Внутри tx
 * caller'а: у addToCart одна мутация — всё равно в транзакции (дисциплина §5.10).
 */
export async function bumpCartItem(
	tx: DbExecutor,
	cartId: string,
	productId: string,
	qty: number,
): Promise<void> {
	const existing = await findCartItem(cartId, productId, tx)
	if (existing) {
		await setCartItemQty(tx, existing.id, Math.min(MAX_QTY, existing.qty + qty))
	} else {
		await tx.insert(cartItems).values({ cartId, productId, qty })
	}
}
