import { cn } from 'cn'
import Link from 'next/link'
import { StatusBadge } from '@/components/shop/status-badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatDate, formatPrice } from '@/lib/format'
import type { UserOrder } from '@/queries/orders'

export function OrderCard({ entry, current = false }: { entry: UserOrder; current?: boolean }) {
	const { order, items } = entry
	// формула квитанции: Σ позиций − скидка + доставка
	const total =
		items.reduce((sum, item) => sum + item.price * item.qty, 0) -
		order.discountAmount +
		order.deliveryFee
	const totalQty = items.reduce((sum, item) => sum + item.qty, 0)

	return (
		<Link
			href={`/orders/${order.id}`}
			className='group/card block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
		>
			<Card
				className={cn(
					'transition-[--tw-ring-color] group-hover/card:ring-primary/40',
					current && 'ring-primary/40',
				)}
			>
				<CardHeader>
					<CardTitle className='flex flex-wrap items-center gap-2'>
						Заказ № {order.id.slice(0, 8)}
						<StatusBadge status={order.status} />
					</CardTitle>
				</CardHeader>
				<CardContent className='text-sm text-muted-foreground'>
					<span>{formatDate(order.createdAt)}</span>
					<span aria-hidden> · </span>
					<span>{totalQty} шт.</span>
					<span aria-hidden> · </span>
					<span className='font-medium text-foreground tabular-nums'>{formatPrice(total)}</span>
				</CardContent>
			</Card>
		</Link>
	)
}
