import { and, eq, inArray, lt, lte, ne, or } from 'drizzle-orm'
import { db } from '@/db'
import { orders } from '@/db/schema'
import { env } from '@/lib/env'
import { shortOrderId } from '@/lib/id'
import { logger } from '@/lib/logger'
import { ACTIVE_STATUSES, fulfillmentOf, isOrderStatus, nextStatuses } from '@/lib/order-timeline'
import { transitionOrderStatus } from '@/lib/order-transition'
import { timeoutExpiredOrder } from '@/lib/payments/timeout'
import { paymentWindowCutoff } from '@/lib/payments/window'

const log = logger.child({ component: 'autostatus' })

/**
 * Автоджоба статусов (этап 10, Q2/Q4/Q5/Q8): тик раз в DEMO_AUTO_STATUS_INTERVAL
 * (старт — из instrumentation.ts, dev on / prod off — флаг гейтит только
 * продвижение). Тик с reentrancy-флагом, свип ДО продвижения:
 *
 * 1) **Свип — всегда** (dev и prod, корректность а не демо): просроченные
 *    онлайн-заказы → по-заказные транзакции через операцию Тайм-аута
 *    timeoutExpiredOrder (этап 15: одна запись для Свипа и TTL-гарда
 *    webhook-core — предикат и tx-шейп больше не зеркалятся руками). Сбой
 *    одного заказа не роняет партию. Ленивые TTL-гарды остаются страховкой.
 * 2) **Продвижение** под DEMO_AUTO_STATUS: по-заказный elapsed (updatedAt
 *    старше интервала → один шаг по карте nextStatuses); неоплаченные online
 *    не продвигаются вовсе (их берёт свип; гвард кухни в ядре — страховка).
 *    Рол vendor-отмены — одиночный, в точке created→preparing, только
 *    on_receipt, вероятность DEMO_AUTO_CANCEL_RATE (≈10% заказов).
 *
 * Все переходы — через ядро transitionOrderStatus: события и SMS-строка
 * «заказ готов» пишутся по построению. Оплаченные не отменяются никогда.
 * Env — из схемы (этап 11, Q3): клампы интервала/ставки переехали в жёсткие
 * границы схемы (нарушение = падение на старте, не молчаливый кламп).
 */

/** Свип просрочки окна оплаты — батч-caller операции Тайм-аута (писатель — timeout.ts) */
async function sweepExpiredOnlineOrders(): Promise<number> {
	const cutoff = paymentWindowCutoff()

	const candidates = await db
		.select({ id: orders.id })
		.from(orders)
		.where(
			and(
				eq(orders.paymentMethod, 'online'),
				eq(orders.paymentStatus, 'pending'),
				inArray(orders.status, [...ACTIVE_STATUSES]),
				lt(orders.createdAt, cutoff),
			),
		)

	let swept = 0
	for (const candidate of candidates) {
		try {
			// операция Тайм-аута — каноническая запись; 'already-resolved' = гонка
			// (заказ оплачен/отменён между выборкой и tx): платёж закрыл тот, кто
			// разрешил заказ — тихий пропуск
			const outcome = await db.transaction((tx) => timeoutExpiredOrder(tx, candidate.id))
			if (outcome === 'already-resolved') continue
			swept += 1
			log.info(
				{ orderId: candidate.id, shortId: shortOrderId(candidate.id) },
				'свип: заказ → cancelled_by_timeout',
			)
		} catch (error) {
			log.error(
				{ err: error, orderId: candidate.id, shortId: shortOrderId(candidate.id) },
				'свип: заказ — сбой, пропущен',
			)
		}
	}
	return swept
}

