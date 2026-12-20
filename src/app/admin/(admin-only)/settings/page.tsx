import type { Metadata } from 'next'
import { Suspense } from 'react'
import { DeliverySettingsForm } from '@/components/admin/delivery-settings-form'
import { kopecksToRubles } from '@/lib/format'
import { requireAdminOnly } from '@/lib/session'
import { getDeliverySettings } from '@/lib/settings'

export const metadata: Metadata = { title: 'Настройки доставки' }

export default function AdminSettingsPage() {
	return (
		<Suspense fallback={null}>
			<SettingsContent />
		</Suspense>
	)
}

async function SettingsContent() {
	await requireAdminOnly()
	const delivery = await getDeliverySettings()

	return (
		<div className='space-y-4'>
			<h2 className='text-xl font-semibold'>Настройки доставки</h2>
			<DeliverySettingsForm
				initialFeeRubles={kopecksToRubles(delivery.deliveryFee)}
				initialThresholdRubles={kopecksToRubles(delivery.freeDeliveryThreshold)}
			/>
		</div>
	)
}
