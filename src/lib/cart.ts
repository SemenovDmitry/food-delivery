import 'server-only'

import { and, asc, eq } from 'drizzle-orm'
import { cookies } from 'next/headers'
import { db } from '@/db'
import type { Cart, Product } from '@/db/schema'
import { cartItems, carts, products } from '@/db/schema'
import { MAX_QTY } from '@/lib/constants'
import { calcDiscount, promoStateReason, toCalcLines } from '@/lib/promo'
import { getSession } from '@/lib/session'
import type { ActionResult } from '@/lib/types'
import { getPromotionById } from '@/queries/promotions'

export const CART_COOKIE = 'cart_id'
const CART_COOKIE_MAX_AGE = 60 * 60 * 24 * 30 // 30 дней

export type CartLine = { product: Product; qty: number }

/** Транзакция caller'а (drizzle postgres-js) — тот же трюк, что в lib/payments/timeout.ts */
export type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

/**
 * Серверная корзина (§5.10, этап 17 — один модуль для корзины): identity
 * (сессия → userId, гость → httpOnly-cookie `cart_id`), строки с актуальными
 * товарами из БД, наращивание с капом, ревалидация промокода. Вызывается
 * из server actions (request scope) и чтений страниц.
 */

/**
 * Identity корзины — ОДНА точка (было: ветка сессия-vs-cookie ×2 в
 * getOrCreateCart и getCartForRead): сессия → userId, гость → cookie-uuid,
 * пусто = корзины нет.
 */
async function cartOwner(): Promise<{ userId?: string; cookieId?: string }> {
	const session = await getSession()
	if (session) return { userId: session.user.id }
	const cookieStore = await cookies()
	const existingId = cookieStore.get(CART_COOKIE)?.value
	return existingId ? { cookieId: existingId } : {}
}

/**
 * Корзина текущего контекста С созданием. Создание (строка + cookie) — только
 * в server actions (request scope); чтения страниц — getCartForRead.
 */
export async function getOrCreateCart(): Promise<Cart> {
	const owner = await cartOwner()

	if (owner.userId) {
		const [userCart] = await db.select().from(carts).where(eq(carts.userId, owner.userId))
		if (userCart) return userCart
		const [created] = await db.insert(carts).values({ userId: owner.userId }).returning()
		return created
	}

	if (owner.cookieId) {
		const [found] = await db.select().from(carts).where(eq(carts.id, owner.cookieId))
		if (found) return found
	}

	const [created] = await db.insert(carts).values({}).returning()
	const cookieStore = await cookies()
	cookieStore.set(CART_COOKIE, created.id, {
		httpOnly: true,
		sameSite: 'lax',
		path: '/',
		maxAge: CART_COOKIE_MAX_AGE,
	})
	return created
}

/**
 * Корзина текущего контекста БЕЗ создания (чтения страниц /cart, /checkout,
 * бейджа): сессия → корзина по userId, cookie → корзина, иначе null.
 */
export async function getCartForRead(): Promise<Cart | null> {
	const owner = await cartOwner()

	if (owner.userId) {
		const [userCart] = await db.select().from(carts).where(eq(carts.userId, owner.userId))
		return userCart ?? null
	}
	if (owner.cookieId) {
		const [found] = await db.select().from(carts).where(eq(carts.id, owner.cookieId))
		return found ?? null
	}
	return null
}

/** Строки корзины с актуальными данными товаров из БД (клиентским спискам не доверять) */
export async function getCartLines(cartId: string): Promise<CartLine[]> {
	const rows = await db
		.select({ product: products, qty: cartItems.qty })
		.from(cartItems)
		.innerJoin(products, eq(cartItems.productId, products.id))
		.where(eq(cartItems.cartId, cartId))
		.orderBy(asc(cartItems.id))
	return rows
}

/** Строка корзины по товару (проверка перед update/delete в actions) */
export async function findCartItem(cartId: string, productId: string) {
	const [found] = await db
		.select()
		.from(cartItems)
		.where(and(eq(cartItems.cartId, cartId), eq(cartItems.productId, productId)))
	return found ?? null
}

/**
 * Вставка позиции или наращивание с капом MAX_QTY — единый шейп трёх callers
 * (addToCart, repeatOrder, mergeGuestCartOnAuth; было ×3 руками). Внутри tx
 * caller'а: у addToCart одна мутация — всё равно в транзакции (дисциплина §5.10).
 */
export async function bumpCartItem(
	tx: DbTx,
	cartId: string,
	productId: string,
	qty: number,
): Promise<void> {
	const [existing] = await tx
		.select()
		.from(cartItems)
		.where(and(eq(cartItems.cartId, cartId), eq(cartItems.productId, productId)))
	if (existing) {
		await tx
			.update(cartItems)
			.set({ qty: Math.min(MAX_QTY, existing.qty + qty) })
			.where(eq(cartItems.id, existing.id))
	} else {
		await tx.insert(cartItems).values({ cartId, productId, qty })
	}
}

/**
 * Ревалидация активного промокода корзины при оформлении (этап 17; было:
 * inline в createOrder — состояние пересобрано руками с чужой строкой).
 * Состояние (isActive + окно) — promoStateReason с дословными текстами вью
 * (ревью этапа 1, C1: клиент уже видит их на /cart — createOrder теперь
 * отвечает теми же), состав — calcDiscount. Протухшее снимается с корзины
 * здесь — staged-деградация Q12 в одной точке; кеш-вызов остаётся у action'а
 * (kit.invalidateShop). Согласие с вью по построению: один источник правил.
 */
export async function resolveCartPromo(
	cartId: string,
	promoId: string | null,
	lines: CartLine[],
): Promise<ActionResult<{ promoId: string | null; discount: number }>> {
	if (!promoId) return { data: { promoId: null, discount: 0 }, error: null }

	const promo = await getPromotionById(promoId)
	if (!promo) {
		// удалённая админом акция (FK set null на carts.promoId не сработал бы —
		// promoId остаётся строкой) — как неактивная: снять с корзины
		await detachCartPromo(cartId)
		return { data: null, error: 'Промокод больше не действует' }
	}

	const stateReason = promoStateReason(promo, new Date())
	if (stateReason) {
		await detachCartPromo(cartId)
		return { data: null, error: stateReason }
	}

	const discount = calcDiscount(toCalcLines(lines), promo)
	if (!discount.applicable) {
		await detachCartPromo(cartId)
		return { data: null, error: discount.reason }
	}

	return { data: { promoId: promo.id, discount: discount.amount }, error: null }
}

/** Снятие промокода с корзины: только DB-запись, кеш — у action'а (kit) */
async function detachCartPromo(cartId: string): Promise<void> {
	await db.update(carts).set({ promoId: null, updatedAt: new Date() }).where(eq(carts.id, cartId))
}
