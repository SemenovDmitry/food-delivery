import NavLink from '@/components/ui/nav-link'

export default function Nav() {
	return (
		<nav aria-label='Основная навигация' className='hidden items-center gap-1 sm:flex'>
			<NavLink href='/'>Меню</NavLink>
			<NavLink href='/promo'>Акции</NavLink>
		</nav>
	)
}
