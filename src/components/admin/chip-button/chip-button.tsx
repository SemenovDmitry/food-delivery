'use client'

import { cn } from 'cn'
import type { ReactNode } from 'react'

export function ChipButton({
	children,
	active,
	onClick,
}: {
	children: ReactNode
	active: boolean
	onClick: () => void
}) {
	return (
		<button
			type='button'
			onClick={onClick}
			aria-current={active ? 'true' : undefined}
			className={cn(
				'cursor-pointer rounded-full border px-3 py-1 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
				active
					? 'border-primary bg-primary text-primary-foreground'
					: 'text-muted-foreground hover:bg-muted hover:text-foreground',
			)}
		>
			{children}
		</button>
	)
}
