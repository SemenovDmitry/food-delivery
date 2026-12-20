'use server'

import type { ActionResult } from '@/lib/types'
import { menuRepository } from '@/queries/menu'

export type SearchProduct = {
	id: string
	name: string
	price: number
	categoryName: string
	emoji: string
}

export async function getMenuForSearch(): Promise<ActionResult<SearchProduct[]>> {
	const menu = await menuRepository.listAll()
	return {
		data: menu.flatMap((cat) =>
			cat.products.map((p) => ({
				id: p.id,
				name: p.name,
				price: p.price,
				categoryName: cat.name,
				emoji: p.emoji,
			})),
		),
		error: null,
	}
}
