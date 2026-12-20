import { PromoCard } from '@/components/shop/promo-card'
import { Skeleton } from '@/components/ui/skeleton'
import { promotionRepository } from '@/queries/promotions'

export async function PromoSection() {
	const promos = await promotionRepository.listActive()

	if (promos.length === 0) {
		return null
	}

	return (
		<div className='mt-3 flex gap-3 overflow-x-auto pb-2'>
			{promos.map((promo) => (
				<PromoCard key={promo.id} promo={promo} />
			))}
		</div>
	)
}

export function PromoSkeleton() {
	return (
		<div className='mt-3 flex gap-3 pb-2' aria-hidden>
			{Array.from({ length: 4 }).map((_, i) => (
				<Skeleton key={i} className='h-28 w-56 rounded-xl' />
			))}
		</div>
	)
}
