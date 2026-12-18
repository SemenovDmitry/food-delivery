'use client'

import { Paginator } from '@/components/admin/paginator'
import { PerPageSelect } from '@/components/admin/per-page-select'
import { useUrlSearchParams } from '@/hooks/use-url-search-params'

export function ListFooter({
	page,
	total,
	perPage,
}: {
	page: number
	total: number
	perPage: number
}) {
	const [, set] = useUrlSearchParams({ page: 1, perPage: 25 })
	const totalPages = Math.max(1, Math.ceil(total / perPage))
	const current = Math.min(page, totalPages)

	return (
		<div className='flex flex-wrap items-center gap-2 text-sm'>
			<Paginator
				page={current}
				totalPages={totalPages}
				total={total}
				onPageChange={(next) => set({ page: next })}
			/>
			<PerPageSelect perPage={perPage} onChange={(next) => set({ perPage: next, page: 1 })} />
		</div>
	)
}
