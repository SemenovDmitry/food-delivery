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

export default function UserMenu() {
	const { data: session, isPending } = authClient.useSession()
	const router = useRouter()

	async function onSignOut() {
		await authClient.signOut()
		router.push('/')
		router.refresh()
	}

	if (isPending) {
		return <div className='h-9 w-20 animate-pulse rounded-md bg-muted' aria-hidden />
	}

	if (!session) {
		return (
			<Button variant='outline' size='sm' asChild>
				<Link href='/login'>Войти</Link>
			</Button>
		)
	}

	return (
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
	)
}
