import type { SearchProduct } from '@/lib/actions/search'
import { formatPrice } from '@/lib/format'

export const SEARCH_LISTBOX_ID = 'header-search-listbox'
export const searchOptionId = (index: number) => `search-option-${index}`

type SearchDropdownProps = {
	/** меню уже загрузилось (иначе — «Загрузка…») */
	loaded: boolean
	/** совпадения, уже нарезанные до лимита */
	options: SearchProduct[]
	activeIndex: number
	onSelect: (id: string) => void
}

/** Попап подсказок: список-листбокс либо состояние «Загрузка…»/«Ничего не найдено». */
export default function SearchDropdown({
	loaded,
	options,
	activeIndex,
	onSelect,
}: SearchDropdownProps) {
	if (options.length === 0) {
		return (
			<div className='absolute inset-x-0 top-full z-50 mt-1 rounded-lg border bg-popover px-2.5 py-2 text-sm text-muted-foreground shadow-md'>
				{loaded ? 'Ничего не найдено' : 'Загрузка…'}
			</div>
		)
	}

	return (
		<div
			aria-label='Результаты поиска'
			className='absolute inset-x-0 top-full z-50 mt-1 max-h-72 overflow-y-auto rounded-lg border bg-popover py-1 text-popover-foreground shadow-md'
			id={SEARCH_LISTBOX_ID}
			role='listbox'
		>
			{options.map((p, i) => (
				<button
					aria-selected={i === activeIndex}
					className='flex w-full cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left text-sm hover:bg-muted aria-selected:bg-muted'
					id={searchOptionId(i)}
					key={p.id}
					onMouseDown={(e) => e.preventDefault()}
					onClick={() => onSelect(p.id)}
					role='option'
					tabIndex={-1}
					type='button'
				>
					<span aria-hidden>{p.emoji}</span>
					<span className='min-w-0 flex-1 truncate'>{p.name}</span>
					<span className='text-xs text-muted-foreground'>{formatPrice(p.price)}</span>
				</button>
			))}
		</div>
	)
}
