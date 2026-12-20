import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import { ChipLink } from '@/components/admin/chip-link'
import { OrderStatusCell } from '@/components/admin/order-status-cell'
import { Paginator } from '@/components/admin/paginator'
import { PaymentBadge } from '@/components/admin/payment-badge'
import { PerPageSelect } from '@/components/admin/per-page-select'
import { Skeleton } from '@/components/ui/skeleton'
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from '@/components/ui/table'
import { ORDER_STATUSES, type OrderStatus } from '@/db/schema'
import { formatDateTime, formatPrice } from '@/lib/format'
import { STATUS_LABELS } from '@/lib/order-timeline'
import {
	type OrdersStatusFilter,
	ordersListParamsSchema,
	type PerPage,
} from '@/lib/schemas/admin-list'
import { toQueryString } from '@/lib/url'
import { orderRepository } from '@/queries/orders'

export const metadata: Metadata = { title: 'Заказы' }

const BASE = '/admin/orders'

const GROUP_FILTERS = [
	{ value: 'all', label: 'Все' },
	{ value: 'active', label: 'Активные' },
	{ value: 'terminal', label: 'Завершённые' },
] as const satisfies readonly { value: OrdersStatusFilter; label: string }[]

export default function AdminOrdersPage({ searchParams }: PageProps<'/admin/orders'>) {
	return (
		<Suspense fallback={<OrdersSkeleton />}>
			<OrdersContent searchParams={searchParams} />
		</Suspense>
	)
}

function OrdersSkeleton() {
	return (
		<div className='space-y-4 pt-6' aria-hidden>
			<Skeleton className='h-8 w-40 rounded-md' />
			<Skeleton className='h-64 w-full rounded-lg' />
		</div>
	)
}

async function OrdersContent({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
	const sp = await searchParams
	const params = ordersListParamsSchema.parse(sp)

	return (
		<div className='space-y-4'>
			<h2 className='text-xl font-semibold'>Заказы</h2>
			<OrdersFilters status={params.status} perPage={params.perPage} />
			<OrdersTable status={params.status} page={params.page} perPage={params.perPage} />
		</div>
	)
}

function OrdersFilters({ status, perPage }: { status: OrdersStatusFilter; perPage: PerPage }) {
	return (
		<div className='flex flex-wrap items-center gap-2'>
			{GROUP_FILTERS.map((filter) => (
				<ChipLink
					key={filter.value}
					active={status === filter.value}
					href={toQueryString(BASE, { status: filter.value, page: 1, perPage })}
				>
					{filter.label}
				</ChipLink>
			))}
			{ORDER_STATUSES.map((orderStatus) => (
				<ChipLink
					key={orderStatus}
					active={status === orderStatus}
					href={toQueryString(BASE, { status: orderStatus, page: 1, perPage })}
				>
					{STATUS_LABELS[orderStatus]}
				</ChipLink>
			))}
		</div>
	)
}

async function OrdersTable({
	status,
	page,
	perPage,
}: {
	status: OrdersStatusFilter
	page: number
	perPage: PerPage
}) {
	const { rows, total } = await orderRepository.listAdmin({ filter: status, page, perPage })

	const totalPages = Math.max(1, Math.ceil(total / perPage))
	const currentPage = Math.min(page, totalPages)

	const setPage = async (next: number) => {
		'use server'
		redirect(toQueryString(BASE, { status, page: next, perPage }))
	}
	const setPerPage = async (next: number) => {
		'use server'
		redirect(toQueryString(BASE, { status, page: 1, perPage: next }))
	}

	return (
		<>
			{rows.length === 0 ? (
				<p className='rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground'>
					Заказов нет
				</p>
			) : (
				<div className='overflow-x-auto rounded-lg border'>
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>№</TableHead>
								<TableHead>Создан</TableHead>
								<TableHead>Клиент</TableHead>
								<TableHead>Тип</TableHead>
								<TableHead className='text-right'>Состав</TableHead>
								<TableHead>Оплата</TableHead>
								<TableHead>Статус</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{rows.map(({ order, itemCount, total: orderTotal }) => (
								<TableRow key={order.id}>
									<TableCell>
										<Link
											href={`/admin/orders/${order.id}`}
											className='font-mono text-sm underline-offset-2 hover:underline'
											title='Открыть карточку заказа'
										>
											№ {order.id.slice(0, 8)}
										</Link>
									</TableCell>
									<TableCell className='whitespace-nowrap text-sm'>
										{formatDateTime(order.createdAt)}
									</TableCell>
									<TableCell className='text-sm'>
										<span className='block'>{order.customerName}</span>
										<span className='block text-muted-foreground'>{order.phone}</span>
									</TableCell>
									<TableCell className='text-sm'>
										{order.fulfillment === 'pickup' ? 'Самовывоз' : 'Доставка'}
									</TableCell>
									<TableCell className='text-right text-sm tabular-nums'>
										{itemCount} шт · <span className='font-medium'>{formatPrice(orderTotal)}</span>
									</TableCell>
									<TableCell>
										<PaymentBadge paymentStatus={order.paymentStatus} />
									</TableCell>
									<TableCell>
										<OrderStatusCell
											orderId={order.id}
											status={order.status as OrderStatus}
											fulfillment={order.fulfillment}
											paymentMethod={order.paymentMethod}
											paymentStatus={order.paymentStatus}
										/>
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
