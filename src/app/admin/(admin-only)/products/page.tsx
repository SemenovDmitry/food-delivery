import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import { ChipButton } from '@/components/admin/chip-button'
import { ListFooter } from '@/components/admin/list-footer'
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
import { getCategoriesWithCounts } from '@/queries/categories'
import { getAdminProducts, getCategoryProducts } from '@/queries/products'

export const metadata: Metadata = { title: 'Товары' }

const BASE = '/admin/products'

/**
 * /admin/products (этап 5, Q16/Q26): без фильтра — таблица с пагинацией;
 * конкретная категория — режим DnD-порядка (весь список категории без
 * пагинации: позиции глобальны внутри категории, Q27).
 */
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
	// uncached-списки + searchParams: своя Suspense-граница в сегменте страницы —
	// layout-граница не прикрывает soft-nav с ?category=/?page= (§5.33, прецедент /admin/chats)
	const sp = await searchParams
	const params = productsListParamsSchema.parse(sp)
	const allCategories = await getCategoriesWithCounts()
	const activeCategory = params.category
		? allCategories.find((c) => c.id === params.category)
		: null

	// Паттерн А: сеттеры-actions, замкнутые на параметры ЭТОГО рендера; аргумент
	// категории привязывается .bind(null, id) — server action остаётся
	// сериализуемым пропсом для клиентского ChipButton.
	const showAll = async () => {
		'use server'
		redirect(toQueryString(BASE, { page: 1, perPage: params.perPage }))
	}
	const setCategory = async (categoryId: number) => {
		'use server'
		redirect(`${BASE}?category=${categoryId}`)
	}

	return (
		<div className='space-y-4'>
			<div className='flex flex-wrap items-center justify-between gap-3'>
				<h2 className='text-xl font-semibold'>Товары</h2>
				<Button asChild>
					<Link href='/admin/products/new'>Добавить товар</Link>
				</Button>
			</div>

			<div className='flex flex-wrap items-center gap-2'>
				<ChipButton active={params.category === null} onClick={showAll}>
					Все категории
				</ChipButton>
				{allCategories.map((category) => (
					<ChipButton
						key={category.id}
						active={params.category === category.id}
						onClick={setCategory.bind(null, category.id)}
					>
						{category.name}
					</ChipButton>
				))}
			</div>

			{activeCategory ? (
				<ProductsReorder
					key={activeCategory.id}
					categoryId={activeCategory.id}
					categoryName={activeCategory.name}
					items={await getCategoryProducts(activeCategory.id)}
				/>
			) : (
				<ProductsTable page={params.page} perPage={params.perPage} />
			)}
		</div>
	)
}

async function ProductsTable({ page, perPage }: { page: number; perPage: PerPage }) {
	const { rows, total } = await getAdminProducts({ categoryId: null, page, perPage })

	if (rows.length === 0) {
		return (
			<p className='rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground'>
				Товаров нет
			</p>
		)
	}

	return (
		<>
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
							<TableRow key={product.id}>
								<TableCell>
									<Link
										href={`/admin/products/${product.id}`}
										className='flex items-center gap-2 text-sm underline-offset-2 hover:underline'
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
			<ListFooter page={page} total={total} perPage={perPage} />
		</>
	)
}
