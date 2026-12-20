import { findCurrentCart } from '@/lib/cart'
import { plural } from '@/lib/format'
import { cartRepository } from '@/queries/carts'

export async function CartBadge() {
	const cart = await findCurrentCart()

	if (!cart) {
		return <span className='sr-only'>Корзина пуста</span>
	}

	const lines = await cartRepository.listLines(cart.id)
	const totalQty = lines.reduce((sum, line) => sum + line.qty, 0)

	if (totalQty === 0) {
		return <span className='sr-only'>Корзина пуста</span>
	}

	return (
		<>
			<span
				aria-hidden
				className='absolute -right-1.5 -top-1.5 grid size-4.5 min-w-4.5 place-items-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground'
			>
				{totalQty > 99 ? '99+' : totalQty}
			</span>
			<span className='sr-only'>
				В корзине {totalQty} {plural(totalQty, 'товар', 'товара', 'товаров')}
			</span>
		</>
	)
}

export function CartBadgeSkeleton() {
	return (
		<>
			<span className='sr-only'>Корзина</span>

			<div
				aria-hidden
				className='absolute -right-1.5 -top-1.5 size-4.5 animate-pulse rounded-full bg-muted'
			/>
		</>
	)
}
