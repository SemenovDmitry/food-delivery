import { z } from 'zod'
import { rublesToKopecks } from '@/lib/format'
import { numberInput } from './number-input'

export const deliverySettingsSchema = z.object({
	deliveryFeeRubles: numberInput
		.refine((v) => Number.isFinite(v) && v >= 0, 'Не может быть отрицательной')
		.refine((v) => v <= 100000, 'Слишком большая цена')
		.transform(rublesToKopecks),
	freeDeliveryThresholdRubles: numberInput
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
