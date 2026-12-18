'use client'

import { cn } from 'cn'
import { useOptimistic, useTransition } from 'react'
import { toast } from 'sonner'
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from '@/components/ui/select'
import type { OrderStatus } from '@/db/schema'
import { updateOrderStatus } from '@/lib/actions/orders'
import { STATUS_LABELS } from '@/lib/format'
import { isOrderStatus } from '@/lib/order-timeline'
import { adminStatusOptions } from '@/lib/order-view'

export function OrderStatusCell({
	orderId,
	status,
	fulfillment,
	paymentMethod,
	paymentStatus,
}: {
	orderId: string
	status: OrderStatus
	fulfillment: string
	paymentMethod: string
	paymentStatus: string
}) {
	const [isPending, startTransition] = useTransition()
	const [current, applyStatus] = useOptimistic(status, (_cur, next: OrderStatus) => next)
	const { options, gated } = adminStatusOptions({
		status: current,
		fulfillment,
		paymentMethod,
		paymentStatus,
	})
	const disabled = isPending || options.length === 0

	function change(next: string) {
		startTransition(async () => {
			applyStatus(next as OrderStatus)
			const result = await updateOrderStatus(orderId, next)
			if (result.data === null) {
				toast.error(result.error)
			}
		})
	}

	return (
		<span className='inline-flex items-center gap-2'>
			<Select value={current} onValueChange={change} disabled={disabled}>
				<SelectTrigger
					size='sm'
					aria-label={
						gated
							? `Заказ № ${orderId.slice(0, 8)} ожидает оплаты`
							: `Сменить статус заказа № ${orderId.slice(0, 8)}`
					}
					title={gated ? 'Кухня не стартует до оплаты' : undefined}
					className={cn('w-44', isPending && 'opacity-60')}
				>
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					{isOrderStatus(current) && (
						<SelectItem value={current}>{STATUS_LABELS[current]}</SelectItem>
					)}
					{options.map((option) => (
						<SelectItem key={option} value={option}>
							{STATUS_LABELS[option]}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
			{gated && <span className='text-xs text-muted-foreground'>Ожидает оплаты</span>}
			<span aria-live='polite' className='sr-only'>
				Статус: {isOrderStatus(current) ? STATUS_LABELS[current] : current}
			</span>
		</span>
	)
}
