import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { ProductDetails } from '@/components/shop/product-details'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { menuRepository } from '@/queries/menu'

type ProductPageProps = PageProps<'/product/[id]'>

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
	const { id } = await params
	const product = await menuRepository.find(id)
	if (!product) return { title: 'Товар не найден' }
	return { title: product.name, description: product.description ?? undefined }
}

export default function ProductPage({ params }: ProductPageProps) {
	return (
		<main id='main-content' className='mx-auto max-w-2xl px-4 pb-16 pt-6'>
			<Suspense fallback={<ProductPageSkeleton />}>
				<Product params={params} />
			</Suspense>
		</main>
	)
}

async function Product({ params }: { params: Promise<{ id: string }> }) {
	const { id } = await params
	const product = await menuRepository.find(id)
	if (!product) notFound()

	return (
		<Card>
			<CardContent>
				<ProductDetails product={product} />
			</CardContent>
		</Card>
	)
}

function ProductPageSkeleton() {
	return (
		<div aria-hidden>
			<Skeleton className='h-96 w-full rounded-lg' />
		</div>
	)
}
