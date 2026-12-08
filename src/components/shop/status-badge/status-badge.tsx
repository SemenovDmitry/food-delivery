import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import type { OrderStatus } from '@/db/schema'
import { STATUS_LABELS } from '@/lib/format'
import { isOrderStatus } from '@/lib/order-timeline'

const STATUS_CLASSES: Record<OrderStatus, string> = {
	created: 'border-status-info/30 bg-status-info/10 text-status-info',
	preparing: 'border-status-progress/30 bg-status-progress/10 text-status-progress',
	ready: 'border-status-success/30 bg-status-success/10 text-status-success',
	in_delivery: 'border-status-info/30 bg-status-info/10 text-status-info',
	delivered: 'border-status-success/30 bg-status-success/10 text-status-success',
	picked_up: 'border-status-success/30 bg-status-success/10 text-status-success',
	cancelled_by_customer: '',
	cancelled_by_vendor: '',
	cancelled_by_timeout: '',
}

export function StatusBadge({ status, className }: { status: string; className?: string }) {
	if (!isOrderStatus(status)) {
		return (
			<Badge variant='outline' className={className}>
				{status}
			</Badge>
		)
	}

	const cancelled = status.startsWith('cancelled_')

	return (
		<Badge
			variant={cancelled ? 'destructive' : 'outline'}
			className={cn(!cancelled && STATUS_CLASSES[status], className)}
		>
			{STATUS_LABELS[status]}
		</Badge>
	)
}
