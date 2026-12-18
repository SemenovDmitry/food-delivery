'use client'

import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from '@/components/ui/select'
import { PER_PAGE_OPTIONS } from '@/lib/schemas/admin-list'

export function PerPageSelect({
	perPage,
	onChange,
}: {
	perPage: number
	onChange: (perPage: number) => void
}) {
	return (
		<div className='ml-auto flex items-center gap-2 text-sm text-muted-foreground'>
			<span>На странице</span>
			<Select value={String(perPage)} onValueChange={(next) => onChange(Number(next))}>
				<SelectTrigger size='sm' aria-label='Количество строк на странице' className='w-20'>
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					{PER_PAGE_OPTIONS.map((option) => (
						<SelectItem key={option} value={String(option)}>
							{option}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		</div>
	)
}
