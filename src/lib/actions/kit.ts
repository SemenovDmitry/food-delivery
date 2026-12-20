import { revalidatePath, updateTag } from 'next/cache'
import type { ZodType } from 'zod'
import { isUuid } from '@/lib/id'
import type { ActionResult } from '@/types/action-result'

export function parseOrError<T>(
	schema: ZodType<T>,
	values: unknown,
	fallback: string,
): ActionResult<T> {
	const parsed = schema.safeParse(values)
	if (!parsed.success) {
		void logParseFailure(parsed.error.issues)
		return { data: null, error: parsed.error.issues[0]?.message ?? fallback }
	}
	return { data: parsed.data, error: null }
}

/** Минимальный структурный срез zod-issue для лога — без импорта типов zod (кит лёгкий) */
type ParseIssue = { code?: string; path: PropertyKey[]; message: string }

/**
 * Диагностика провала валидации ввода — «какая проверка стрельнула»: code
 * (invalid_type/too_small/too_big/invalid_format), path, message. Значения НЕ
 * пишем: точка генерик — завтра через неё пойдёт чекаут с адресом/телефоном.
 * logger/request-id — динамическими импортами: статический граф кита остаётся
 * лёгким (node:stream+db в тесты не тянутся). Уровень info: порог DB-sink'а —
 * warn, error_events — для деградаций, не для кривых запросов.
 */
async function logParseFailure(issues: ParseIssue[]): Promise<void> {
	// юнит-контекст: плавающий импорт разрешается после teardown окружения
	// (EnvironmentTeardownError на CI) — в тестах диагностика не нужна
	if (process.env.VITEST) return
	try {
		const [{ logger }, { getRequestId }] = await Promise.all([
			import('@/lib/logger'),
			import('@/lib/request-id'),
		])
		logger.info(
			{
				requestId: await getRequestId(),
				issues: issues.map((issue) => ({
					code: issue.code,
					path: issue.path.map(String).join('.'),
					message: issue.message,
				})),
			},
			'action input: schema parse failed',
		)
	} catch {
		// сбой диагностики молчит — плавающий лог не должен уронить action
	}
}

/** Гард uuid до запроса в БД: возвращает доменную ошибку или null */
export function uuidOrError(id: string, error: string): string | null {
	return isUuid(id) ? null : error
}

/** Гард целого ≥ 1 (id из числовых колонок: кривое значение — доменная ошибка) */
export function positiveIntOrError(id: number, error: string): string | null {
	return Number.isInteger(id) && id >= 1 ? null : error
}

// ─── Инвалидация кеша (GLOSSARY «Кеш-тег»: фиксированный набор menu/promos/orders) ──
// Политика видна в одном месте; adminPath — список админки, свой у каждого CRUD.

/** Витрина меню: тег menu + главная (+ список админки, если задан) */
export function invalidateMenu(adminPath?: string): void {
	updateTag('menu')
	revalidatePath('/')
	if (adminPath) revalidatePath(adminPath)
}

/** Акции: тег promos + витрина/лента/корзина + список админки */
export function invalidatePromos(): void {
	updateTag('promos')
	revalidatePath('/')
	revalidatePath('/promo')
	revalidatePath('/cart')
	revalidatePath('/admin/promotions')
}

/** Корзина/витрина: без тегов — корзина читается некешируемо, динамика свежая сама */
export function invalidateShop(): void {
	revalidatePath('/')
}

/** Заказы: тег orders (read-your-own-writes §5.3) + путь ленты/списка */
export function invalidateOrders(path: string): void {
	updateTag('orders')
	revalidatePath(path)
}
