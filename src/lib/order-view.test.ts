import { describe, expect, it } from 'vitest'
import { adminPaymentBadge, adminStatusOptions, orderTrackingView } from './order-view'

/**
 * Матрица презентационной вью (этап 18): то, что раньше пере-кодировалось в JSX
 * трижды (PaymentChip / PaymentBadge / OrderStatusCell), — таблицей в vitest.
 */

describe('orderTrackingView — платёжный чип', () => {
	it('online+pending → «Ожидает оплаты» (info)', () => {
		const view = orderTrackingView({
			status: 'created',
			paymentMethod: 'online',
			paymentStatus: 'pending',
		})
		expect(view.paymentChip).toEqual({ label: 'Ожидает оплаты', tone: 'info' })
		expect(view.canPay).toBe(true)
	})

	it('online+paid → «Оплачено» (success), CTA исчезает', () => {
		const view = orderTrackingView({
			status: 'preparing',
			paymentMethod: 'online',
			paymentStatus: 'paid',
		})
		expect(view.paymentChip).toEqual({ label: 'Оплачено', tone: 'success' })
		expect(view.canPay).toBe(false)
	})

	it('refund-статусы видны даже на отменённых (этап 14: «а деньги?»)', () => {
		const refunded = orderTrackingView({
			status: 'cancelled_by_customer',
			paymentMethod: 'online',
			paymentStatus: 'refunded',
		})
		expect(refunded.paymentChip).toEqual({ label: 'Возвращено', tone: 'success' })

		const refunding = orderTrackingView({
			status: 'cancelled_by_vendor',
			paymentMethod: 'online',
			paymentStatus: 'refunding',
		})
		expect(refunding.paymentChip).toEqual({ label: 'Возврат выполняется', tone: 'success' })
	})

	it('на отменённых без возврата чип скрыт (семантический шум, ревью этапа 9)', () => {
		const view = orderTrackingView({
			status: 'cancelled_by_customer',
			paymentMethod: 'online',
			paymentStatus: 'pending',
		})
		expect(view.paymentChip).toBeNull()
		expect(view.canPay).toBe(false) // терминальный — CTA нет
	})

	it('on_receipt: «При получении», после передачи — «Оплачено при получении» (Q21)', () => {
		const pending = orderTrackingView({
			status: 'preparing',
			paymentMethod: 'on_receipt',
			paymentStatus: 'pending',
		})
		expect(pending.paymentChip).toEqual({ label: 'При получении', tone: 'neutral' })

		const collected = orderTrackingView({
			status: 'delivered',
			paymentMethod: 'on_receipt',
			paymentStatus: 'paid',
		})
		expect(collected.paymentChip).toEqual({ label: 'Оплачено при получении', tone: 'neutral' })
	})

	it('кривое значение из text-колонки не маскируется (ревью S7)', () => {
		const view = orderTrackingView({
			status: 'мусор',
			paymentMethod: 'online',
			paymentStatus: 'pending',
		})
		expect(view.statusLabel).toBe('мусор')
	})
})

describe('orderTrackingView — отмена (баннер, Dialog, кнопка)', () => {
	it('клиентская отмена: canCancel + баннер, paid → приписка про деньги', () => {
		const view = orderTrackingView({
			status: 'created',
			paymentMethod: 'online',
			paymentStatus: 'pending',
		})
		expect(view.canCancel).toBe(true)
		expect(view.cancelBanner).toBeNull()
		expect(view.refundNote).toBeNull()

		const paid = orderTrackingView({
			status: 'preparing',
			paymentMethod: 'online',
			paymentStatus: 'paid',
		})
		expect(paid.canCancel).toBe(true) // refund-путь (e2e P3-4)
		expect(paid.refundNote).toBe(' Средства вернутся на счёт.')
	})

	it('баннер отмены с refund-suffix (этап 14)', () => {
		const banner = orderTrackingView({
			status: 'cancelled_by_customer',
			paymentMethod: 'online',
			paymentStatus: 'paid',
		}).cancelBanner
		expect(banner).toBe('Вы отменили этот заказ — средства вернутся на счёт')

		const done = orderTrackingView({
			status: 'cancelled_by_customer',
			paymentMethod: 'online',
			paymentStatus: 'refunded',
		}).cancelBanner
		expect(done).toBe('Вы отменили этот заказ — возврат выполнен')

		const vendor = orderTrackingView({
			status: 'cancelled_by_vendor',
			paymentMethod: 'online',
			paymentStatus: 'refunded',
		}).cancelBanner
		expect(vendor).toBe('Заказ отклонён заведением — не принят — возврат выполнен')
	})

	it('timeout — свой текст без refund-suffix (этап 9, Q17)', () => {
		const view = orderTrackingView({
			status: 'cancelled_by_timeout',
			paymentMethod: 'online',
			paymentStatus: 'pending',
		})
		expect(view.cancelBanner).toBe('Время оплаты истекло — заказ отменён автоматически')
		expect(view.canCancel).toBe(false) // матрица: терминальный не отменяем
	})

	it('доставленный — отменить нельзя (матрица cancelPath)', () => {
		const view = orderTrackingView({
			status: 'delivered',
			paymentMethod: 'on_receipt',
			paymentStatus: 'paid',
		})
		expect(view.canCancel).toBe(false)
		expect(view.cancelBanner).toBeNull()
	})
})

describe('adminStatusOptions — карта + гвард кухни одним предикатом (Q18)', () => {
	it('неоплаченный онлайн: только живой отказ (gated)', () => {
		const { options, gated } = adminStatusOptions({
			status: 'created',
			fulfillment: 'delivery',
			paymentMethod: 'online',
			paymentStatus: 'pending',
		})
		expect(gated).toBe(true)
		expect(options).toEqual(['cancelled_by_vendor'])
	})

	it('оплаченный/наличка: полная карта статусов', () => {
		const { options, gated } = adminStatusOptions({
			status: 'created',
			fulfillment: 'delivery',
			paymentMethod: 'on_receipt',
			paymentStatus: 'pending',
		})
		expect(gated).toBe(false)
		expect(options).toEqual(['preparing', 'cancelled_by_vendor'])

		const pickup = adminStatusOptions({
			status: 'ready',
			fulfillment: 'мусор', // text-колонка: fulfillmentOf → delivery (дефолт ветки)
			paymentMethod: 'online',
			paymentStatus: 'paid',
		})
		expect(pickup.options).toEqual(['in_delivery', 'cancelled_by_vendor'])
	})

	it('терминальный — опций нет', () => {
		const { options } = adminStatusOptions({
			status: 'delivered',
			fulfillment: 'delivery',
			paymentMethod: 'online',
			paymentStatus: 'paid',
		})
		expect(options).toEqual([])
	})
})

describe('adminPaymentBadge — включая чинку refunding (было лживое «Ожидает»)', () => {
	it('все четыре состояния', () => {
		expect(adminPaymentBadge('paid')).toEqual({ label: 'Оплачен', tone: 'success' })
		expect(adminPaymentBadge('pending')).toEqual({ label: 'Ожидает', tone: 'muted' })
		expect(adminPaymentBadge('refunded')).toEqual({ label: 'Возврат выполнен', tone: 'success' })
		expect(adminPaymentBadge('refunding')).toEqual({
			label: 'Возврат выполняется',
			tone: 'success',
		})
	})
})
