'use client'

import { ErrorFallback } from '@/components/shop/error-fallback'

export default function OrderError({
	error,
	reset,
}: {
	error: Error & { digest?: string }
	reset: () => void
}) {
	return (
		<ErrorFallback error={error} reset={reset}>
			<ErrorFallback.Emoji>🍽️</ErrorFallback.Emoji>
			<ErrorFallback.Title>Не удалось загрузить заказ</ErrorFallback.Title>
			<ErrorFallback.Description>
				Попробуйте ещё раз — возможно, проблема временная.
			</ErrorFallback.Description>
		</ErrorFallback>
	)
}
