import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { PaymentBadge } from './payment-badge'

/**
 * Бейдж оплаты в /admin/orders (read-only — переворот делает webhook этапа 9;
 * refund — этап 14). Правила метки/тона — adminPaymentBadge (этап 18).
 */
const meta = {
	title: 'Admin/PaymentBadge',
	component: PaymentBadge,
} satisfies Meta<typeof PaymentBadge>
export default meta
type Story = StoryObj<typeof meta>

/** Оплачен — success-тон */
export const Paid: Story = { args: { paymentStatus: 'paid' } }

/** Ожидает оплаты — нейтральный outline */
export const Pending: Story = { args: { paymentStatus: 'pending' } }

/** Возврат выполняется (этап 14 — больше не лживое «Ожидает») */
export const Refunding: Story = { args: { paymentStatus: 'refunding' } }

/** Возврат выполнен */
export const Refunded: Story = { args: { paymentStatus: 'refunded' } }
