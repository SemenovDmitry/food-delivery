import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'cn'
import type * as React from 'react'

const textVariants = cva('', {
	variants: {
		variant: {
			default: 'text-foreground',
			muted: 'text-muted-foreground',
		},
		size: {
			xs: 'text-xs',
			sm: 'text-sm',
			base: 'text-base',
			lg: 'text-lg',
		},
	},
	defaultVariants: {
		variant: 'default',
		size: 'base',
	},
})

type TextProps = React.ComponentProps<'p'> &
	VariantProps<typeof textVariants> & { as?: 'p' | 'span' | 'div' }

export default function Text({ as: Tag = 'p', className, variant, size, ...props }: TextProps) {
	return <Tag className={cn(textVariants({ variant, size, className }))} {...props} />
}
