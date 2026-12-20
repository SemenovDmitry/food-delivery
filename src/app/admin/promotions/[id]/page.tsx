import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { PromotionForm } from '@/components/admin/promotion-form'
import { Skeleton } from '@/components/ui/skeleton'
import { isUuid } from '@/lib/id'
import { categoryRepository } from '@/queries/categories'
import { promotionRepository } from '@/queries/promotions'

export const metadata: Metadata = { title: 'Акция' }

export default function AdminPromotionEditPage({ params }: PageProps<'/admin/promotions/[id]'>) {
	return (
		<div className='space-y-4'>
			<Suspense fallback={<Skeleton className='h-96 w-full rounded-lg' aria-hidden />}>
				<EditContent params={params} />
			</Suspense>
		</div>
	)
}

async function EditContent({ params }: { params: Promise<{ id: string }> }) {
	const { id } = await params
	if (!isUuid(id)) notFound()

	const [promo, categoryOptions] = await Promise.all([
		promotionRepository.find(id),
		categoryRepository.listOptions(),
	])
	if (!promo) notFound()

	return (
		<>
			<h2 className='text-xl font-semibold'>Акция: {promo.name}</h2>
			<PromotionForm categories={categoryOptions} promotion={promo} />
		</>
	)
}
