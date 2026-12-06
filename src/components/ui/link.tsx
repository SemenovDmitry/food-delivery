import { cn } from 'cn'
import NextLink from 'next/link'
import type * as React from 'react'

type LinkProps = React.ComponentProps<typeof NextLink>

export default function Link({ className, ...props }: LinkProps) {
	return (
		<NextLink
			className={cn(
				'cursor-pointer outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
				className,
			)}
			{...props}
		/>
	)
}
