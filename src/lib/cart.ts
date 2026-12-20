import 'server-only'

import { cookies } from 'next/headers'
import { db } from '@/db'
import type { Cart } from '@/db/schema'
import { calcDiscount, promoStateReason, toCalcLines } from '@/lib/promo'
import { getSession } from '@/lib/session'
import { cartRepository } from '@/queries/carts'
import { promotionRepository } from '@/queries/promotions'
import type { ActionResult } from '@/types/action-result'
import type { CartLine } from '@/types/cart'

export const CART_COOKIE = 'cart_id'
const CART_COOKIE_MAX_AGE = 60 * 60 * 24 * 30 // 30 дней

async function cartOwner(): Promise<{ userId?: string; cookieId?: string }> {
	const session = await getSession()
	if (session) return { userId: session.user.id }
	const cookieStore = await cookies()
	const existingId = cookieStore.get(CART_COOKIE)?.value
	return existingId ? { cookieId: existingId } : {}
}

/**
 * Корзина текущего контекста С созданием. Создание (строка + cookie) — только
 * в server actions (request scope); чтения страниц — findCurrentCart.
 */
export async function getOrCreateCart(): Promise<Cart> {
	const owner = await cartOwner()

	if (owner.userId) {
		const userCart = await cartRepository.findByUserId(owner.userId)
		if (userCart) return userCart
		return cartRepository.create(db, { userId: owner.userId })
	}

	if (owner.cookieId) {
		const found = await cartRepository.findById(owner.cookieId)
		if (found) return found
	}

	const created = await cartRepository.create(db)
	const cookieStore = await cookies()
	cookieStore.set(CART_COOKIE, created.id, {
		httpOnly: true,
		sameSite: 'lax',
		path: '/',
		maxAge: CART_COOKIE_MAX_AGE,
	})
	return created
}

export async function findCurrentCart(): Promise<Cart | null> {
	const owner = await cartOwner()

	if (owner.userId) return cartRepository.findByUserId(owner.userId)
	if (owner.cookieId) return cartRepository.findById(owner.cookieId)
	return null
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

	const promo = await promotionRepository.find(promoId)
	if (!promo) {
		// удалённая админом акция (FK set null на carts.promoId не сработал бы —
		// promoId остаётся строкой) — как неактивная: снять с корзины
		await cartRepository.setPromo(db, cartId, null)
		return { data: null, error: 'Промокод больше не действует' }
	}

	const stateReason = promoStateReason(promo, new Date())
	if (stateReason) {
		await cartRepository.setPromo(db, cartId, null)
		return { data: null, error: stateReason }
	}

	const discount = calcDiscount(toCalcLines(lines), promo)
	if (!discount.applicable) {
		await cartRepository.setPromo(db, cartId, null)
		return { data: null, error: discount.reason }
	}

	return { data: { promoId: promo.id, discount: discount.amount }, error: null }
}
