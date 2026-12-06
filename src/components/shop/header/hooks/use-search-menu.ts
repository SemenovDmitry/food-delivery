'use client'

import { useEffect, useRef, useState } from 'react'
import { getMenuForSearch, type SearchProduct } from '@/lib/actions/search'

/**
 * Меню для подсказок: ленивая однократная загрузка при первом вводе (active),
 * дальше фильтрация локальная. Guard через ref — против двойного вызова
 * в StrictMode. Чистое чтение: сбой → подсказок нет, молча (прецедент
 * getChatUnread — тост на каждый сбой недопустим).
 */

// TODO: WAT
export function useSearchMenu(active: boolean) {
	const [products, setProducts] = useState<SearchProduct[] | null>(null)
	const loadingRef = useRef(false)

	useEffect(() => {
		if (!active || products || loadingRef.current) return
		loadingRef.current = true
		void getMenuForSearch().then((res) => {
			if (res.data) setProducts(res.data)
			loadingRef.current = false
		})
	}, [active, products])

	return products
}
