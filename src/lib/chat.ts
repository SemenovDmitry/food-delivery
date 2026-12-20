import 'server-only'

import { db } from '@/db'
import type { ChatThread } from '@/db/schema'
import { isUuid } from '@/lib/id'
import type { ChatIdentity } from '@/lib/ws-protocol'
import {
	adoptGuestThread,
	findGuestThread,
	findThreadById,
	findUserThread,
	getUnreadCount,
	insertThread,
} from '@/queries/chat'
import { getLiveUser } from '@/queries/users'

/** httpOnly-кука идентичности гостя чата (прецедент cart_id, Q2) */
export const CHAT_COOKIE = 'chat_token'
export const CHAT_COOKIE_MAX_AGE = 60 * 60 * 24 * 30 // 30 дней

const OPERATOR_ROLES = ['admin', 'manager'] as const

/**
 * Резолв треда для клиента/гостя с созданием (Q2). Усиновление гостевого
 * треда при логине — ТОЛЬКО пока у юзера нет своего; потоки сообщений
 * не мержатся, осиротевший гостевой тред принят. Гонки параллельных init:
 * onConflictDoNothing + повторный select; усиновление — conditional UPDATE
 * по userId IS NULL (паттерн cancelOrder).
 */
export async function resolveCustomerThread(params: {
	userId?: string
	guestToken?: string
}): Promise<ChatThread> {
	const { userId, guestToken } = params

	if (userId) {
		const own = await findUserThread(userId)
		if (own) return own

		// Токен может быть кривым — усиновление только по валидному uuid (§5.24);
		// guest_token освобождаем: старая кука не должна давать доступ к треду
		if (guestToken && isUuid(guestToken)) {
			try {
				const adopted = await adoptGuestThread(db, guestToken, userId)
				if (adopted) return adopted
			} catch {
				// unique(user_id) от параллельного init — тред уже создан, читаем ниже
			}
			const raced = await findUserThread(userId)
			if (raced) return raced
			// fallthrough: своего нет — создаём ниже
		}

		const created = await insertThread(db, { userId })
		if (created) return created
		const afterRace = await findUserThread(userId)
		if (!afterRace) throw new Error('chat: тред клиента не создался')
		return afterRace
	}

	if (guestToken) {
		const existing = await findGuestThread(guestToken)
		if (existing) return existing
		const created = await insertThread(db, { guestToken })
		if (created) return created
		const afterRace = await findGuestThread(guestToken)
		if (!afterRace) throw new Error('chat: гостевой тред не создался')
		return afterRace
	}

	throw new Error('chat: нет идентичности для резолва треда')
}

// ─── Чтения ─────────────────────────────────────────────────────────────────

/** Бейдж закрытого виджета (Q3): тред по идентичности БЕЗ создания, иначе 0 */
export async function getUnreadForCustomer(params: {
	userId?: string
	guestToken?: string
}): Promise<number> {
	const thread = params.userId
		? await findUserThread(params.userId)
		: params.guestToken
			? await findGuestThread(params.guestToken)
			: null
	if (!thread) return 0
	return getUnreadCount(thread.id, 'customer', thread.customerLastReadAt)
}

/** Непрочитанные треда для стороны (операторская пересчитывает по NOTIFY) */
export async function getOperatorUnread(
	threadId: string,
	lastReadAt: Date | null,
): Promise<number> {
	return getUnreadCount(threadId, 'operator', lastReadAt)
}

// ─── Живая валидация доступа (вызывает internal-роут, тикет 04) ──────────────

export type ThreadAccessResult =
	| { ok: true; thread: ChatThread }
	| { ok: false; code: 'forbidden' | 'banned' }

/**
 * Перевалидация identity против треда на КАЖДЫЙ send (гвард-стиль этапа 5,
 * cookieCache не доверяем): владение для клиента/гостя, свежий срез
 * роль/бан/архив для оператора. Несуществующий тред не отличаем от чужого
 * (анти-энумерация) — forbidden.
 */
export async function checkThreadAccess(
	identity: ChatIdentity,
	threadId: string,
): Promise<ThreadAccessResult> {
	const thread = await findThreadById(threadId)
	if (!thread) return { ok: false, code: 'forbidden' }

	switch (identity.kind) {
		case 'customer':
			return thread.userId === identity.userId
				? { ok: true, thread }
				: { ok: false, code: 'forbidden' }
		case 'guest':
			return thread.guestToken === identity.token
				? { ok: true, thread }
				: { ok: false, code: 'forbidden' }
		case 'operator': {
			const operator = await getLiveUser(identity.userId)
			const roleOk = operator
				? (OPERATOR_ROLES as readonly string[]).includes(operator.role)
				: false
			if (!operator || !roleOk || operator.bannedAt || operator.deletedAt) {
				return { ok: false, code: 'banned' }
			}
			return { ok: true, thread }
		}
	}
}
