import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { PaymentBadge } from '@/components/admin/payment-badge'
import { OrderTotals } from '@/components/shop/order-totals'
import { StatusBadge } from '@/components/shop/status-badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDateTime, formatPrice } from '@/lib/format'
import { isUuid, shortOrderId } from '@/lib/id'
import { getOrderById, getOrderStatusEvents } from '@/queries/orders'
import { getUserEmail } from '@/queries/users'

export const metadata: Metadata = { title: 'Заказ' }

export default function AdminOrderPage({ params }: PageProps<'/admin/orders/[id]'>) {
	return (
		<div className='space-y-4'>
			<Suspense fallback={<Skeleton className='h-96 w-full rounded-lg' aria-hidden />}>
				<OrderContent params={params} />
			</Suspense>
		</div>
	)
}

async function OrderContent({ params }: { params: Promise<{ id: string }> }) {
	const { id } = await params
	// кривой uuid роняет запрос в Postgres — отсекаем до БД (§5.24)
	if (!isUuid(id)) notFound()

	const details = await getOrderById(id)
	if (!details) notFound()
	const { order, items, promo } = details

	const [events, email] = await Promise.all([
		getOrderStatusEvents(order.id),
		order.userId ? getUserEmail(order.userId) : Promise.resolve(null),
	])

	const isPickup = order.fulfillment === 'pickup'
	const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0)

	return (
		<div className='space-y-4'>
			<Link href='/admin/orders' className='text-sm text-muted-foreground hover:text-foreground'>
				← К списку
			</Link>

			<div className='flex flex-wrap items-center gap-x-3 gap-y-2'>
				<h2 className='text-xl font-semibold'>Заказ № {shortOrderId(order.id)}</h2>
				<StatusBadge status={order.status} />
				<PaymentBadge paymentStatus={order.paymentStatus} />
			</div>

			<div className='flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground'>
				<span>Создан: {formatDateTime(order.createdAt)}</span>
				<span>Обновлён: {formatDateTime(order.updatedAt)}</span>
				<span>{isPickup ? 'Самовывоз' : 'Доставка'}</span>
				<span>{order.paymentMethod === 'online' ? 'Онлайн-оплата' : 'При получении'}</span>
			</div>

			<Card>
				<CardHeader>
					<CardTitle>Состав заказа</CardTitle>
				</CardHeader>
				<CardContent className='space-y-4'>
					<ul className='space-y-2 text-sm'>
						{items.map((item) => (
							<li key={item.id} className='flex justify-between gap-3'>
								<span>
									{item.name} <span className='text-muted-foreground'>×{item.qty}</span>
								</span>
								<span className='tabular-nums'>{formatPrice(item.price * item.qty)}</span>
							</li>
						))}
					</ul>

					<Separator />

					<OrderTotals
						subtotal={subtotal}
						discountAmount={order.discountAmount}
						discountLabel={promo && order.discountAmount > 0 ? promo.name : null}
						deliveryCost={order.deliveryFee}
						isPickup={isPickup}
					/>
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>Клиент</CardTitle>
				</CardHeader>
				<CardContent className='space-y-1.5 text-sm'>
					<p>
						<span className='text-muted-foreground'>Имя:</span> {order.customerName}
					</p>
					<p>
						<span className='text-muted-foreground'>Телефон:</span> {order.phone}
					</p>
					<p>
						<span className='text-muted-foreground'>Email:</span> {email ?? 'Гость'}
					</p>
					{!isPickup && order.address && (
						<p>
							<span className='text-muted-foreground'>Адрес:</span> {order.address}
						</p>
					)}
					{order.comment && (
						<p>
							<span className='text-muted-foreground'>Комментарий:</span> {order.comment}
						</p>
					)}
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>История статусов</CardTitle>
				</CardHeader>
				<CardContent>
					{events.length === 0 ? (
						<p className='text-sm text-muted-foreground'>События не записаны</p>
					) : (
						<ol className='space-y-2 text-sm'>
							{events.map((event) => (
								<li key={event.id} className='flex items-center justify-between gap-3'>
									<StatusBadge status={event.status} />
									<span className='tabular-nums text-muted-foreground'>
										{formatDateTime(event.createdAt)}
									</span>
								</li>
							))}
						</ol>
					)}
				</CardContent>
			</Card>
		</div>
	)
}
