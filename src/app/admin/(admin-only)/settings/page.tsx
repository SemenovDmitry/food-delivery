import type { Metadata } from 'next'
import { Suspense } from 'react'
import { DeliverySettingsForm } from '@/components/admin/delivery-settings-form'
import { requireAdminOnly } from '@/lib/session'
import { getDeliverySettings } from '@/lib/settings'

export const metadata: Metadata = { title: 'Настройки доставки' }

export default function AdminSettingsPage() {
	// своя Suspense-граница в сегменте страницы: Suspense из layout не считается
	// при валидации instant-навигации Next (§5.33)
	return (
		<Suspense fallback={null}>
			<SettingsContent />
		</Suspense>
	)
}

async function SettingsContent() {
	await requireAdminOnly() // влияет на ценообразование — admin only (Q13)
	const delivery = await getDeliverySettings()

	return (
		<div className='space-y-4'>
			<h2 className='text-xl font-semibold'>Настройки доставки</h2>
			<DeliverySettingsForm
				initialFeeRubles={delivery.deliveryFee / 100}
				initialThresholdRubles={delivery.freeDeliveryThreshold / 100}
			/>
		</div>
	)
}
