'use server'

import { db } from '@/db'
import { invalidatePromos, parseOrError, uuidOrError } from '@/lib/actions/kit'
import { type PromotionFormValues, promotionServerSchema } from '@/lib/schemas/promotion'
import { requireAdmin } from '@/lib/session'
import { promotionRepository } from '@/queries/promotions'
import type { ActionResult } from '@/types/action-result'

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
	if (await promotionRepository.codeTaken(data.code))
		return { data: null, error: 'Промокод уже занят' }

	const created = await promotionRepository.create(db, data)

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
	if (await promotionRepository.codeTaken(data.code, id))
		return { data: null, error: 'Промокод уже занят' }

	await promotionRepository.update(db, id, data)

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
	await promotionRepository.setActive(db, id, isActive)

	invalidatePromos()
	return { data: { isActive }, error: null }
}

export async function deletePromotion(id: string): Promise<ActionResult<{ deleted: true }>> {
	await requireAdmin()

	const idError = uuidOrError(id, 'Акция не найдена')
	if (idError) return { data: null, error: idError }
	await promotionRepository.delete(db, id)

	invalidatePromos()
	return { data: { deleted: true }, error: null }
}
