'use client'

import { ChipButton } from '@/components/admin/chip-button'
import { ORDER_STATUSES } from '@/db/schema'
import { STATUS_LABELS } from '@/lib/format'

const GROUP_FILTERS = [
	{ value: 'all', label: 'Все' },
	{ value: 'active', label: 'Активные' },
	{ value: 'terminal', label: 'Завершённые' },
] as const

export function OrderStatusFilter({
	status,
	onStatusChange,
}: {
	status: string
	onStatusChange: (status: string) => void
}) {
	return (
		<div className='flex flex-wrap items-center gap-x-2 gap-y-2'>
			{GROUP_FILTERS.map((filter) => (
				<ChipButton
					key={filter.value}
					active={status === filter.value}
					onClick={() => onStatusChange(filter.value)}
				>
					{filter.label}
				</ChipButton>
			))}
			{ORDER_STATUSES.map((orderStatus) => (
				<ChipButton
					key={orderStatus}
					active={status === orderStatus}
					onClick={() => onStatusChange(orderStatus)}
				>
					{STATUS_LABELS[orderStatus]}
				</ChipButton>
			))}
		</div>
	)
}
