import { z } from 'zod'
import { rublesToKopecks } from '@/lib/format'

export const deliverySettingsSchema = z.object({
	deliveryFeeRubles: z.coerce
		.number()
		.min(0, 'Не может быть отрицательной')
		.max(100000, 'Слишком большая цена')
		.transform(rublesToKopecks),
	freeDeliveryThresholdRubles: z.coerce
		.number()
		.min(0, 'Не может быть отрицательным')
		.max(1000000, 'Слишком большой порог')
		.transform(rublesToKopecks),
})

export type DeliverySettingsFormValues = z.infer<typeof deliverySettingsSchema>
export type DeliverySettingsFormInput = z.input<typeof deliverySettingsSchema>

export const deliverySettingsServerSchema = z.object({
	deliveryFeeRubles: z.number().int().min(0).max(10000000),
	freeDeliveryThresholdRubles: z.number().int().min(0).max(100000000),
})
