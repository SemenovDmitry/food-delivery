import type { Product } from '@/db/schema'
import type { DeliverySettings } from '@/lib/delivery'
import type { CalcPromo } from '@/lib/promo'

/** Строка корзины серверного слоя: полная строка товара + количество */
export type CartLine = { product: Product; qty: number }

export type CartLineData = {
	productId: string
	name: string
	emoji: string
	price: number
	qty: number
	categoryId: number
}

export type CartPromoData = CalcPromo & {
	id: string
	name: string
	code: string | null
	conditionLabel: string
	stateReason: string | null
}

export type DeliverySettingsData = DeliverySettings
