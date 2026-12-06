'use client'

import { Moon, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import { Button } from '@/components/ui/button'

export function ThemeToggle() {
	const { setTheme, resolvedTheme } = useTheme()

	return (
		<Button
			variant='ghost'
			size='icon'
			aria-label='Переключить тему'
			onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
		>
			<Sun aria-hidden className='size-5 dark:hidden' />
			<Moon aria-hidden className='hidden size-5 dark:block' />
		</Button>
	)
}
