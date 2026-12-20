import 'server-only'

import { DELIVERY_FEE, FREE_DELIVERY_THRESHOLD } from '@/lib/constants'
import type { DeliverySettings } from '@/lib/delivery'
import { settingsRepository } from '@/queries/settings'

const DELIVERY_KEYS = ['delivery_fee', 'free_delivery_threshold'] as const

export async function getDeliverySettings(): Promise<DeliverySettings> {
	const rows = await settingsRepository.listByKeys(DELIVERY_KEYS)

	const byKey = new Map(rows.map((row) => [row.key, Number(row.value)]))
	const fee = byKey.get('delivery_fee')
	const threshold = byKey.get('free_delivery_threshold')

	return {
		deliveryFee: fee !== undefined && fee >= 0 ? fee : DELIVERY_FEE,
		freeDeliveryThreshold:
			threshold !== undefined && threshold >= 0 ? threshold : FREE_DELIVERY_THRESHOLD,
	}
}
