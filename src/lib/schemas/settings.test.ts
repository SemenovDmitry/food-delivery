import { describe, expect, expectTypeOf, it } from 'vitest'
import { type DeliverySettingsFormInput, deliverySettingsSchema } from './settings'

// Граница формы настроек доставки: вход number | string (не unknown от
// z.coerce.number() — чтобы {...field} типобезопасно раскладывался в TextField)
describe('deliverySettingsSchema — рубли на входе, копейки на выходе', () => {
	it('строка инпута → копейки', () => {
		expect(
			deliverySettingsSchema.parse({
				deliveryFeeRubles: '199',
				freeDeliveryThresholdRubles: '1000',
			}),
		).toEqual({
			deliveryFeeRubles: 19900,
			freeDeliveryThresholdRubles: 100000,
		})
	})

	it('число → копейки, дробные копейки округляются', () => {
		expect(
			deliverySettingsSchema.parse({ deliveryFeeRubles: 199.5, freeDeliveryThresholdRubles: 1000 }),
		).toEqual({
			deliveryFeeRubles: 19950,
			freeDeliveryThresholdRubles: 100000,
		})
	})

	it('пустая строка → 0 (как у z.coerce)', () => {
		expect(
			deliverySettingsSchema.parse({ deliveryFeeRubles: '', freeDeliveryThresholdRubles: '' }),
		).toEqual({
			deliveryFeeRubles: 0,
			freeDeliveryThresholdRubles: 0,
		})
	})

	it('отрицательная и превышающая лимит — ошибки с сообщениями', () => {
		const fee = deliverySettingsSchema.safeParse({
			deliveryFeeRubles: '-5',
			freeDeliveryThresholdRubles: '1000',
		})
		expect(fee.success).toBe(false)
		if (!fee.success) {
			expect(fee.error.issues[0]?.message).toBe('Не может быть отрицательной')
		}

		const threshold = deliverySettingsSchema.safeParse({
			deliveryFeeRubles: '199',
			freeDeliveryThresholdRubles: '2000000',
		})
		expect(threshold.success).toBe(false)
		if (!threshold.success) {
			expect(threshold.error.issues[0]?.message).toBe('Слишком большой порог')
		}
	})

	it('нечисловой ввод — NaN ловится валидацией', () => {
		const result = deliverySettingsSchema.safeParse({
			deliveryFeeRubles: 'abc',
			freeDeliveryThresholdRubles: '1000',
		})
		expect(result.success).toBe(false)
	})

	it('вход — number | string (не unknown): {...field} типобезопасен', () => {
		expectTypeOf<DeliverySettingsFormInput['deliveryFeeRubles']>().toEqualTypeOf<number | string>()
	})
})
