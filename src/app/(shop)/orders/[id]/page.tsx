import { Suspense } from 'react'
import { OrderSection, OrderSkeleton } from '@/components/shop/order-section'

type ReceiptPageProps = PageProps<'/orders/[id]'>

export default function OrderPage({ params }: ReceiptPageProps) {
	return (
		<main id='main-content' className='mx-auto max-w-2xl px-4 pb-16'>
			<Suspense fallback={<OrderSkeleton />}>
				<OrderSection params={params} />
			</Suspense>
		</main>
	)
}
