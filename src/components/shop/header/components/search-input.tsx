'use client'

import { Search } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useSearchMenu } from '../hooks/use-search-menu'
import SearchDropdown, { SEARCH_LISTBOX_ID, searchOptionId } from './search-dropdown'

const MAX_RESULTS = 8

export default function SearchInput() {
	const router = useRouter()
	const [query, setQuery] = useState('')
	const [open, setOpen] = useState(false)
	const [highlight, setHighlight] = useState(0)
	const rootRef = useRef<HTMLDivElement>(null)

	const q = query.trim().toLowerCase()
	const products = useSearchMenu(q !== '')
	const options = (products ?? [])
		.filter((p) => p.name.toLowerCase().includes(q))
		.slice(0, MAX_RESULTS)
	const expanded = open && options.length > 0

	// клик мимо — закрыть
	useEffect(() => {
		function onPointerDown(e: PointerEvent) {
			if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
		}
		document.addEventListener('pointerdown', onPointerDown)
		return () => document.removeEventListener('pointerdown', onPointerDown)
	}, [])

	// открывается существующая модалка товара над каталогом (шаринг-ссылка, §5.22)
	function select(id: string) {
		setOpen(false)
		setQuery('')
		setHighlight(0)
		router.push(`/?product=${id}`)
	}

	function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
		if (e.key === 'Escape') {
			setOpen(false)
			return
		}
		if (!q || !options.length) return
		if (e.key === 'ArrowDown') {
			e.preventDefault()
			setHighlight((h) => Math.min(h + 1, options.length - 1))
		} else if (e.key === 'ArrowUp') {
			e.preventDefault()
			setHighlight((h) => Math.max(h - 1, 0))
		} else if (e.key === 'Enter') {
			e.preventDefault()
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
					className='pr-9'
					onChange={(e) => {
						setQuery(e.target.value)
						setHighlight(0)
						setOpen(true)
					}}
					onKeyDown={onKeyDown}
					placeholder='Найти в меню…'
					role='combobox'
					type='search'
					value={query}
				/>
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

				{open && q ? (
					<SearchDropdown
						activeIndex={highlight}
						loaded={products !== null}
						onSelect={select}
						options={options}
					/>
				) : null}
			</div>
		</search>
	)
}
