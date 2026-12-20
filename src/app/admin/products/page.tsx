import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import { ChipLink } from '@/components/admin/chip-link'
import { Paginator } from '@/components/admin/paginator'
import { PerPageSelect } from '@/components/admin/per-page-select'
import { ProductsReorder } from '@/components/admin/products-reorder'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from '@/components/ui/table'
import { formatPrice } from '@/lib/format'
import { type PerPage, productsListParamsSchema } from '@/lib/schemas/admin-list'
import { toQueryString } from '@/lib/url'
import { type AdminCategory, categoryRepository } from '@/queries/categories'
import { productRepository } from '@/queries/products'

export const metadata: Metadata = { title: 'Товары' }

const BASE = '/admin/products'

export default function AdminProductsPage({ searchParams }: PageProps<'/admin/products'>) {
	return (
		<Suspense fallback={null}>
			<ProductsContent searchParams={searchParams} />
		</Suspense>
	)
}

async function ProductsContent({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
	const sp = await searchParams
	const params = productsListParamsSchema.parse(sp)

	const allCategories = await categoryRepository.listWithCounts()

	const activeCategory = params.category
		? allCategories.find((c) => c.id === params.category)
		: null

	return (
		<div className='space-y-4'>
			<div className='flex flex-wrap items-center justify-between gap-3'>
				<h2 className='text-xl font-semibold'>Товары</h2>
				<Button asChild>
					<Link href='/admin/products/new'>Добавить товар</Link>
				</Button>
			</div>

			<ProductsFilters
				categories={allCategories}
				category={params.category}
				perPage={params.perPage}
			/>

			{activeCategory ? (
				<ProductsReorder
					key={activeCategory.id}
					categoryId={activeCategory.id}
					categoryName={activeCategory.name}
					items={await productRepository.listByCategory(activeCategory.id)}
				/>
			) : (
				<ProductsTable page={params.page} perPage={params.perPage} />
			)}
		</div>
	)
}

function ProductsFilters({
	categories,
	category,
	perPage,
}: {
	categories: AdminCategory[]
	category: number | null
	perPage: PerPage
}) {
	return (
		<div className='flex flex-wrap items-center gap-2'>
			<ChipLink active={category === null} href={toQueryString(BASE, { page: 1, perPage })}>
				Все категории
			</ChipLink>
			{categories.map((c) => (
				<ChipLink
					key={c.id}
					active={category === c.id}
					href={toQueryString(BASE, { category: c.id })}
				>
					{c.name}
				</ChipLink>
			))}
		</div>
	)
}

async function ProductsTable({ page, perPage }: { page: number; perPage: PerPage }) {
	const { rows, total } = await productRepository.listAdmin({ categoryId: null, page, perPage })

	const totalPages = Math.max(1, Math.ceil(total / perPage))
	const currentPage = Math.min(page, totalPages)

	const setPage = async (next: number) => {
		'use server'
		redirect(toQueryString(BASE, { page: next, perPage }))
	}
	const setPerPage = async (next: number) => {
		'use server'
		redirect(toQueryString(BASE, { page: 1, perPage: next }))
	}

	return (
		<>
			{rows.length === 0 ? (
				<p className='rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground'>
					Товаров нет
				</p>
			) : (
				<div className='overflow-x-auto rounded-lg border'>
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>Товар</TableHead>
								<TableHead>Категория</TableHead>
								<TableHead className='text-right'>Цена</TableHead>
								<TableHead>Тип</TableHead>
								<TableHead>Статус</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{rows.map((product) => (
								<TableRow key={product.id} className='group relative cursor-pointer'>
									<TableCell>
										<Link
											href={`/admin/products/${product.id}`}
											className='flex items-center gap-2 text-sm underline-offset-2 after:absolute after:inset-0 group-hover:underline'
										>
											<span aria-hidden className='text-lg'>
												{product.emoji}
											</span>
											<span className='font-medium'>{product.name}</span>
										</Link>
									</TableCell>
									<TableCell className='text-sm'>{product.categoryName}</TableCell>
									<TableCell className='text-right text-sm tabular-nums'>
										{formatPrice(product.price)}
									</TableCell>
									<TableCell>
										<Badge variant='outline'>{product.type === 'set' ? 'Сет' : 'Товар'}</Badge>
									</TableCell>
									<TableCell>
										{product.isActive ? (
											<Badge
												variant='outline'
												className='border-status-success/30 bg-status-success/10 text-status-success'
											>
												Активен
											</Badge>
										) : (
											<Badge variant='outline' className='text-muted-foreground'>
												Скрыт
											</Badge>
										)}
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				</div>
			)}

			<div className='flex flex-wrap items-center gap-2 text-sm'>
				<Paginator
					page={currentPage}
					totalPages={totalPages}
					total={total}
					onPageChange={setPage}
				/>
				<PerPageSelect perPage={perPage} onChange={setPerPage} />
			</div>
		</>
	)
}
