import { Suspense } from 'react'
import { CartBadge, CartBadgeSkeleton } from '@/components/shop/cart-badge'
import { Footer } from '@/components/shop/footer'
import { Header } from '@/components/shop/header'
import { SupportChat } from '@/components/shop/support-chat'

export default function ShopLayout({ children }: { children: React.ReactNode }) {
	return (
		<div className='flex min-h-svh flex-col'>
			<Header
				cartBadgeSlot={
					<Suspense fallback={<CartBadgeSkeleton />}>
						<CartBadge />
					</Suspense>
				}
			/>
			<div className='flex-1'>{children}</div>
			<Footer />
			<SupportChat />
		</div>
	)
}
