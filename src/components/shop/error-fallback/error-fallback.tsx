import type { ReactNode } from 'react'
import { useEffect } from 'react'
import { Button } from '@/components/ui/button'

function ErrorFallbackShell({
	error,
	reset,
	children,
}: {
	error: Error & { digest?: string }
	reset: () => void
	children: ReactNode
}) {
	useEffect(() => {
		console.error(error)
	}, [error])

	return (
		<main
			id='main-content'
			className='flex flex-col items-center justify-center gap-4 py-24 text-center'
		>
			{children}
			<Button onClick={reset}>Попробовать снова</Button>
		</main>
	)
}

function ErrorFallbackEmoji({ children }: { children: ReactNode }) {
	return (
		<p aria-hidden className='text-6xl'>
			{children}
		</p>
	)
}

function ErrorFallbackTitle({ children }: { children: ReactNode }) {
	return <h1 className='text-2xl font-bold'>{children}</h1>
}

function ErrorFallbackDescription({ children }: { children: ReactNode }) {
	return <p className='text-muted-foreground'>{children}</p>
}

export const ErrorFallback = Object.assign(ErrorFallbackShell, {
	Emoji: ErrorFallbackEmoji,
	Title: ErrorFallbackTitle,
	Description: ErrorFallbackDescription,
})
