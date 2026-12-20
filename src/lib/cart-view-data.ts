import 'server-only'

import type { Promotion } from '@/db/schema'
import { findCurrentCart } from '@/lib/cart'
import type { CartLine, CartLineData, CartPromoData, DeliverySettingsData } from '@/lib/cart-types'
import { formatPrice } from '@/lib/format'
import { promoStateReason } from '@/lib/promo'
import { getDeliverySettings } from '@/lib/settings'
import { cartRepository } from '@/queries/carts'
import { categoryRepository } from '@/queries/categories'
import { promotionRepository } from '@/queries/promotions'

export type CartViewData = {
	lines: CartLineData[]
	activePromo: CartPromoData | null
	availablePromos: CartPromoData[]
	delivery: DeliverySettingsData
}

function toLineData(line: CartLine): CartLineData {
	return {
		productId: line.product.id,
		name: line.product.name,
		emoji: line.product.emoji,
		price: line.product.price,
		qty: line.qty,
		categoryId: line.product.categoryId,
	}
}

function toPromoData(
	promo: Promotion,
	categoryNames: Map<number, string>,
	stateReason: string | null = null,
): CartPromoData {
	const parts: string[] = []
	if (promo.categoryId !== null) {
		const name = categoryNames.get(promo.categoryId)
		if (name) parts.push(`только: ${name}`)
	}
	if (promo.minTotal > 0) {
		parts.push(`при заказе от ${formatPrice(promo.minTotal)}`)
	}

	return {
		id: promo.id,
		name: promo.name,
		code: promo.code,
		discountType: promo.discountType,
		discountValue: promo.discountValue,
		categoryId: promo.categoryId,
		minTotal: promo.minTotal,
		conditionLabel: parts.length > 0 ? parts.join(', ') : 'на весь заказ',
		stateReason,
	}
}

export async function loadCartViewData(): Promise<CartViewData | null> {
	const cart = await findCurrentCart()
	const lines = cart ? await cartRepository.listLines(cart.id) : []
	if (!cart || lines.length === 0) return null

	const promoRow = cart.promoId ? await promotionRepository.find(cart.promoId) : null
	const available = (await promotionRepository.listActive()).filter((promo) => promo.code !== null)
	const categoryRows = await categoryRepository.listOptions()
	const categoryNames = new Map(categoryRows.map((row) => [row.id, row.name]))

	return {
		lines: lines.map(toLineData),
		activePromo: promoRow
			? toPromoData(promoRow, categoryNames, promoStateReason(promoRow, new Date()))
			: null,
		availablePromos: available.map((promo) => toPromoData(promo, categoryNames)),
		delivery: await getDeliverySettings(),
	}
}
