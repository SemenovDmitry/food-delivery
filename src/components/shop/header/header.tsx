'use client'

import { ThemeToggle } from '@/components/theme-toggle'
import NavLink from '@/components/ui/nav-link'

import { CartLink } from './components/cart-link'
import { Logo } from './components/logo'
import { Nav } from './components/nav'
import { SearchInput } from './components/search'
import UserMenu from './components/user-menu'

type HeaderProps = {
	cartBadgeSlot: React.ReactNode
}

export function Header({ cartBadgeSlot }: HeaderProps) {
	return (
		<header className='sticky top-0 z-40 border-b bg-background/80 backdrop-blur'>
			<div className='mx-auto flex h-14 max-w-6xl items-center gap-4 px-4'>
				<NavLink href='/'>
					<Logo />
				</NavLink>
				<Nav />
				<SearchInput />

				<div className='ml-auto flex items-center gap-2'>
					<CartLink cartBadgeSlot={cartBadgeSlot} />
					<ThemeToggle />
					<UserMenu />
				</div>
			</div>
		</header>
	)
}
