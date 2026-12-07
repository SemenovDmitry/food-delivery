import Link from 'next/link'
import { connection } from 'next/server'
import { Suspense } from 'react'
import { ActiveOrdersSection } from '@/components/shop/active-orders-card'
import { MenuNav } from '@/components/shop/menu-nav'
import { ProductCard } from '@/components/shop/product-card'
import { PromoCard } from '@/components/shop/promo-card'
import { Skeleton } from '@/components/ui/skeleton'
import { getFullMenu } from '@/queries/menu'
import { getActivePromotions } from '@/queries/promotions'

/**
 * Главная = меню (§6/§8): «Активные заказы» (этап 4) и «Акции недели» в Suspense,
 * sticky-навигация с scrollspy. Кешируемая оболочка + динамические скоупы.
 */
export default async function HomePage() {
	return (
		<main id='main-content'>
			{/* fallback=null: у гостя слот пуст — скелетон мигнул бы и исчез (Q10) */}
			<Suspense fallback={null}>
				<ActiveOrdersSection />
			</Suspense>

			<section aria-labelledby='promos-heading' className='mx-auto max-w-6xl px-4 pt-6'>
				<div className='flex items-baseline justify-between'>
					<h2 id='promos-heading' className='text-2xl font-bold'>
						Акции недели
					</h2>
					<Link href='/promo' className='text-sm text-primary hover:underline'>
						все →
					</Link>
				</div>
				<Suspense fallback={<PromosSkeleton />}>
					<PromotionsRibbon />
				</Suspense>
			</section>

			<Suspense fallback={<MenuSkeleton />}>
				<MenuSection />
			</Suspense>
		</main>
	)
}

/** Окно дат — фильтр на чтении ВНЕ кеша (§5.3), поэтому секция динамическая */
async function PromotionsRibbon() {
	const promos = await getActivePromotions()

	if (promos.length === 0) {
		return <p className='py-4 text-sm text-muted-foreground'>Сейчас активных акций нет</p>
	}

	return (
		<div className='mt-3 flex gap-3 overflow-x-auto pb-2'>
			{promos.map((promo) => (
				<PromoCard key={promo.id} promo={promo} />
			))}
		</div>
	)
}

async function MenuSection() {
	// runtime-граница ДО кеш-запросов: на пререндере сборки нет БД — меню наполняется кешем на первом запросе (§5.3)
	await connection()
	const menu = await getFullMenu()
	const categories = menu.map(({ slug, name }) => ({ slug, name }))

	return (
		<div>
			<MenuNav categories={categories} />

			<div className='mx-auto max-w-6xl px-4 pb-16'>
				<h1 className='sr-only'>Меню доставки</h1>

				{menu.map((category) => (
					<section
						key={category.slug}
						id={category.slug}
						aria-labelledby={`${category.slug}-heading`}
						className='scroll-mt-32 py-6'
					>
						<h2 id={`${category.slug}-heading`} className='mb-4 text-xl font-bold'>
							{category.name}
						</h2>
						<div className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3'>
							{category.products.map((product) => (
								<ProductCard key={product.id} product={product} />
							))}
						</div>
					</section>
				))}
			</div>
		</div>
	)
}

function PromosSkeleton() {
	return (
		<div className='mt-3 flex gap-3 pb-2' aria-hidden>
			{Array.from({ length: 4 }).map((_, i) => (
				<Skeleton key={i} className='h-28 w-56 rounded-xl' />
			))}
		</div>
	)
}

function MenuSkeleton() {
	return (
		<div className='mx-auto max-w-6xl px-4' aria-hidden>
			<Skeleton className='my-4 h-10 w-full' />
			<div className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3'>
				{Array.from({ length: 6 }).map((_, i) => (
					<Skeleton key={i} className='h-64 rounded-xl' />
				))}
			</div>
		</div>
	)
}
