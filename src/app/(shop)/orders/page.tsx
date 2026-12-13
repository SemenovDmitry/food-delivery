import type { Metadata } from 'next'
import { Suspense } from 'react'
import { OrdersSection, OrdersSkeleton } from '@/components/shop/orders-section'

export const metadata: Metadata = { title: 'Мои заказы' }

export default function OrdersPage() {
	return (
		<main id='main-content' className='mx-auto max-w-3xl px-4 pb-16'>
			<Suspense fallback={<OrdersSkeleton />}>
				<OrdersSection />
			</Suspense>
		</main>
	)
}
