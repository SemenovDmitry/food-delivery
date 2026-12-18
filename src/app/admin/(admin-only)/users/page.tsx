import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ListFooter } from '@/components/admin/list-footer'
import { UsersTable } from '@/components/admin/users-table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { usersListParamsSchema } from '@/lib/schemas/admin-list'
import { requireAdminOnly } from '@/lib/session'
import { getUsersList } from '@/queries/users'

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
	await requireAdminOnly()

	const sp = await searchParams
	const params = usersListParamsSchema.parse(sp)

	const { rows, total } = await getUsersList({
		q: params.q,
		page: params.page,
		perPage: params.perPage,
	})
	const { userId } = await requireAdminOnly()

	return (
		<div className='space-y-4'>
			<h2 className='text-xl font-semibold'>Пользователи</h2>
			<p className='text-sm text-muted-foreground'>
				Роль меняется только в сидере (Q12): сотрудники заводятся сидером, клиенты регистрируются по
				телефону. Бан и архив — ниже.
			</p>

			{/* GET-форма: поиск в searchParams (§5.3-семья), рендер на сервере */}
			<form action={BASE} className='flex max-w-md gap-2'>
				{params.perPage !== 25 && <input type='hidden' name='perPage' value={params.perPage} />}
				<Input
					type='search'
					name='q'
					defaultValue={params.q}
					placeholder='email, телефон или имя'
					aria-label='Поиск пользователя'
				/>
				<Button type='submit' variant='outline'>
					Найти
				</Button>
			</form>

			<UsersTable rows={rows} currentUserId={userId} />

			<ListFooter page={params.page} total={total} perPage={params.perPage} />
		</div>
	)
}
