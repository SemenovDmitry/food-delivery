import type { Metadata } from 'next'
import { Suspense } from 'react'
import { PaymentMethodsForm } from '@/components/admin/payment-methods-form'
import { requireAdminOnly } from '@/lib/session'
import { paymentMethodRepository } from '@/queries/payments'

export const metadata: Metadata = { title: 'Способы оплаты' }

export default function AdminPaymentsPage() {
	return (
		<Suspense fallback={null}>
			<PaymentsContent />
		</Suspense>
	)
}

async function PaymentsContent() {
	await requireAdminOnly()
	const providers = await paymentMethodRepository.listAll()

	return (
		<div className='space-y-4'>
			<h2 className='text-xl font-semibold'>Способы оплаты</h2>
			<p className='text-sm text-muted-foreground'>
				Онлайн-провайдеры, доступные покупателям при выборе «Онлайн-оплата». Выключение последнего
				убирает онлайн-оплату из чекаута; созданные заказы продолжают оплачиваться.
			</p>
			<PaymentMethodsForm providers={providers} />
		</div>
	)
}
