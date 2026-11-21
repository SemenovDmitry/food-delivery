'use server'

import { and, eq } from 'drizzle-orm'
import { db } from '@/db'
import { cartItems, carts, products, promotions } from '@/db/schema'
import { invalidateShop } from '@/lib/actions/kit'
import { bumpCartItem, findCartItem, getCartLines, getOrCreateCart } from '@/lib/cart'
import { MAX_QTY } from '@/lib/constants'
import { isUuid } from '@/lib/id'
import { calcDiscount, isPromoInWindow, toCalcLines } from '@/lib/promo'
import { enforceNotBlocked } from '@/lib/session'
import type { ActionResult } from '@/lib/types'

/**
 * Мутации корзины (§5.10) + операции Промокода (этап 17 — переезжают из
 * actions/orders.ts: `carts.promoId` — свойство корзины, не заказа). Наращивание
 * строк — bumpCartItem (кап MAX_QTY в одной точке). Инвалидация —
 * kit.invalidateShop.
 */

export async function addToCart(
	productId: string,
	qty = 1,
): Promise<ActionResult<{ productId: string; qty: number }>> {
	await enforceNotBlocked() // бан/архив режут мутации (этап 5, Q14); гость проходит
	if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) {
		return { data: null, error: 'Недопустимое количество' }
	}
	if (!isUuid(productId)) return { data: null, error: 'Товар не найден' }

	const [product] = await db
		.select({ id: products.id })
		.from(products)
		.where(and(eq(products.id, productId), eq(products.isActive, true)))
	// isActive: деактивированный (скрытый из каталога, Q16) не добавляется заново;
	// уже лежащий в корзине — остаётся и заказывается (деактивация корзину не трогает)
	if (!product) return { data: null, error: 'Товар не найден' }

	const cart = await getOrCreateCart()
	await db.transaction((tx) => bumpCartItem(tx, cart.id, productId, qty))

	invalidateShop()
	return { data: { productId, qty }, error: null }
}

export async function setQty(
	productId: string,
	qty: number,
): Promise<ActionResult<{ productId: string; qty: number }>> {
	await enforceNotBlocked()
	if (!Number.isInteger(qty) || qty < 0 || qty > MAX_QTY) {
		return { data: null, error: 'Недопустимое количество' }
	}
	if (!isUuid(productId)) return { data: null, error: 'Товара нет в корзине' }

	const cart = await getOrCreateCart()
	const existing = await findCartItem(cart.id, productId)
	if (!existing) return { data: null, error: 'Товара нет в корзине' }

	if (qty === 0) {
		await db.delete(cartItems).where(eq(cartItems.id, existing.id))
	} else {
		await db.update(cartItems).set({ qty }).where(eq(cartItems.id, existing.id))
	}

	invalidateShop()
	return { data: { productId, qty }, error: null }
}

export async function removeFromCart(
	productId: string,
): Promise<ActionResult<{ productId: string }>> {
	await enforceNotBlocked()
	if (!isUuid(productId)) return { data: null, error: 'Товара нет в корзине' }

	const cart = await getOrCreateCart()
	const existing = await findCartItem(cart.id, productId)
	if (!existing) return { data: null, error: 'Товара нет в корзине' }

	await db.delete(cartItems).where(eq(cartItems.id, existing.id))
	invalidateShop()
	return { data: { productId }, error: null }
}

/**
 * applyPromoCode (гриллинг этапа 1): валидация на сервере — активность, окно,
 * условия состава; promo_id на корзину. Текст «Промокод не найден» для
 * неактивной акции — анти-энумерация (не раскрываем, что код существует,
 * но отключён) — ОСОЗНАННОЕ отличие от promoStateReason (тексты вью активного
 * промо), поэтому проверка состояния здесь руками, не через кит/resolveCartPromo.
 * Применение другой акции заменяет активную (Q14).
 */
export async function applyPromoCode(code: string): Promise<ActionResult<{ name: string }>> {
	await enforceNotBlocked()
	const normalized = code?.trim().toUpperCase() ?? ''
	if (!normalized) return { data: null, error: 'Введите промокод' }

	const [promo] = await db.select().from(promotions).where(eq(promotions.code, normalized))
	if (!promo?.isActive) {
		return { data: null, error: 'Промокод не найден' }
	}

	if (!isPromoInWindow(promo, new Date())) {
		return { data: null, error: 'Срок действия промокода истёк' }
	}

	const cart = await getOrCreateCart()
	const lines = await getCartLines(cart.id)
	const discount = calcDiscount(toCalcLines(lines), promo)
	if (!discount.applicable) {
		return { data: null, error: discount.reason }
	}

	await db
		.update(carts)
		.set({ promoId: promo.id, updatedAt: new Date() })
		.where(eq(carts.id, cart.id))

	invalidateShop()
	return { data: { name: promo.name }, error: null }
}

/** removePromoCode: ✕ у активной акции на /cart (гриллинг этапа 1, Q7) */
export async function removePromoCode(): Promise<ActionResult<{ removed: true }>> {
	const cart = await getOrCreateCart()
	await db.update(carts).set({ promoId: null, updatedAt: new Date() }).where(eq(carts.id, cart.id))
	invalidateShop()
	return { data: { removed: true }, error: null }
}
