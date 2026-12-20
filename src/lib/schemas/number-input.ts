import { z } from 'zod'

/**
 * Числовой ввод формы — точный вход number | string (z.coerce.number() давал
 * unknown, и {...field} не раскладывался в TextField). Поведение как у coerce:
 * пустая строка → 0, нечисловое → NaN — ловится refine'ами вызывающего.
 */
export const numberInput = z.union([z.number(), z.string()]).transform(Number)
