import type { Metadata } from 'next'
import { connection } from 'next/server'
import { Suspense } from 'react'
import { CategoriesAdmin } from '@/components/admin/categories-admin'
import { getCategoriesWithCounts } from '@/queries/categories'

export const metadata: Metadata = { title: 'Категории' }

export default function AdminCategoriesPage() {
	return (
		<Suspense fallback={null}>
			<CategoriesContent />
		</Suspense>
	)
}

async function CategoriesContent() {
	await connection()
	const rows = await getCategoriesWithCounts()

	return (
		<div className='space-y-4'>
			<h2 className='text-xl font-semibold'>Категории</h2>
			<CategoriesAdmin categories={rows} />
		</div>
	)
}
