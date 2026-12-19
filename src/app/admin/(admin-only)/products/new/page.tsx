import type { Metadata } from 'next'
import { connection } from 'next/server'
import { Suspense } from 'react'
import { ProductForm } from '@/components/admin/product-form'
import { getCategoryOptions } from '@/queries/categories'
import { getProductOptions } from '@/queries/products'

export const metadata: Metadata = { title: 'Новый товар' }

export default function AdminProductNewPage() {
	return (
		<Suspense fallback={null}>
			<ProductNewContent />
		</Suspense>
	)
}

async function ProductNewContent() {
	await connection()
	const [categoryOptions, productOptions] = await Promise.all([
		getCategoryOptions(),
		getProductOptions(),
	])

	return (
		<div className='space-y-4'>
			<h2 className='text-xl font-semibold'>Новый товар</h2>
			<ProductForm mode='create' categories={categoryOptions} productOptions={productOptions} />
		</div>
	)
}
