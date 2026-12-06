'use server'

import type { ActionResult } from '@/lib/types'
import { getFullMenu } from '@/queries/menu'

export type SearchProduct = {
	id: string
	name: string
	price: number
	categoryName: string
	emoji: string
}

/**
 * Плоское меню для поиска в шапке: клиент грузит его ОДИН раз при первом вводе
 * и фильтрует локально (без debounce и серверных вызовов на каждый keystroke).
 * Чтение из кеша `menu` — инвалидацию делает админ-CRUD (updateTag('menu')).
 */
export async function getMenuForSearch(): Promise<ActionResult<SearchProduct[]>> {
	const menu = await getFullMenu()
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
