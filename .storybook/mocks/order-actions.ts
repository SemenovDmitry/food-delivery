/**
 * Мок server actions заказа для Storybook (этап 13, слайс 2; слайс 3 добавил
 * repeatOrder): заказ создаётся, повтор добавляет позиции. Промо-действия
 * переехали в cart-actions (этап 17 — applyPromoCode/removePromoCode теперь
 * свойства корзины). Сигнатуры — typeof прод-модуля (tsc ловит расхождение).
 */
import type * as OrderActions from '@/lib/actions/orders'

export const createOrder: typeof OrderActions.createOrder = async () => ({
	data: { orderId: '99999999-9999-9999-9999-999999999999', payUrl: null },
	error: null,
})

export const cancelOrder: typeof OrderActions.cancelOrder = async () => ({
	data: { cancelled: true },
	error: null,
})

export const updateOrderStatus: typeof OrderActions.updateOrderStatus = async (
	_orderId,
	status,
) => ({
	data: { status },
	error: null,
})

export const repeatOrder: typeof OrderActions.repeatOrder = async () => ({
	data: { added: 2 },
	error: null,
})
