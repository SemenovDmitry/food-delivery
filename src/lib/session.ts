import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { type LiveUser, userRepository } from '@/queries/users'

import { auth } from './auth'

export async function getSession() {
	await connection()
	return await auth.api.getSession({ headers: await headers() })
}

function isBlocked(live: LiveUser): boolean {
	return live.bannedAt !== null || live.deletedAt !== null
}

async function cutAccess(notice: 'banned' | 'deleted' | 'role'): Promise<never> {
	try {
		await auth.api.signOut({ headers: await headers() })
	} catch {
		// RSC: cookie-мутация недоступна — см. комментарий выше
	}
	redirect(`/login?notice=${notice}`)
}

export async function enforceNotBlocked(): Promise<void> {
	const session = await getSession()
	if (!session) return
	const live = await userRepository.findLive(session.user.id)
	if (live && isBlocked(live)) {
		return cutAccess(live.deletedAt ? 'deleted' : 'banned')
	}
}

export async function requireAdmin(): Promise<{ role: 'admin' | 'manager'; userId: string }> {
	const session = await getSession()
	if (!session) redirect('/login')
	const live = await userRepository.findLive(session.user.id)
	if (!live) return cutAccess('role') // cookie жива, юзера в БД нет
	if (isBlocked(live)) return cutAccess(live.deletedAt ? 'deleted' : 'banned')
	if (live.role !== 'admin' && live.role !== 'manager') return cutAccess('role')
	return { role: live.role, userId: live.id }
}

export async function requireAdminOnly(): Promise<{ role: 'admin'; userId: string }> {
	const { role, userId } = await requireAdmin()
	if (role !== 'admin') redirect('/admin/orders')
	return { role, userId }
}
