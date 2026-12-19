'use client'

import { cn } from 'cn'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const LINKS: { href: string; label: string; roles: ('admin' | 'manager')[] }[] = [
	{ href: '/admin/orders', label: 'Заказы', roles: ['admin', 'manager'] },
	{ href: '/admin/chats', label: 'Чаты', roles: ['admin', 'manager'] },
	{ href: '/admin/products', label: 'Товары', roles: ['admin', 'manager'] },
	{ href: '/admin/categories', label: 'Категории', roles: ['admin', 'manager'] },
	{ href: '/admin/promotions', label: 'Акции', roles: ['admin', 'manager'] },
	{ href: '/admin/users', label: 'Пользователи', roles: ['admin', 'manager'] },
	{ href: '/admin/payments', label: 'Оплата', roles: ['admin'] },
	{ href: '/admin/settings', label: 'Настройки', roles: ['admin'] },
]

export function AdminNav({ role }: { role: 'admin' | 'manager' }) {
	const pathname = usePathname()
	const links = LINKS.filter((link) => link.roles.includes(role))

	return (
		<nav aria-label='Разделы админки' className='flex flex-wrap gap-1'>
			{links.map((link) => {
				const active = pathname === link.href || pathname.startsWith(`${link.href}/`)
				return (
					<Link
						key={link.href}
						href={link.href}
						aria-current={active ? 'page' : undefined}
						className={cn(
							'rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
							active
								? 'bg-primary text-primary-foreground'
								: 'text-muted-foreground hover:bg-muted hover:text-foreground',
						)}
					>
						{link.label}
					</Link>
				)
			})}
		</nav>
	)
}
