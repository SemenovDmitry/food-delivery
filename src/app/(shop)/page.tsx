import Link from 'next/link'
import { Suspense } from 'react'

import { ActiveOrdersSection } from '@/components/shop/active-orders-section'
import { MenuSection, MenuSkeleton } from '@/components/shop/menu-section'
import { PromoSection, PromoSkeleton } from '@/components/shop/promo-section'

export default async function HomePage() {
	return (
		<main id='main-content'>
			<Suspense fallback={null}>
				<ActiveOrdersSection />
			</Suspense>

			<section aria-labelledby='promos-heading' className='mx-auto max-w-6xl px-4 pt-6'>
				<div className='flex items-baseline justify-between'>
					<h2 id='promos-heading' className='text-2xl font-bold'>
						Акции недели
					</h2>
					<Link href='/promo' className='text-sm text-primary hover:underline'>
						все →
					</Link>
				</div>
				<Suspense fallback={<PromoSkeleton />}>
					<PromoSection />
				</Suspense>
			</section>

			<Suspense fallback={<MenuSkeleton />}>
				<MenuSection />
			</Suspense>
		</main>
	)
}
