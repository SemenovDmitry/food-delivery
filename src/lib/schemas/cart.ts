import { z } from 'zod'

import { MAX_QTY } from '@/lib/constants'

export const CART_INPUT_ERRORS = {
	productNotFound: 'Товар не найден',
	qtyInvalid: 'Недопустимое количество',
} as const

export const addToCartInputSchema = z.object({
	productId: z.uuid(CART_INPUT_ERRORS.productNotFound),
	qty: z
		.int(CART_INPUT_ERRORS.qtyInvalid)
		.min(1, CART_INPUT_ERRORS.qtyInvalid)
		.max(MAX_QTY, CART_INPUT_ERRORS.qtyInvalid)
		.default(1),
})

export type AddToCartInput = z.input<typeof addToCartInputSchema>
