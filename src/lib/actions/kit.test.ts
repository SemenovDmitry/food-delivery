import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { parseOrError, positiveIntOrError, uuidOrError } from './kit'

/**
 * Ритуал кита в юнитах (этап 16): гард-порядок и fallback — то, что раньше
 * дублировалось в 9 файлах без единого теста. invalidate-* не тестируются —
 * updateTag/revalidatePath вне request-контекста не вызываются.
 */
const schema = z.object({ name: z.string().min(2, 'Слишком короткое имя'), qty: z.number() })

describe('parseOrError — парс серверной схемы', () => {
	it('успех → data с нулевой ошибкой', () => {
		expect(parseOrError(schema, { name: 'Пепперони', qty: 1 }, 'Фолбэк')).toEqual({
			data: { name: 'Пепперони', qty: 1 },
			error: null,
		})
	})

	it('ошибка → сообщение первой issue (не fallback)', () => {
		const result = parseOrError(schema, { name: 'x', qty: 1 }, 'Фолбэк')
		expect(result).toEqual({ data: null, error: 'Слишком короткое имя' })
	})

	it('кривой тип значения → тоже первая issue', () => {
		const result = parseOrError(schema, { name: 42, qty: 1 }, 'Фолбэк')
		expect(result.data).toBeNull()
		expect(typeof result.error).toBe('string')
	})
})

describe('uuidOrError — канон isUuid (§5.24), не ослабленный inline-regex', () => {
	it('валидный uuid проходит', () => {
		expect(uuidOrError('9b2f1a6c-1c2d-4e3f-8a9b-0c1d2e3f4a5b', 'Не найден')).toBeNull()
	})

	it('мусор из 36 черточек-символов inline-regex пустил бы — кит нет', () => {
		expect(uuidOrError('----z---x---w---v---utsrqponmlkjihggfe', 'Не найден')).toBe('Не найден')
		expect(uuidOrError('не uuid вообще', 'Не найден')).toBe('Не найден')
	})
})

describe('positiveIntOrError — id из числовых колонок', () => {
	it('1 и больше проходят', () => {
		expect(positiveIntOrError(1, 'Не найден')).toBeNull()
		expect(positiveIntOrError(42, 'Не найден')).toBeNull()
	})

	it('0, отрицательные, дробные, NaN — доменная ошибка', () => {
		expect(positiveIntOrError(0, 'Не найден')).toBe('Не найден')
		expect(positiveIntOrError(-3, 'Не найден')).toBe('Не найден')
		expect(positiveIntOrError(1.5, 'Не найден')).toBe('Не найден')
		expect(positiveIntOrError(Number.NaN, 'Не найден')).toBe('Не найден')
	})
})