/** Продвижение живых заказов на один шаг (только под DEMO_AUTO_STATUS) */
async function advanceOrders(): Promise<number> {
	const cutoff = new Date(Date.now() - env.DEMO_AUTO_STATUS_INTERVAL)

	// неоплаченные online исключены здесь: их продвижение гвардится ядром, а
	// судьбу решает свип по окну — дёргать ядро ради отказа каждый тик незачем
	const candidates = await db
		.select({
			id: orders.id,
			status: orders.status,
			fulfillment: orders.fulfillment,
			paymentMethod: orders.paymentMethod,
			paymentStatus: orders.paymentStatus,
		})
		.from(orders)
		.where(
			and(
				inArray(orders.status, [...ACTIVE_STATUSES]),
				lte(orders.updatedAt, cutoff),
				// De Morgan: НЕ (online И pending) — тип not(and()) в drizzle | undefined
				or(ne(orders.paymentMethod, 'online'), ne(orders.paymentStatus, 'pending')),
			),
		)

	let advanced = 0
	for (const candidate of candidates) {
		try {
			if (!isOrderStatus(candidate.status)) continue // кривой статус из БД — пропустить
			const fulfillment = fulfillmentOf(candidate.fulfillment)
			const [next] = nextStatuses(candidate.status, fulfillment)
			if (!next) continue // активный статус без продолжения не бывает, но пусть безопасно

			// рол vendor-отмены (Q5): одиночный, в точке created→preparing, только
			// on_receipt (неоплаченные online — епархия свипа, оплаченные гвардит ядро)
			if (
				candidate.status === 'created' &&
				candidate.paymentMethod === 'on_receipt' &&
				candidate.paymentStatus === 'pending' &&
				Math.random() < env.DEMO_AUTO_CANCEL_RATE
			) {
				const result = await transitionOrderStatus(candidate.id, 'cancelled_by_vendor')
				if (result.data) {
					advanced += 1
					log.info(
						{
							orderId: candidate.id,
							shortId: shortOrderId(candidate.id),
							rate: env.DEMO_AUTO_CANCEL_RATE,
						},
						`демо-отмена заведением (~${Math.round(env.DEMO_AUTO_CANCEL_RATE * 100)}%)`,
					)
				}
				continue
			}

			const result = await transitionOrderStatus(candidate.id, next)
			if (result.data) {
				advanced += 1
				log.info(
					{
						orderId: candidate.id,
						shortId: shortOrderId(candidate.id),
						from: candidate.status,
						to: next,
					},
					'заказ продвинут',
				)
			} else {
				// гонка/гвард — не ошибка демо: лог и следующий тик
				log.info(
					{ orderId: candidate.id, shortId: shortOrderId(candidate.id), reason: result.error },
					'заказ не продвинут',
				)
			}
		} catch (error) {
			log.error(
				{ err: error, orderId: candidate.id, shortId: shortOrderId(candidate.id) },
				'заказ — сбой, пропущен',
			)
		}
	}
	return advanced
}

/** Один тик: свип всегда, продвижение под флагом; reentrancy — наслоение тиков невозможно */
export async function autoStatusTick(): Promise<{ swept: number; advanced: number }> {
	const g = globalThis as { __foodJobTickRunning?: boolean }
	if (g.__foodJobTickRunning) return { swept: 0, advanced: 0 }
	g.__foodJobTickRunning = true
	try {
		const swept = await sweepExpiredOnlineOrders()
		const advanced = env.DEMO_AUTO_STATUS ? await advanceOrders() : 0
		return { swept, advanced }
	} finally {
		g.__foodJobTickRunning = false
	}
}

/** Старт периодического тика; globalThis-гвард — страховка от двойного setInterval */
export function startAutoStatusJob(): void {
	const g = globalThis as { __foodJobStarted?: boolean }
	if (g.__foodJobStarted) return
	g.__foodJobStarted = true
	log.info(
		{ intervalMs: env.DEMO_AUTO_STATUS_INTERVAL, advance: env.DEMO_AUTO_STATUS },
		'автоджоба стартовала (свип: всегда)',
	)
	setInterval(() => {
		autoStatusTick().catch((error) => log.error({ err: error }, 'тик автоджобы упал'))
	}, env.DEMO_AUTO_STATUS_INTERVAL).unref?.()
}
