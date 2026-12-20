import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { EditProductForm } from '@/components/admin/product-form'
import { Skeleton } from '@/components/ui/skeleton'
import { isUuid } from '@/lib/id'
import { imageUrlFor } from '@/lib/s3'
import { categoryRepository } from '@/queries/categories'
import { productRepository } from '@/queries/products'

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
		productRepository.findAdmin(id),
		categoryRepository.listOptions(),
		productRepository.listOptions(),
	])

	if (!data) notFound()

	const { product, components } = data

	return (
		<>
			<h2 className='text-xl font-semibold'>Товар: {product.name}</h2>
			<EditProductForm
				id={id}
				initial={{
					...product,
					components: components.map((component) => ({
						productId: component.productId,
						qty: component.qty,
					})),
				}}
				imageSrc={imageUrlFor(product.imageUrl)}
				categories={categoryOptions}
				productOptions={productOptions.filter((option) => option.id !== product.id)}
			/>
		</>
	)
}
