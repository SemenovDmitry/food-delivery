import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import { ChipLink } from '@/components/admin/chip-link'
import { Paginator } from '@/components/admin/paginator'
import { PerPageSelect } from '@/components/admin/per-page-select'
import { UsersSearch } from '@/components/admin/users-search'
import { UsersTable } from '@/components/admin/users-table'
import { type PerPage, usersListParamsSchema } from '@/lib/schemas/admin-list'
import { requireAdmin } from '@/lib/session'
import { toQueryString } from '@/lib/url'
import { userRepository } from '@/queries/users'

export const metadata: Metadata = { title: 'Пользователи' }

const BASE = '/admin/users'

export default function AdminUsersPage({ searchParams }: PageProps<'/admin/users'>) {
	return (
		<Suspense fallback={null}>
			<UsersContent searchParams={searchParams} />
		</Suspense>
	)
}

async function UsersContent({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
	const { userId } = await requireAdmin()

	const sp = await searchParams
	const params = usersListParamsSchema.parse(sp)

	return (
		<div className='space-y-4'>
			<h2 className='text-xl font-semibold'>Пользователи</h2>

			<div className='flex flex-wrap items-center gap-2'>
				<ChipLink
					active={!params.archived}
					href={toQueryString(BASE, { q: params.q || undefined, perPage: params.perPage })}
				>
					Активные
				</ChipLink>
				<ChipLink
					active={params.archived}
					href={toQueryString(BASE, {
						q: params.q || undefined,
						perPage: params.perPage,
						archived: params.archived ? undefined : 1,
					})}
				>
					Архив
				</ChipLink>
			</div>

			<UsersSearch q={params.q} perPage={params.perPage} archived={params.archived} />
			<UsersList
				q={params.q}
				page={params.page}
				perPage={params.perPage}
				archived={params.archived}
				currentUserId={userId}
			/>
		</div>
	)
}

async function UsersList({
	q,
	page,
	perPage,
	archived,
	currentUserId,
}: {
	q: string
	page: number
	perPage: PerPage
	archived: boolean
	currentUserId: string
}) {
	const { rows, total } = await userRepository.listAdmin({ q, page, perPage, archived })

	const totalPages = Math.max(1, Math.ceil(total / perPage))
	const currentPage = Math.min(page, totalPages)

	const setPage = async (next: number) => {
		'use server'
		redirect(
			toQueryString(BASE, {
				q: q || undefined,
				page: next,
				perPage,
				archived: archived ? 1 : undefined,
			}),
		)
	}
	const setPerPage = async (next: number) => {
		'use server'
		redirect(
			toQueryString(BASE, {
				q: q || undefined,
				page: 1,
				perPage: next,
				archived: archived ? 1 : undefined,
			}),
		)
	}

	return (
		<>
			<UsersTable rows={rows} currentUserId={currentUserId} />

			<div className='flex flex-wrap items-center gap-2 text-sm'>
				<Paginator
					page={currentPage}
					totalPages={totalPages}
					total={total}
					onPageChange={setPage}
				/>
				<PerPageSelect perPage={perPage} onChange={setPerPage} />
			</div>
		</>
	)
}
