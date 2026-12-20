'use server'

import { revalidatePath } from 'next/cache'
import { db } from '@/db'
import { requireAdminOnly } from '@/lib/session'
import type { ActionResult } from '@/lib/types'
import { findPaymentMethodByCode, togglePaymentMethodActive } from '@/queries/payments'

export async function setPaymentMethodActive(
	code: string,
	isActive: boolean,
): Promise<ActionResult<{ code: string; isActive: boolean }>> {
	await requireAdminOnly()

	const normalized = code.trim()
	if (!normalized) return { data: null, error: 'Способ не найден' }

	const target = await findPaymentMethodByCode(normalized)
	if (!target) return { data: null, error: 'Способ не найден' }

	const updated = await togglePaymentMethodActive(db, normalized, isActive)
	if (updated === 0) {
		// гонка: тумблер уже в целевом состоянии — идемпотентный успех
		return { data: { code: normalized, isActive }, error: null }
	}

	revalidatePath('/admin/payments')
	return { data: { code: normalized, isActive }, error: null }
}
