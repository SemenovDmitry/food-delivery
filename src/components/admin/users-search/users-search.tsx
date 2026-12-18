'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { useDebounce } from '@/hooks/use-debounce'
import type { PerPage } from '@/lib/schemas/admin-list'
import { toQueryString } from '@/lib/url'

const BASE = '/admin/users'

export function UsersSearch({
	q,
	perPage,
	archived,
}: {
	q: string
	perPage: PerPage
	archived: boolean
}) {
	const router = useRouter()
	const [value, setValue] = useState(q)
	const search = useDebounce((next: string) => {
		router.replace(
			toQueryString(BASE, {
				q: next || undefined,
				perPage,
				archived: archived ? 1 : undefined,
			}),
		)
	}, 500)

	return (
		<Input
			type='search'
			value={value}
			onChange={(e) => {
				setValue(e.target.value)
				search(e.target.value)
			}}
			placeholder='email, телефон или имя'
			aria-label='Поиск пользователя'
			className='max-w-md'
		/>
	)
}
