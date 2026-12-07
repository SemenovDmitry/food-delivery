'use client'

import { useEffect, useRef, useState } from 'react'
import { getMenuForSearch, type SearchProduct } from '@/lib/actions/search'

const MAX_RESULTS = 8

export function useProductSearch(query: string) {
	const [products, setProducts] = useState<SearchProduct[] | null>(null)

	const loadingRef = useRef(false)

	const trimmed = query.trim().toLowerCase()
	const hasQuery = trimmed !== ''

	useEffect(() => {
		if (!hasQuery || products || loadingRef.current) return
		loadingRef.current = true
		void getMenuForSearch().then((res) => {
			if (res.data) setProducts(res.data)
			loadingRef.current = false
		})
	}, [hasQuery, products])

	const options = (products ?? [])
		.filter((p) => p.name.toLowerCase().includes(trimmed))
		.slice(0, MAX_RESULTS)

	return { options, hasQuery, loaded: products !== null }
}
