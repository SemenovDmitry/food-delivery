'use client'

import { useRouter, useSearchParams } from 'next/navigation'

type UrlValue = string | number | undefined

export function useUrlSearchParams<T extends Record<string, UrlValue>>(
	defaults: T,
): [T, (patch: Partial<T>) => void, (patch: Partial<T>) => string] {
	const router = useRouter()
	const searchParams = useSearchParams()

	function values(): T {
		const result = {} as T
		for (const [key, def] of Object.entries(defaults)) {
			const raw = searchParams.get(key)
			if (typeof def === 'number') {
				const parsed = raw === null ? NaN : Number(raw)
				result[key as keyof T] = (Number.isNaN(parsed) ? def : parsed) as T[keyof T]
			} else {
				result[key as keyof T] = (raw ?? def) as T[keyof T]
			}
		}
		return result
	}

	function href(patch: Partial<T>): string {
		const qs = new URLSearchParams(searchParams)
		for (const [key, value] of Object.entries(patch)) {
			if (value === undefined) qs.delete(key)
			else qs.set(key, String(value))
		}
		const query = qs.toString()
		return query === '' ? '?' : `?${query}`
	}

	function set(patch: Partial<T>): void {
		router.push(href(patch))
	}

	return [values(), set, href]
}
