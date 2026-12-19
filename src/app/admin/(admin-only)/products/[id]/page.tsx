import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { ProductForm } from '@/components/admin/product-form'
import { Skeleton } from '@/components/ui/skeleton'
import { isUuid } from '@/lib/id'
import { imageUrlFor } from '@/lib/s3'
import { getCategoryOptions } from '@/queries/categories'
import { getAdminProduct, getProductOptions } from '@/queries/products'

export const metadata: Metadata = { title: 'Товар' }

export default function AdminProductEditPage({ params }: PageProps<'/admin/products/[id]'>) {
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

	const [data, categoryOptions, productOptions] = await Promise.all([
		getAdminProduct(id),
		getCategoryOptions(),
		getProductOptions(),
	])

	if (!data) notFound()

	const { product, components } = data

	return (
		<>
			<h2 className='text-xl font-semibold'>Товар: {product.name}</h2>
			<ProductForm
				categories={categoryOptions}
				imageSrc={imageUrlFor(product.imageUrl)}
				productOptions={productOptions.filter((option) => option.id !== product.id)}
				product={{
					id: product.id,
					name: product.name,
					description: product.description,
					price: product.price,
					type: product.type === 'set' ? 'set' : 'single',
					emoji: product.emoji,
					categoryId: product.categoryId,
					isActive: product.isActive,
					components: components.map((component) => ({
						productId: component.productId,
						qty: component.qty,
					})),
				}}
			/>
		</>
	)
}
