import { describe, expect, it } from 'vitest'
import { ORDER_STATUSES } from '@/db/schema'
import {
	ACTIVE_STATUSES,
	CANCELLABLE_STATUSES,
	cancellableFor,
	cancelPath,
	fulfillmentOf,
	isOrderStatus,
	isTerminalStatus,
	nextStatuses,
	STATUS_LABELS,
	TERMINAL_STATUSES,
} from './order-timeline'

describe('константы жизненного цикла', () => {
	it('ACTIVE — до терминала', () => {
		expect(ACTIVE_STATUSES).toEqual(['created', 'preparing', 'ready', 'in_delivery'])
	})

	it('TERMINAL — все 5 исходов (вкл. cancelled_by_timeout этапа 9)', () => {
		expect(TERMINAL_STATUSES).toEqual([
			'delivered',
			'picked_up',
			'cancelled_by_customer',
			'cancelled_by_vendor',
			'cancelled_by_timeout',
		])
	})

	it('CANCELLABLE — пока кухня не закончила', () => {
		expect(CANCELLABLE_STATUSES).toEqual(['created', 'preparing'])
	})
})

describe('isOrderStatus / isTerminalStatus', () => {
	it('валидные статусы проходят, кривое значение из БД — нет (ревью S7)', () => {
		expect(isOrderStatus('ready')).toBe(true)
		expect(isOrderStatus('cancelled_by_timeout')).toBe(true)
		expect(isOrderStatus('несуществующий')).toBe(false)
		expect(isOrderStatus('')).toBe(false)
	})

	it('терминальный — поллинг замолкает', () => {
		expect(isTerminalStatus('delivered')).toBe(true)
		expect(isTerminalStatus('cancelled_by_timeout')).toBe(true)
		expect(isTerminalStatus('created')).toBe(false)
		expect(isTerminalStatus('несуществующий')).toBe(false)
	})
})

describe('fulfillmentOf', () => {
	it('ветка по значению, кривое значение → delivery (дефолт)', () => {
		expect(fulfillmentOf('pickup')).toBe('pickup')
		expect(fulfillmentOf('delivery')).toBe('delivery')
		expect(fulfillmentOf('мусор')).toBe('delivery')
	})
})

describe('nextStatuses — карта админ-переходов (этап 5, Q3)', () => {
	it('created → preparing | отменён заведением', () => {
		expect(nextStatuses('created', 'delivery')).toEqual(['preparing', 'cancelled_by_vendor'])
		expect(nextStatuses('created', 'pickup')).toEqual(['preparing', 'cancelled_by_vendor'])
	})

	it('preparing → ready | отменён заведением', () => {
		expect(nextStatuses('preparing', 'delivery')).toEqual(['ready', 'cancelled_by_vendor'])
	})

	it('ready ветвится по fulfillment', () => {
		expect(nextStatuses('ready', 'delivery')).toEqual(['in_delivery', 'cancelled_by_vendor'])
		expect(nextStatuses('ready', 'pickup')).toEqual(['picked_up', 'cancelled_by_vendor'])
	})

	it('in_delivery → delivered (без отмены)', () => {
		expect(nextStatuses('in_delivery', 'delivery')).toEqual(['delivered'])
	})

	it('терминальные — вперёд некуда', () => {
		expect(nextStatuses('delivered', 'delivery')).toEqual([])
		expect(nextStatuses('picked_up', 'pickup')).toEqual([])
		expect(nextStatuses('cancelled_by_customer', 'delivery')).toEqual([])
		expect(nextStatuses('cancelled_by_vendor', 'delivery')).toEqual([])
		expect(nextStatuses('cancelled_by_timeout', 'delivery')).toEqual([])
	})
})

describe('cancellableFor — множество отменяемых статусов (этап 15)', () => {
	it('клиент — created|preparing, вендор — плюс ready (карта этапа 5)', () => {
		expect(cancellableFor('customer')).toEqual(['created', 'preparing'])
		expect(cancellableFor('vendor')).toEqual(['created', 'preparing', 'ready'])
	})
})

describe('cancelPath — матрица легальности отмены (этап 15)', () => {
	it('клиент × неоплаченный created/preparing → unpaid', () => {
		expect(cancelPath('customer', 'created', 'on_receipt', 'pending')).toEqual({
			data: 'unpaid',
			error: null,
		})
		expect(cancelPath('customer', 'preparing', 'online', 'pending')).toEqual({
			data: 'unpaid',
			error: null,
		})
	})

	it('клиент × готовый → «Заказ уже в работе» (готовый отменяет только вендор)', () => {
		expect(cancelPath('customer', 'ready', 'on_receipt', 'pending')).toEqual({
			data: null,
			error: 'Заказ уже в работе — отменить нельзя',
		})
	})

	it('клиент × оплаченный онлайн → refund (этап 14, e2e P3-4)', () => {
		expect(cancelPath('customer', 'created', 'online', 'paid')).toEqual({
			data: 'refund',
			error: null,
		})
	})

	it('вендор × оплаченный онлайн на ready → refund (e2e P3-5)', () => {
		expect(cancelPath('vendor', 'ready', 'online', 'paid')).toEqual({
			data: 'refund',
			error: null,
		})
	})

	it('вендор × неоплаченный created → unpaid', () => {
		expect(cancelPath('vendor', 'created', 'online', 'pending')).toEqual({
			data: 'unpaid',
			error: null,
		})
	})

	it('страховка on_receipt+paid: «Оплаченный заказ отменить нельзя» (оба canceller)', () => {
		expect(cancelPath('customer', 'created', 'on_receipt', 'paid')).toEqual({
			data: null,
			error: 'Оплаченный заказ отменить нельзя',
		})
		expect(cancelPath('vendor', 'ready', 'on_receipt', 'paid')).toEqual({
			data: null,
			error: 'Оплаченный заказ отменить нельзя',
		})
	})

	it('терминальные/готовые для вендора — «Недопустимый переход статуса»', () => {
		expect(cancelPath('vendor', 'in_delivery', 'on_receipt', 'pending')).toEqual({
			data: null,
			error: 'Недопустимый переход статуса',
		})
		expect(cancelPath('vendor', 'delivered', 'on_receipt', 'paid')).toEqual({
			data: null,
			error: 'Недопустимый переход статуса',
		})
		expect(cancelPath('vendor', 'cancelled_by_timeout', 'online', 'cancelled')).toEqual({
			data: null,
			error: 'Недопустимый переход статуса',
		})
	})

	it('failed-платёж не мешает отмене (заказ жив, платежа нет)', () => {
		expect(cancelPath('customer', 'created', 'online', 'failed')).toEqual({
			data: 'unpaid',
			error: null,
		})
	})

	it('paymentMethod из text-колонки: мусор ≠ online → ветка on_receipt', () => {
		expect(cancelPath('customer', 'created', 'мусор', 'paid')).toEqual({
			data: null,
			error: 'Оплаченный заказ отменить нельзя',
		})
	})
})

describe('STATUS_LABELS — статус текстом, не только цветом (a11y §7)', () => {
	it('лейбл на каждый статус из ORDER_STATUSES', () => {
		for (const status of ORDER_STATUSES) {
			expect(STATUS_LABELS[status], `нет лейбла для ${status}`).toBeTruthy()
		}
		expect(Object.keys(STATUS_LABELS)).toHaveLength(ORDER_STATUSES.length)
	})
})
