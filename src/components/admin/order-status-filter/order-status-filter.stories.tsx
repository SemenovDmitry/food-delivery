import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { fn } from 'storybook/test'
import { OrderStatusFilter } from './order-status-filter'

/**
 * Фильтры заказов по статусам (этап 5, Q10): глупый рендер — активный статус
 * пропсом (серверная правда), выбор отдаёт наверх через onStatusChange
 * (владелец — OrdersContent; под паттерном А колбэк — server action).
 */
const meta = {
	title: 'Admin/OrderStatusFilter',
	component: OrderStatusFilter,
} satisfies Meta<typeof OrderStatusFilter>
export default meta
type Story = StoryObj<typeof meta>

/** Активна группа «Все» */
export const AllActive: Story = {
	args: { status: 'all', onStatusChange: fn() },
}

/** Активен статус «Готовится» */
export const PreparingActive: Story = {
	args: { status: 'preparing', onStatusChange: fn() },
}
