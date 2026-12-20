'use server'

import { revalidatePath } from 'next/cache'
import { withTransaction } from '@/db'
import { parseOrError } from '@/lib/actions/kit'
import {
	type DeliverySettingsFormValues,
	deliverySettingsServerSchema,
} from '@/lib/schemas/settings'
import { requireAdminOnly } from '@/lib/session'
import { settingsRepository } from '@/queries/settings'
import type { ActionResult } from '@/types/action-result'

export async function saveDeliverySettings(
	values: DeliverySettingsFormValues,
): Promise<ActionResult<{ saved: true }>> {
	await requireAdminOnly()

	const parsed = parseOrError(deliverySettingsServerSchema, values, 'Проверьте поля формы')
	if (parsed.data === null) return parsed

	await withTransaction(async (tx) => {
		const upserts = [
			{ key: 'delivery_fee', value: String(parsed.data.deliveryFeeRubles) },
			{ key: 'free_delivery_threshold', value: String(parsed.data.freeDeliveryThresholdRubles) },
		]
		for (const entry of upserts) {
			await settingsRepository.upsert(entry, tx)
		}
	})

	revalidatePath('/')
	revalidatePath('/cart')
	revalidatePath('/checkout')
	revalidatePath('/admin/settings')
	return { data: { saved: true }, error: null }
}
