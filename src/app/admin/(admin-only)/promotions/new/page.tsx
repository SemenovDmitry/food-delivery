import type { Metadata } from 'next'
import { connection } from 'next/server'
import { Suspense } from 'react'
import { PromotionForm } from '@/components/admin/promotion-form'
import { getCategoryOptions } from '@/queries/categories'

export const metadata: Metadata = { title: 'Новая акция' }

export default function AdminPromotionNewPage() {
	// своя Suspense-граница в сегменте страницы: Suspense из layout не считается
	// при валидации instant-навигации Next (§5.33)
	return (
		<Suspense fallback={null}>
			<PromotionNewContent />
		</Suspense>
	)
}

async function PromotionNewContent() {
	// §5.3: uncached-запрос — только после гейта (не исполнять на пререндере)
	await connection()
	const categoryOptions = await getCategoryOptions()

	return (
		<div className='space-y-4'>
			<h2 className='text-xl font-semibold'>Новая акция</h2>
			<PromotionForm categories={categoryOptions} />
		</div>
	)
}
