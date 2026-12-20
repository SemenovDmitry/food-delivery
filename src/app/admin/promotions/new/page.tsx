import type { Metadata } from 'next'
import { connection } from 'next/server'
import { Suspense } from 'react'
import { PromotionForm } from '@/components/admin/promotion-form'
import { categoryRepository } from '@/queries/categories'

export const metadata: Metadata = { title: 'Новая акция' }

export default function AdminPromotionNewPage() {
	return (
		<Suspense fallback={null}>
			<PromotionNewContent />
		</Suspense>
	)
}

async function PromotionNewContent() {
	await connection()
	const categoryOptions = await categoryRepository.listOptions()

	return (
		<div className='space-y-4'>
			<h2 className='text-xl font-semibold'>Новая акция</h2>
			<PromotionForm categories={categoryOptions} />
		</div>
	)
}
