import { revalidatePath, updateTag } from 'next/cache'
import type { ZodType } from 'zod'
import { isUuid } from '@/lib/id'
import type { ActionResult } from '@/lib/types'

/**
 * Action-кит (этап 16, improve-codebase-architecture №4): общий ритуал Server
 * Actions «гард → парс → mutate → invalidate → ActionResult» — интерфейс кита,
 * тела мутаций остаются у домена. Чего кит НЕ забирает: auth-гарды
 * (requireAdmin/requireAdminOnly/enforceNotBlocked — явные первые строки
 * каждого action, видимая безопасность) и db.transaction (транзакционная
 * дисциплина — у домена).
 *
 * Без 'server-only'-маркера — прецедент env.ts (GLOSSARY «Env-схема»): kit
 * импортируется юнит-тестами vitest; updateTag/revalidatePath за пределами
 * request-контекста не вызываются (тесты не трогают invalidate-*).
 *
 * Гард uuid — канон isUuid (§5.24): inline-копии regex были СЛАБЕЕ канона
 * (пускали 36-символьный мусор из черточек → «invalid input syntax» в Postgres)
 * — переход на кит заодно закрывает латентный класс багов.
 */

/** Парс серверной схемы (§5.31 — без transform'ов): первая ошибка формы или fallback */
export function parseOrError<T>(
	schema: ZodType<T>,
	values: unknown,
	fallback: string,
): ActionResult<T> {
	const parsed = schema.safeParse(values)
	if (!parsed.success) {
		return { data: null, error: parsed.error.issues[0]?.message ?? fallback }
	}
	return { data: parsed.data, error: null }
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
