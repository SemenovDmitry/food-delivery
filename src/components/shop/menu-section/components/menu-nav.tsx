'use client'

import { cn } from 'cn'
import { useMemo } from 'react'

import { useActiveSection } from '@/hooks/use-active-section'

type MenuNavProps = {
	categories: { slug: string; name: string }[]
}

export function MenuNav({ categories }: MenuNavProps) {
	const slugs = useMemo(() => categories.map((category) => category.slug), [categories])
	const active = useActiveSection(slugs)

	return (
		<nav aria-label='Категории меню' className='sticky top-14 z-30 bg-background/95 backdrop-blur'>
			<ul className='mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 py-2'>
				{categories.map((category) => {
					const isActive = active === category.slug
					return (
						<li key={category.slug}>
							<a
								href={`#${category.slug}`}
								aria-current={isActive ? 'true' : undefined}
								className={cn(
									'inline-block whitespace-nowrap rounded-full border px-4 py-1.5 text-sm transition-colors',
									'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
									isActive
										? 'border-primary bg-primary text-primary-foreground'
										: 'bg-background hover:bg-muted',
								)}
							>
								{category.name}
							</a>
						</li>
					)
				})}
			</ul>
		</nav>
	)
}
