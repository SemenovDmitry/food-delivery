import { and, asc, eq } from 'drizzle-orm'
import { currentExecutor, db } from '@/db'
import type { Cart } from '@/db/schema'
import { cartItems, carts, products } from '@/db/schema'
import { MAX_QTY } from '@/lib/constants'
import type { CartLine } from '@/types/cart'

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

	async findItem(cartId: string, productId: string): Promise<typeof cartItems.$inferSelect | null> {
		const tx = currentExecutor()
		const [found] = await tx
			.select()
			.from(cartItems)
			.where(and(eq(cartItems.cartId, cartId), eq(cartItems.productId, productId)))
		return found ?? null
	},

	async create(values: { userId?: string } = {}): Promise<Cart> {
		const tx = currentExecutor()
		const [created] = await tx.insert(carts).values(values).returning()
		return created
	},

	async setPromo(cartId: string, promoId: string | null): Promise<void> {
		const tx = currentExecutor()
		await tx.update(carts).set({ promoId, updatedAt: new Date() }).where(eq(carts.id, cartId))
	},

	async adopt(cartId: string, userId: string): Promise<void> {
		const tx = currentExecutor()
		await tx.update(carts).set({ userId, updatedAt: new Date() }).where(eq(carts.id, cartId))
	},

	async setItemQty(itemId: string, qty: number): Promise<void> {
		const tx = currentExecutor()
		await tx.update(cartItems).set({ qty }).where(eq(cartItems.id, itemId))
	},

	async deleteItem(itemId: string): Promise<void> {
		const tx = currentExecutor()
		await tx.delete(cartItems).where(eq(cartItems.id, itemId))
	},

	async delete(cartId: string): Promise<void> {
		const tx = currentExecutor()
		await tx.delete(carts).where(eq(carts.id, cartId))
	},

	async clear(cartId: string): Promise<void> {
		const tx = currentExecutor()
		await tx.delete(cartItems).where(eq(cartItems.cartId, cartId))
		await tx.update(carts).set({ promoId: null }).where(eq(carts.id, cartId))
	},

	async bump(cartId: string, productId: string, qty: number): Promise<void> {
		const tx = currentExecutor()
		const existing = await this.findItem(cartId, productId)
		if (existing) {
			await this.setItemQty(existing.id, Math.min(MAX_QTY, existing.qty + qty))
		} else {
			await tx.insert(cartItems).values({ cartId, productId, qty })
		}
	},
}
