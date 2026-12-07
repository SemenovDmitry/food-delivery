'use client'

import { type RefObject, useEffect, useRef } from 'react'

/**
 * Закрывает всплывающее состояние по клику/тапу мимо элемента: слушатель
 * `pointerdown` на document (не `click` — закрытие должно срабатывать до
 * других реакций на тот же жест), проверка через `ref.current.contains`.
 * Колбэк живёт в ref — подпись одна на весь жизненный цикл, независимо от
 * пересоздания стрелки на рендерах.
 */
export function useOutsideClick(ref: RefObject<Node | null>, onOutside: () => void) {
	const onOutsideRef = useRef(onOutside)
	onOutsideRef.current = onOutside

	useEffect(() => {
		function onPointerDown(e: PointerEvent) {
			if (!ref.current?.contains(e.target as Node)) onOutsideRef.current()
		}
		document.addEventListener('pointerdown', onPointerDown)
		return () => document.removeEventListener('pointerdown', onPointerDown)
	}, [ref])
}
