'use client'

import { Search, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useOutsideClick } from '@/hooks/use-outside-click'
import { useProductSearch } from './hooks/use-product-search'
import SearchDropdown, { SEARCH_LISTBOX_ID, searchOptionId } from './search-dropdown'

export default function SearchInput() {
	const router = useRouter()

	const [query, setQuery] = useState('')
	const [open, setOpen] = useState(false)
	const [highlight, setHighlight] = useState(0)

	const rootRef = useRef<HTMLDivElement>(null)
	const inputRef = useRef<HTMLInputElement>(null)

	const { options, hasQuery, loaded } = useProductSearch(query)
	const expanded = open && options.length > 0

	useOutsideClick(rootRef, () => setOpen(false))

	function select(id: string) {
		setOpen(false)
		setQuery('')
		setHighlight(0)
		router.push(`/?product=${id}`)
	}

	function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
		if (event.key === 'Escape') {
			setOpen(false)
			return
		}
		if (!hasQuery || !options.length) return
		if (event.key === 'ArrowDown') {
			event.preventDefault()
			setHighlight((h) => Math.min(h + 1, options.length - 1))
		} else if (event.key === 'ArrowUp') {
			event.preventDefault()
			setHighlight((h) => Math.max(h - 1, 0))
		} else if (event.key === 'Enter') {
			event.preventDefault()
			select(options[highlight]?.id ?? options[0].id)
		}
	}

	return (
		<search className='min-w-0 flex-1'>
			<div ref={rootRef} className='relative ml-auto w-full max-w-xs'>
				<Input
					aria-activedescendant={expanded ? searchOptionId(highlight) : undefined}
					aria-autocomplete='list'
					aria-controls={expanded ? SEARCH_LISTBOX_ID : undefined}
					aria-expanded={expanded}
					aria-label='Поиск по меню'
					autoComplete='off'
					className={hasQuery ? 'pr-17' : 'pr-9'}
					name='search'
					onChange={(e) => {
						setQuery(e.target.value)
						setHighlight(0)
						setOpen(true)
					}}
					onFocus={() => hasQuery && setOpen(true)}
					onKeyDown={onKeyDown}
					placeholder='Найти в меню…'
					ref={inputRef}
					role='combobox'
					type='search'
					value={query}
				/>
				{query ? (
					<Button
						aria-label='Очистить'
						className='absolute top-0.5 right-8'
						onClick={() => {
							setQuery('')
							setHighlight(0)
							inputRef.current?.focus()
						}}
						size='icon-sm'
						type='button'
						variant='ghost'
					>
						<X aria-hidden className='size-4' />
					</Button>
				) : null}
				<Button
					aria-label='Найти'
					className='absolute top-0.5 right-0.5'
					onClick={() => options.length > 0 && select(options[highlight]?.id ?? options[0].id)}
					size='icon-sm'
					type='button'
					variant='ghost'
				>
					<Search aria-hidden className='size-4' />
				</Button>

				{open && hasQuery ? (
					<SearchDropdown
						activeIndex={highlight}
						loaded={loaded}
						onSelect={select}
						options={options}
					/>
				) : null}
			</div>
		</search>
	)
}
