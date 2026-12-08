'use client'

import { Loader2, ShoppingBag } from 'lucide-react'
import { useOptimistic, useTransition } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { addToCart } from '@/lib/actions/cart'

type AddToCartButtonProps = {
	productId: string
	qty?: number
	size?: 'sm' | 'default' | 'lg'
	fullWidth?: boolean
	onAdded?: () => void
}

export function AddToCartButton({
	productId,
	qty = 1,
	size = 'sm',
	fullWidth = false,
	onAdded,
}: AddToCartButtonProps) {
	const [isPending, startTransition] = useTransition()
	const [optimisticPending, setOptimisticPending] = useOptimistic(
		false,
		(_current, next: boolean) => next,
	)

	const busy = isPending || optimisticPending

	const onClick = () => {
		startTransition(async () => {
			setOptimisticPending(true)
			const { error } = await addToCart({ productId, qty })

			if (error !== null) {
				toast.error(error)
				return
			}

			toast.success('Добавлено в корзину')
			onAdded?.()
		})
	}

	return (
		<Button
			size={size}
			disabled={busy}
			className={fullWidth ? 'w-full' : undefined}
			onClick={onClick}
		>
			{busy ? (
				<Loader2 aria-hidden className='size-4 animate-spin' />
			) : (
				<ShoppingBag aria-hidden className='size-4' />
			)}
			В корзину
		</Button>
	)
}
