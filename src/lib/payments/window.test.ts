import { describe, expect, it, vi } from 'vitest'

// env мокается с отличимым от дефолта значением (7 ≠ 5): тест доказывает
// проводку env → предикат, а не совпадение с дефолтом
vi.mock('@/lib/env', () => ({ env: { PAYMENT_WINDOW_MINUTES: 7 } }))

const { paymentWindowCutoff, paymentWindowMinutes } = await import('./window')

describe('paymentWindowCutoff — предикат Окна оплаты (этап 15)', () => {
	it('минуты читаются из env-схемы', () => {
		expect(paymentWindowMinutes()).toBe(7)
	})

	it('cutoff = now − окно (минуты из env)', () => {
		const now = new Date('2026-11-21T12:00:00Z')
		expect(paymentWindowCutoff(now.getTime()).getTime()).toBe(now.getTime() - 7 * 60_000)
	})

	it('характеризация границы: заказ T истекает ровно при now = T + окно', () => {
		const created = new Date('2026-11-21T12:00:00Z').getTime()
		// cutoff reaches createdAt — «строгое <» в WHERE ещё не пускает заказ
		const atExpiry = paymentWindowCutoff(created + 7 * 60_000)
		expect(atExpiry.getTime()).toBe(created)
	})
})
