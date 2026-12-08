import { ShoppingBag } from 'lucide-react'
import Link from 'next/link'

import { Button } from '@/components/ui/button'

type CartLinkProps = {
	cartBadgeSlot: React.ReactNode
}

export function CartLink({ cartBadgeSlot }: CartLinkProps) {
	return (
		<Button variant='ghost' size='sm' asChild className='relative'>
			<Link href='/cart'>
				<ShoppingBag aria-hidden className='size-4' />
				{cartBadgeSlot}
			</Link>
		</Button>
	)
}
