import { redirect } from 'next/navigation'
import { OrderCard } from '@/components/shop/order-card'
import { Skeleton } from '@/components/ui/skeleton'
import { enforceNotBlocked, getSession } from '@/lib/session'
import { orderRepository } from '@/queries/orders'

import { EmailBanner } from './components/email-banner'
import { NoOrders } from './components/no-orders'

export async function OrdersSection() {
	const session = await getSession()
	if (!session) redirect('/login')
	await enforceNotBlocked()

	const [active, history] = await Promise.all([
		orderRepository.listActive(session.user.id),
		orderRepository.listTerminal(session.user.id),
	])

	return (
		<div className='space-y-6 pt-6'>
			<h1 className='text-2xl font-bold'>Мои заказы</h1>

			{!session.user.emailVerified && <EmailBanner />}

			{active.length === 0 && history.length === 0 ? (
				<NoOrders />
			) : (
				<>
					{active.length > 0 && (
						<section aria-labelledby='current-order-heading' className='space-y-3'>
							<h2 id='current-order-heading' className='text-base font-semibold'>
								Текущие заказы
							</h2>
							{active.map((entry) => (
								<OrderCard key={entry.order.id} entry={entry} current />
							))}
						</section>
					)}
					{history.length > 0 && (
						<section aria-labelledby='history-heading' className='space-y-3'>
							<h2 id='history-heading' className='text-base font-semibold'>
								История
							</h2>
							<div className='space-y-3'>
								{history.map((entry) => (
									<OrderCard key={entry.order.id} entry={entry} />
								))}
							</div>
						</section>
					)}
				</>
			)}
		</div>
	)
}

export function OrdersSkeleton() {
	return (
		<div className='space-y-3 pt-6' aria-hidden>
			<Skeleton className='h-8 w-48 rounded-md' />
			<Skeleton className='h-28 w-full rounded-lg' />
			<Skeleton className='h-28 w-full rounded-lg' />
		</div>
	)
}
