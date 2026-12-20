'use server'

import { menuRepository } from '@/queries/menu'
import type { ActionResult } from '@/types/action-result'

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
