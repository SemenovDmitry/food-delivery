import Link from 'next/link'
import type { ReactNode } from 'react'

function NotFoundShell({ children }: { children: ReactNode }) {
	return (
		<main
			id='main-content'
			className='flex flex-col items-center justify-center gap-4 py-24 text-center'
		>
			{children}
			<Link href='/' className='rounded-md border px-4 py-2 transition-colors hover:bg-muted'>
				Вернуться в меню
			</Link>
		</main>
	)
}

function NotFoundEmoji({ children }: { children: ReactNode }) {
	return (
		<p aria-hidden className='text-6xl'>
			{children}
		</p>
	)
}

function NotFoundTitle({ children }: { children: ReactNode }) {
	return <h1 className='text-2xl font-bold'>{children}</h1>
}

function NotFoundDescription({ children }: { children: ReactNode }) {
	return <p className='text-muted-foreground'>{children}</p>
}

export const NotFound = Object.assign(NotFoundShell, {
	Emoji: NotFoundEmoji,
	Title: NotFoundTitle,
	Description: NotFoundDescription,
})
