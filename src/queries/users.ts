import { and, asc, count, eq, ilike, isNotNull, isNull, or, sql } from 'drizzle-orm'
import { type DbExecutor, db } from '@/db'
import { orders, user } from '@/db/schema'
import { phoneSearchDigits } from '@/lib/phone'

export type AdminUser = {
	id: string
	name: string
	email: string
	role: string
	phoneNumber: string | null
	createdAt: Date
	bannedAt: Date | null
	deletedAt: Date | null
	orderCount: number
}

export type LiveUser = {
	id: string
	role: string
	bannedAt: Date | null
	deletedAt: Date | null
}

export const userRepository = {
	/** Живой срез аккаунта: гарды сессии/бана (cookieCache не доверяем, этап 5) */
	async findLive(userId: string): Promise<LiveUser | null> {
		const [row] = await db
			.select({
				id: user.id,
				role: user.role,
				bannedAt: user.bannedAt,
				deletedAt: user.deletedAt,
			})
			.from(user)
			.where(eq(user.id, userId))
		return row ?? null
	},

	async findEmail(userId: string): Promise<string | null> {
		const [row] = await db.select({ email: user.email }).from(user).where(eq(user.id, userId))
		return row?.email ?? null
	},

	/** Живой статус аккаунта по телефону: гарды входа/регистрации ДО better-auth (§5.15) */
	async findByPhone(
		phoneNumber: string,
	): Promise<{ id: string; bannedAt: Date | null; deletedAt: Date | null } | null> {
		const [row] = await db
			.select({ id: user.id, bannedAt: user.bannedAt, deletedAt: user.deletedAt })
			.from(user)
			.where(eq(user.phoneNumber, phoneNumber))
		return row ?? null
	},

	async findIdByEmail(email: string): Promise<string | null> {
		const [row] = await db.select({ id: user.id }).from(user).where(eq(user.email, email))
		return row?.id ?? null
	},

	/** Привязка настоящего email до запроса кода (этап 3, Q1/Q5) */
	async setEmail(tx: DbExecutor, userId: string, email: string): Promise<void> {
		await tx.update(user).set({ email, updatedAt: new Date() }).where(eq(user.id, userId))
	},

	/** Бан/разбан (этап 5, Q14): bannedAt = now | null */
	async setBanned(tx: DbExecutor, userId: string, bannedAt: Date | null): Promise<void> {
		await tx.update(user).set({ bannedAt, updatedAt: new Date() }).where(eq(user.id, userId))
	},

	/** Архив/восстановление (Q24): deletedAt = now | null (soft delete) */
	async setDeleted(tx: DbExecutor, userId: string, deletedAt: Date | null): Promise<void> {
		await tx.update(user).set({ deletedAt, updatedAt: new Date() }).where(eq(user.id, userId))
	},

	/**
	 * Список пользователей для /admin/users (этап 5, Q12/Q24): по умолчанию видны
	 * активные (deleted_at IS NULL), archived=1 — только архив; поиск ?q= — ilike
	 * по email/телефону/имени, плюс телефон по цифрам запроса (храним в маске
	 * «+7 XXX XXX-XX-XX» — осколок «0001» без цифровой ветки не находится).
	 * Σзаказов left join'ом (без N+1). Пагинация (Q19). Без кеша: админские данные.
	 */
	async listAdmin({
		q,
		page,
		perPage,
		archived,
	}: {
		q: string
		page: number
		perPage: number
		archived: boolean
	}): Promise<{
		rows: AdminUser[]
		total: number
	}> {
		const search = q.trim()
		const life = archived ? isNotNull(user.deletedAt) : isNull(user.deletedAt)
		const phoneDigits = phoneSearchDigits(search)
		const where = search
			? and(
					life,
					or(
						ilike(user.email, `%${search}%`),
						ilike(user.phoneNumber, `%${search}%`),
						ilike(user.name, `%${search}%`),
						phoneDigits
							? ilike(
									sql`regexp_replace(${user.phoneNumber}, '[^0-9]', '', 'g')`,
									`%${phoneDigits}%`,
								)
							: undefined,
					),
				)
			: life

		const rows = await db
			.select({
				id: user.id,
				name: user.name,
				email: user.email,
				role: user.role,
				phoneNumber: user.phoneNumber,
				createdAt: user.createdAt,
				bannedAt: user.bannedAt,
				deletedAt: user.deletedAt,
				orderCount: count(orders.id),
			})
			.from(user)
			.leftJoin(orders, eq(orders.userId, user.id))
			.where(where)
			.groupBy(user.id)
			.orderBy(asc(user.createdAt))
			.limit(perPage)
			.offset((page - 1) * perPage)

		const [{ value: total }] = await db.select({ value: count() }).from(user).where(where)

		return { rows, total }
	},
}
