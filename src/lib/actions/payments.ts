'use server'

import { revalidatePath } from 'next/cache'
import { db } from '@/db'
import { requireAdminOnly } from '@/lib/session'
import { paymentMethodRepository } from '@/queries/payments'
import type { ActionResult } from '@/types/action-result'

export async function setPaymentMethodActive(
	code: string,
	isActive: boolean,
): Promise<ActionResult<{ code: string; isActive: boolean }>> {
	await requireAdminOnly()

	const normalized = code.trim()
	if (!normalized) return { data: null, error: 'Способ не найден' }

	const target = await paymentMethodRepository.findByCode(normalized)
	if (!target) return { data: null, error: 'Способ не найден' }

	const updated = await paymentMethodRepository.setActive(db, normalized, isActive)
	if (updated === 0) {
		// гонка: тумблер уже в целевом состоянии — идемпотентный успех
		return { data: { code: normalized, isActive }, error: null }
	}

	revalidatePath('/admin/payments')
	return { data: { code: normalized, isActive }, error: null }
}
