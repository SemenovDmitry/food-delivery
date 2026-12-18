import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { ListFooter } from '@/components/admin/list-footer'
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
import { listParamsSchema } from '@/lib/schemas/admin-list'
import { getAllPromotions } from '@/queries/promotions'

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
	// uncached-список + searchParams: своя Suspense-граница в сегменте страницы —
	// layout-граница не прикрывает soft-nav с ?page=/?perPage= (§5.33, прецедент /admin/chats)
	const sp = await searchParams
	const params = listParamsSchema.parse(sp)
	const { rows, total } = await getAllPromotions({ page: params.page, perPage: params.perPage })

	return (
		<div className='space-y-4'>
			<div className='flex flex-wrap items-center justify-between gap-3'>
				<h2 className='text-xl font-semibold'>Акции</h2>
				<Button asChild>
					<Link href='/admin/promotions/new'>Добавить акцию</Link>
				</Button>
			</div>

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

			<ListFooter page={params.page} total={total} perPage={params.perPage} />
		</div>
	)
}
