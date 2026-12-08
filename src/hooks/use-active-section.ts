'use client'

import { useEffect, useState } from 'react'

export function useActiveSection(ids: string[]): string {
	const [active, setActive] = useState(ids[0] ?? '')

	useEffect(() => {
		const sections = ids
			.map((id) => document.getElementById(id))
			.filter((el): el is HTMLElement => el !== null)

		if (sections.length === 0) return

		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					if (entry.isIntersecting) {
						setActive(entry.target.id)
					}
				}
			},
			// верхняя граница ниже sticky-блока, нижняя — верхняя треть экрана
			// TODO: WAT: 120px завязан на высоту sticky-шапки+нав — при смене геометрии шапки scrollspy уплывёт
			{ rootMargin: '-120px 0px -60% 0px', threshold: 0 },
		)

		for (const section of sections) {
			observer.observe(section)
		}
		return () => observer.disconnect()
	}, [ids])

	return active
}
