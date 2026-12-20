import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import { Paginator } from '@/components/admin/paginator'
import { PerPageSelect } from '@/components/admin/per-page-select'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from '@/components/ui/table'
import { formatDateTime, formatDiscount, formatPrice } from '@/lib/format'
import { listParamsSchema, type PerPage } from '@/lib/schemas/admin-list'
import { toQueryString } from '@/lib/url'
import { promotionRepository } from '@/queries/promotions'

export const metadata: Metadata = { title: 'Акции' }

const BASE = '/admin/promotions'

export default function AdminPromotionsPage({ searchParams }: PageProps<'/admin/promotions'>) {
	return (
		<Suspense fallback={null}>
			<PromotionsContent searchParams={searchParams} />
		</Suspense>
	)
}

async function PromotionsContent({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
	const sp = await searchParams
	const params = listParamsSchema.parse(sp)

	return (
		<div className='space-y-4'>
			<div className='flex flex-wrap items-center justify-between gap-3'>
				<h2 className='text-xl font-semibold'>Акции</h2>
				<Button asChild>
					<Link href='/admin/promotions/new'>Добавить акцию</Link>
				</Button>
			</div>

			<PromotionsTable page={params.page} perPage={params.perPage} />
		</div>
	)
}

async function PromotionsTable({ page, perPage }: { page: number; perPage: PerPage }) {
	const { rows, total } = await promotionRepository.listAdmin({ page, perPage })

	const totalPages = Math.max(1, Math.ceil(total / perPage))
	const currentPage = Math.min(page, totalPages)

	const setPage = async (next: number) => {
		'use server'
		redirect(toQueryString(BASE, { page: next, perPage }))
	}
	const setPerPage = async (next: number) => {
		'use server'
		redirect(toQueryString(BASE, { page: 1, perPage: next }))
	}

	return (
		<>
			{rows.length === 0 ? (
				<p className='rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground'>
					Акций нет
				</p>
			) : (
				<div className='overflow-x-auto rounded-lg border'>
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>Код</TableHead>
								<TableHead>Название</TableHead>
								<TableHead>Скидка</TableHead>
								<TableHead>Скоуп</TableHead>
								<TableHead className='text-right'>Условие</TableHead>
								<TableHead>Окно</TableHead>
								<TableHead>Флаги</TableHead>
								<TableHead />
							</TableRow>
						</TableHeader>
						<TableBody>
							{rows.map((promo) => (
								<TableRow key={promo.id}>
									<TableCell className='font-mono text-sm'>{promo.code ?? '—'}</TableCell>
									<TableCell className='text-sm'>{promo.name}</TableCell>
									<TableCell className='text-sm tabular-nums'>{formatDiscount(promo)}</TableCell>
									<TableCell className='text-sm'>{promo.categoryName ?? 'Весь заказ'}</TableCell>
									<TableCell className='text-right text-sm text-muted-foreground'>
										{promo.minTotal > 0 ? `от ${formatPrice(promo.minTotal)}` : '—'}
									</TableCell>
									<TableCell className='whitespace-nowrap text-xs text-muted-foreground'>
										{promo.startsAt || promo.endsAt ? (
											<>
												{promo.startsAt ? formatDateTime(promo.startsAt) : '…'}
												{' — '}
												{promo.endsAt ? formatDateTime(promo.endsAt) : '…'}
											</>
										) : (
											'без окна'
										)}
									</TableCell>
									<TableCell>
										<div className='flex flex-wrap gap-1'>
											{promo.isActive ? (
												<Badge
													variant='outline'
													className='border-status-success/30 bg-status-success/10 text-status-success'
												>
													Активна
												</Badge>
											) : (
												<Badge variant='outline' className='text-muted-foreground'>
													Выключена
												</Badge>
											)}
											{promo.isPublic ? (
												<Badge
													variant='outline'
													className='border-status-info/30 bg-status-info/10 text-status-info'
												>
													Публичная
												</Badge>
											) : (
												<Badge variant='outline' className='text-muted-foreground'>
													Скрытая
												</Badge>
											)}
										</div>
									</TableCell>
									<TableCell>
										<Button variant='outline' size='sm' asChild>
											<Link href={`${BASE}/${promo.id}`}>Изменить</Link>
										</Button>
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				</div>
			)}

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
