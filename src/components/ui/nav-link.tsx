import { cn } from 'cn'
import type * as React from 'react'
import Link from './link'

type NavLinkProps = React.ComponentProps<typeof Link>

export default function NavLink({ className, ...props }: NavLinkProps) {
	return (
		<Link
			className={cn(
				'rounded-sm px-1.5 py-1 text-sm font-medium transition-colors duration-200 hover:text-status-progress',
				className,
			)}
			{...props}
		/>
	)
}
