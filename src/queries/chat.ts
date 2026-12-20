import { and, desc, eq, gt, isNull, sql } from 'drizzle-orm'
import { type DbExecutor, db } from '@/db'
import type { ChatDirection, ChatThread } from '@/db/schema'
import { chatMessages, chatThreads, user } from '@/db/schema'
import { isUuid } from '@/lib/id'
import type { ChatBroadcastMessage, ChatNotifyPayload } from '@/lib/ws-protocol'

/** Объём истории в init и ленты операторской (Q4) */
export const CHAT_HISTORY_LIMIT = 50
export const CHAT_THREADS_LIMIT = 50

// ─── Чтения ─────────────────────────────────────────────────────────────────

/** Гостевой тред по токену (без создания; кривой токен режется до запроса — §5.24) */
export async function findGuestThread(token: string): Promise<ChatThread | null> {
	if (!isUuid(token)) return null
	const [found] = await db.select().from(chatThreads).where(eq(chatThreads.guestToken, token))
	return found ?? null
}

/** Тред клиента по userId (без создания) */
export async function findUserThread(userId: string): Promise<ChatThread | null> {
	const [found] = await db.select().from(chatThreads).where(eq(chatThreads.userId, userId))
	return found ?? null
}

export async function findThreadById(threadId: string): Promise<ChatThread | null> {
	const [found] = await db.select().from(chatThreads).where(eq(chatThreads.id, threadId))
	return found ?? null
}

/** Строка chat_messages → сообщение эфира (единый маппинг: insert/init/action) */
export function toBroadcastMessage(row: typeof chatMessages.$inferSelect): ChatBroadcastMessage {
	return {
		id: row.id,
		direction: row.direction as ChatDirection,
		text: row.text,
		createdAt: row.createdAt.toISOString(),
		senderId: row.senderId,
	}
}

/** Последние 50 сообщений треда в порядке отображения (Q4) */
export async function getThreadHistory(threadId: string, limit = CHAT_HISTORY_LIMIT) {
	const rows = await db
		.select()
		.from(chatMessages)
		.where(eq(chatMessages.threadId, threadId))
		.orderBy(desc(chatMessages.id))
		.limit(limit)
	return rows.reverse()
}

/**
 * Лента операторской (Q6/Q4): ≤50 тредов, только с ≥1 customer-сообщением
 * (init-пустышки табов не создают), порядок по последнему сообщению,
 * телефон из JOIN («unknown» — null у гостя), unread для бейджа таба.
 */
export async function getOperatorThreads(limit = CHAT_THREADS_LIMIT) {
	return db
		.select({
			id: chatThreads.id,
			userId: chatThreads.userId,
			phone: user.phoneNumber,
			lastReadAt: chatThreads.operatorLastReadAt,
			lastMessageAt: sql<Date | null>`(select max(m.created_at) from chat_messages m where m.thread_id = ${chatThreads.id})`,
			unread: sql<number>`(select count(*)::int from chat_messages m where m.thread_id = ${chatThreads.id} and m.direction = 'customer' and (${chatThreads.operatorLastReadAt} is null or m.created_at > ${chatThreads.operatorLastReadAt}))`,
		})
		.from(chatThreads)
		.leftJoin(user, eq(chatThreads.userId, user.id))
		.where(
			sql`exists (select 1 from chat_messages m where m.thread_id = ${chatThreads.id} and m.direction = 'customer')`,
		)
		.orderBy(
			desc(sql`(select max(m.id) from chat_messages m where m.thread_id = ${chatThreads.id})`),
		)
		.limit(limit)
}

/** Непрочитанные для бейджа: сообщения НАВСТРЕЧУ стороне после её last_read_at */
export async function getUnreadCount(
	threadId: string,
	side: 'customer' | 'operator',
	lastReadAt: Date | null,
): Promise<number> {
	const incoming = side === 'customer' ? 'operator' : 'customer'
	const [row] = await db
		.select({ n: sql<number>`count(*)::int` })
		.from(chatMessages)
		.where(
			and(
				eq(chatMessages.threadId, threadId),
				eq(chatMessages.direction, incoming),
				lastReadAt === null ? sql`true` : gt(chatMessages.createdAt, lastReadAt),
			),
		)
	return row?.n ?? 0
}

/** Открыл окно/таб или получил живьём → last_read_at = now (Q5; NOTIFY не нужен) */
export async function markThreadRead(
	threadId: string,
	side: 'customer' | 'operator',
): Promise<void> {
	await db
		.update(chatThreads)
		.set(
			side === 'customer' ? { customerLastReadAt: new Date() } : { operatorLastReadAt: new Date() },
		)
		.where(eq(chatThreads.id, threadId))
}

// ─── Записи ─────────────────────────────────────────────────────────────────

/**
 * Усиновление гостевого треда при логине — ТОЛЬКО пока у юзера нет своего:
 * conditional UPDATE по userId IS NULL (паттерн cancelOrder). Потоки сообщений
 * не мержатся, осиротевший гостевой тред принят.
 */
export async function adoptGuestThread(
	tx: DbExecutor,
	guestToken: string,
	userId: string,
): Promise<ChatThread | null> {
	const [adopted] = await tx
		.update(chatThreads)
		.set({ userId, guestToken: null, updatedAt: new Date() })
		.where(and(eq(chatThreads.guestToken, guestToken), isNull(chatThreads.userId)))
		.returning()
	return adopted ?? null
}

/** Создание треда; гонку параллельных init гасит onConflictDoNothing → null */
export async function insertThread(
	tx: DbExecutor,
	values: { userId?: string; guestToken?: string },
): Promise<ChatThread | null> {
	const [created] = await tx.insert(chatThreads).values(values).onConflictDoNothing().returning()
	return created ?? null
}

/**
 * Вставка сообщения + NOTIFY в одной транзакции (§5.22): телефон владельца
 * треда джойнится в момент вставки и кладётся в payload (заголовок таба
 * оператора; «unknown» у гостя — null). NOTIFY фанаутит шлюз, Next сам WS
 * не держит.
 */
export async function insertMessage(params: {
	threadId: string
	direction: ChatDirection
	senderId: string | null
	text: string
}): Promise<ChatBroadcastMessage> {
	return db.transaction(async (tx) => {
		const [row] = await tx
			.insert(chatMessages)
			.values({
				threadId: params.threadId,
				direction: params.direction,
				senderId: params.senderId,
				text: params.text,
			})
			.returning()
		if (!row) throw new Error('chat: сообщение не вставилось')

		const [owner] = await tx
			.select({ phone: user.phoneNumber })
			.from(chatThreads)
			.innerJoin(user, eq(chatThreads.userId, user.id))
			.where(eq(chatThreads.id, params.threadId))

		const message = toBroadcastMessage(row)
		const payload: ChatNotifyPayload = {
			threadId: params.threadId,
			phone: owner?.phone ?? null,
			message,
		}
		await tx.execute(sql`select pg_notify('chat', ${JSON.stringify(payload)})`)
		return message
	})
}
