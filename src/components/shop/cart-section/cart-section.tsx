import { Skeleton } from '@/components/ui/skeleton'
import { loadCartViewData } from '@/lib/cart-view-data'

import { CartEmpty } from './components/cart-empty'
import { CartInteractive } from './components/cart-interactive'

export async function CartSection({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
	const params = await searchParams
	const promoQuery = typeof params.promo === 'string' ? params.promo : ''

	const data = await loadCartViewData()
	if (!data) {
		return <CartEmpty />
	}

	return (
		<CartInteractive
			lines={data.lines}
			activePromo={data.activePromo}
			availablePromos={data.availablePromos}
			delivery={data.delivery}
			promoQuery={promoQuery}
		/>
	)
}

export function CartSkeleton() {
	return (
		<div className='mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]' aria-hidden>
			<div className='space-y-3'>
				<Skeleton className='h-40 w-full rounded-lg' />
				<Skeleton className='h-24 w-full rounded-lg' />
				<Skeleton className='h-24 w-full rounded-lg' />
			</div>
			<Skeleton className='h-72 w-full rounded-lg' />
		</div>
	)
}
