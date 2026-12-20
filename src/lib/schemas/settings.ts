import { z } from 'zod'
import { rublesToKopecks } from '@/lib/format'

/**
 * Вход схемы — number | string (а не unknown, как у z.coerce.number()): у
 * Controller-поля типизируется value, и {...field} раскладывается в TextField
 * без явного привода. Пустая строка → 0 (как у coerce), нечисловое → NaN →
 * первая же ошибка ниже.
 */
export const deliverySettingsSchema = z.object({
	deliveryFeeRubles: z
		.union([z.number(), z.string()])
		.transform(Number)
		.refine((v) => Number.isFinite(v) && v >= 0, 'Не может быть отрицательной')
		.refine((v) => v <= 100000, 'Слишком большая цена')
		.transform(rublesToKopecks),
	freeDeliveryThresholdRubles: z
		.union([z.number(), z.string()])
		.transform(Number)
		.refine((v) => Number.isFinite(v) && v >= 0, 'Не может быть отрицательным')
		.refine((v) => v <= 1000000, 'Слишком большой порог')
		.transform(rublesToKopecks),
})

export type DeliverySettingsFormValues = z.infer<typeof deliverySettingsSchema>
export type DeliverySettingsFormInput = z.input<typeof deliverySettingsSchema>

export const deliverySettingsServerSchema = z.object({
	deliveryFeeRubles: z.number().int().min(0).max(10000000),
	freeDeliveryThresholdRubles: z.number().int().min(0).max(100000000),
})
