'use client'

import { ChipButton } from '@/components/admin/chip-button'

export function Paginator({
	page,
	totalPages,
	total,
	onPageChange,
}: {
	page: number
	totalPages: number
	total: number
	onPageChange: (page: number) => void
}) {
	const prev = page > 1
	const next = page < totalPages
	// окно номеров: до 7 страниц вокруг текущей
	const windowStart = Math.max(1, Math.min(page - 3, totalPages - 6))
	const windowPages = Array.from({ length: Math.min(7, totalPages) }, (_, i) => windowStart + i)

	return (
		<nav aria-label='Страницы списка' className='flex flex-wrap items-center gap-2 text-sm'>
			<PaginatorButton disabled={!prev} onClick={() => onPageChange(page - 1)} label='← Назад' />
			{windowPages.map((p) => (
				<ChipButton key={p} active={p === page} onClick={() => onPageChange(p)}>
					{String(p)}
				</ChipButton>
			))}
			<PaginatorButton disabled={!next} onClick={() => onPageChange(page + 1)} label='Вперёд →' />
			<span className='ml-auto text-muted-foreground'>
				Всего {total} · страница {page} из {totalPages}
			</span>
		</nav>
	)
}

function PaginatorButton({
	label,
	onClick,
	disabled,
}: {
	label: string
	onClick: () => void
	disabled: boolean
}) {
	return (
		<button
			type='button'
			onClick={onClick}
			disabled={disabled}
			className='rounded-md px-2 py-1 hover:bg-muted disabled:pointer-events-none disabled:text-muted-foreground/50'
		>
			{label}
		</button>
	)
}
