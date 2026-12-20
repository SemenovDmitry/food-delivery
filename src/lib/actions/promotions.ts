'use server'

import { db } from '@/db'
import { invalidatePromos, parseOrError, uuidOrError } from '@/lib/actions/kit'
import { type PromotionFormValues, promotionServerSchema } from '@/lib/schemas/promotion'
import { requireAdmin } from '@/lib/session'
import type { ActionResult } from '@/lib/types'
import {
	deletePromotionRow,
	insertPromotion,
	promotionCodeTaken,
	setPromotionIsActive,
	updatePromotionRow,
} from '@/queries/promotions'

/**
 * CRUD акций (этап 5, Q9): удаление разрешено — FK orders.promoId/carts.promoId
 * set null (схема), promoName-снапшот НЕ делается (Q23, осознано).
 * Каждая мутация инвалидирует витринный кеш — invalidatePromos (§5.29).
 */

function parsedOrError(values: PromotionFormValues) {
	return parseOrError(promotionServerSchema, values, 'Проверьте поля формы')
}

export async function createPromotion(
	values: PromotionFormValues,
): Promise<ActionResult<{ id: string }>> {
	await requireAdmin()

	const { error, data } = parsedOrError(values)
	if (!data) return { data: null, error }
	if (await promotionCodeTaken(data.code)) return { data: null, error: 'Промокод уже занят' }

	const created = await insertPromotion(db, data)

	invalidatePromos()
	return { data: { id: created.id }, error: null }
}

export async function updatePromotion(
	id: string,
	values: PromotionFormValues,
): Promise<ActionResult<{ id: string }>> {
	await requireAdmin()

	const idError = uuidOrError(id, 'Акция не найдена')
	if (idError) return { data: null, error: idError }
	const { error, data } = parsedOrError(values)
	if (!data) return { data: null, error }
	if (await promotionCodeTaken(data.code, id)) return { data: null, error: 'Промокод уже занят' }

	await updatePromotionRow(db, id, data)

	invalidatePromos()
	return { data: { id }, error: null }
}

export async function setPromotionActive(
	id: string,
	isActive: boolean,
): Promise<ActionResult<{ isActive: boolean }>> {
	await requireAdmin()

	const idError = uuidOrError(id, 'Акция не найдена')
	if (idError) return { data: null, error: idError }
	await setPromotionIsActive(db, id, isActive)

	invalidatePromos()
	return { data: { isActive }, error: null }
}

export async function deletePromotion(id: string): Promise<ActionResult<{ deleted: true }>> {
	await requireAdmin()

	const idError = uuidOrError(id, 'Акция не найдена')
	if (idError) return { data: null, error: idError }
	await deletePromotionRow(db, id)

	invalidatePromos()
	return { data: { deleted: true }, error: null }
}
