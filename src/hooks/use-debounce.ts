'use client'

import { useEffect, useRef } from 'react'

/**
 * Возвращает обёртку над fn: вызов откладывается на delayMs после последнего
 * вызова обёртки (trailing), промежуточные отменяются. Аргументы берутся из
 * последнего вызова, сама fn читается свежей на момент срабатывания.
 */
export function useDebounce<Args extends unknown[]>(
	fn: (...args: Args) => void,
	delayMs: number,
): (...args: Args) => void {
	const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
	const fnRef = useRef(fn)
	fnRef.current = fn

	useEffect(() => {
		return () => {
			if (timer.current !== null) clearTimeout(timer.current)
		}
	}, [])

	return (...args: Args) => {
		if (timer.current !== null) clearTimeout(timer.current)
		timer.current = setTimeout(() => {
			timer.current = null
			fnRef.current(...args)
		}, delayMs)
	}
}
