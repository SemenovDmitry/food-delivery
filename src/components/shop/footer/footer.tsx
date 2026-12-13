import { cacheLife } from 'next/cache'
import { Suspense } from 'react'
import NavLink from '@/components/ui/nav-link'
import Text from '@/components/ui/text'

async function FooterYear() {
	'use cache'
	cacheLife('days')
	return new Date().getFullYear()
}

export function Footer() {
	return (
		<footer className='border-t py-6'>
			<div className='mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 sm:flex-row'>
				<Text variant='muted' size='sm'>
					©{' '}
					<Suspense fallback='2027'>
						<FooterYear />
					</Suspense>{' '}
					Food Delivery — учебный проект
				</Text>
				<nav aria-label='Навигация в подвале' className='flex gap-4'>
					<NavLink href='/'>Меню</NavLink>
					<NavLink href='/promo'>Акции</NavLink>
				</nav>
			</div>
		</footer>
	)
}
