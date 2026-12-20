import { connection } from 'next/server'

import { menuRepository } from '@/queries/menu'

import { MenuNav } from './components/menu-nav'
import { ProductCard } from './components/product-card'

export async function MenuSection() {
	await connection()
	const menu = await menuRepository.listAll()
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
