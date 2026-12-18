import { cn } from 'cn'
import Link from 'next/link'
import type { ReactNode } from 'react'

export function ChipLink({
	href,
	active,
	children,
}: {
	href: string
	active: boolean
	children: ReactNode
}) {
	return (
		<Link
			href={href}
			aria-current={active ? 'page' : undefined}
			className={cn(
				'cursor-pointer rounded-full border px-3 py-1 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
				active
					? 'border-primary bg-primary text-primary-foreground'
					: 'text-muted-foreground hover:bg-muted hover:text-foreground',
			)}
		>
			{children}
		</Link>
	)
}
