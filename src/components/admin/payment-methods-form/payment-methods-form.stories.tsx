import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { PaymentMethodsForm } from './payment-methods-form'

/**
 * Тумблеры провайдеров оплаты (этап 9, Q14/Q20): setPaymentMethodActive
 * замокан алиасом (.storybook/mocks/payments-actions — успех); выключение
 * последнего активного — toast.warning, интеракция. Канон сидера — оба
 * активны.
 */
const meta = {
	title: 'Admin/PaymentMethodsForm',
	component: PaymentMethodsForm,
} satisfies Meta<typeof PaymentMethodsForm>
export default meta
type Story = StoryObj<typeof meta>

/** Сбер + UnionPay активны («Доступен в чекауте») — строки как из paymentMethodRepository.listAll */
export const Providers: Story = {
	args: {
		providers: [
			{
				id: 'aaaaaaaa-0000-0000-0000-000000000001',
				code: 'sber',
				label: 'Сбер',
				isActive: true,
				position: 0,
				createdAt: new Date('2026-11-16T22:16:00Z'),
			},
			{
				id: 'aaaaaaaa-0000-0000-0000-000000000002',
				code: 'unionpay',
				label: 'UnionPay',
				isActive: true,
				position: 1,
				createdAt: new Date('2026-11-16T22:16:00Z'),
			},
		],
	},
}
