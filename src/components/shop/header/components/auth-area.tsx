'use client'

import { UserRound } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { authClient } from '@/lib/auth-client'

/**
 * Зона сессии — клиентская часть шапки: authClient.useSession() (скелет на время
 * загрузки / дропдаун профиля / кнопка «Войти» гостю). Логика выхода — в
 * hooks/use-sign-out, здесь только отрисовка.
 *
 * Меню профиля без имени/телефона (этап 3, Q3). Кнопка «Войти» ведёт на голый
 * /login: usePathname здесь не читать — это URL-данные, ломает пререндер
 * кешируемого shell (семья §5.3; редирект-параметр поддерживает сама /login).
 *
 * В Storybook сессия подменяется моком auth-client (__setSession, тикет 05) —
 * алиас перехватывает этот импорт (и импорт внутри use-sign-out) так же,
 * как настоящий.
 */
export default function AuthArea() {
	const { data: session, isPending } = authClient.useSession()
	const router = useRouter()

	// TODO: WAT
	async function onSignOut() {
		await authClient.signOut()
		router.push('/')
		router.refresh()
	}

	return (
		<>
			{isPending ? (
				<div className='h-9 w-20 animate-pulse rounded-md bg-muted' aria-hidden />
			) : session ? (
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<Button variant='ghost' size='icon' aria-label='Профиль'>
							<UserRound aria-hidden className='size-5' />
						</Button>
					</DropdownMenuTrigger>
					<DropdownMenuContent align='end'>
						<DropdownMenuItem asChild>
							<Link href='/orders'>Мои заказы</Link>
						</DropdownMenuItem>
						{!session.user.emailVerified && (
							<DropdownMenuItem asChild>
								<Link href='/email'>Привязать email</Link>
							</DropdownMenuItem>
						)}
						<DropdownMenuSeparator />
						<DropdownMenuItem onSelect={() => void onSignOut()}>Выйти</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			) : (
				<Button variant='outline' size='sm' asChild>
					<Link href='/login'>Войти</Link>
				</Button>
			)}
		</>
	)
}
