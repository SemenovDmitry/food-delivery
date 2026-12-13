import { Suspense } from 'react'
import { CartSection, CartSkeleton } from '@/components/shop/cart-section'

type CartPageProps = PageProps<'/cart'>

export default function CartPage({ searchParams }: CartPageProps) {
	return (
		<main id='main-content' className='mx-auto max-w-6xl px-4 pb-16'>
			<h1 className='pt-6 text-2xl font-bold'>Корзина</h1>
			<Suspense fallback={<CartSkeleton />}>
				<CartSection searchParams={searchParams} />
			</Suspense>
		</main>
	)
}
