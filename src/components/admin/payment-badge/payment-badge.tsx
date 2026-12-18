import { Badge } from '@/components/ui/badge'
import { adminPaymentBadge } from '@/lib/order-view'

export function PaymentBadge({ paymentStatus }: { paymentStatus: string }) {
	const badge = adminPaymentBadge(paymentStatus)
	return (
		<Badge
			variant='outline'
			className={
				badge.tone === 'success'
					? 'border-status-success/30 bg-status-success/10 text-status-success'
					: undefined
			}
		>
			{badge.label}
		</Badge>
	)
}
