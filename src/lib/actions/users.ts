'use server'

import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db } from '@/db'
import { user } from '@/db/schema'
import { requireAdminOnly } from '@/lib/session'
import type { ActionResult } from '@/lib/types'

async function withTarget(userId: string, selfId: string): Promise<{ error: string | null }> {
	// user.id — text better-auth (§5.21): не uuid, гард только на пустоту
	if (!userId) return { error: 'Пользователь не найден' }
	if (userId === selfId) return { error: 'Нельзя применить действие к себе' }
	return { error: null }
}

export async function banUser(userId: string): Promise<ActionResult<{ banned: true }>> {
	const { userId: selfId } = await requireAdminOnly()
	const guard = await withTarget(userId, selfId)
	if (guard.error) return { data: null, error: guard.error }

	await db
		.update(user)
		.set({ bannedAt: new Date(), updatedAt: new Date() })
		.where(eq(user.id, userId))

	revalidatePath('/admin/users')

	return { data: { banned: true }, error: null }
}

export async function unbanUser(userId: string): Promise<ActionResult<{ unbanned: true }>> {
	const { userId: selfId } = await requireAdminOnly()
	const guard = await withTarget(userId, selfId)
	if (guard.error) return { data: null, error: guard.error }

	await db.update(user).set({ bannedAt: null, updatedAt: new Date() }).where(eq(user.id, userId))

	revalidatePath('/admin/users')

	return { data: { unbanned: true }, error: null }
}

export async function archiveUser(userId: string): Promise<ActionResult<{ archived: true }>> {
	const { userId: adminId } = await requireAdminOnly()
	const guard = await withTarget(userId, adminId)
	if (guard.error) return { data: null, error: guard.error }

	await db
		.update(user)
		.set({ deletedAt: new Date(), updatedAt: new Date() })
		.where(eq(user.id, userId))

	revalidatePath('/admin/users')

	return { data: { archived: true }, error: null }
}

export async function restoreUser(userId: string): Promise<ActionResult<{ restored: true }>> {
	const { userId: selfId } = await requireAdminOnly()
	const guard = await withTarget(userId, selfId)
	if (guard.error) return { data: null, error: guard.error }

	await db.update(user).set({ deletedAt: null, updatedAt: new Date() }).where(eq(user.id, userId))

	revalidatePath('/admin/users')

	return { data: { restored: true }, error: null }
}
