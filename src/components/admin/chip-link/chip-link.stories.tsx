import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { ChipLink } from './chip-link'

/**
 * Сосед ChipButton для фильтров, живущих в URL: ссылка вместо button —
 * состояние адресуемо, навигация работает без JavaScript. Активный чип
 * ведёт на текущий URL и помечен aria-current='page'.
 */
const meta = {
	title: 'Admin/ChipLink',
	component: ChipLink,
} satisfies Meta<typeof ChipLink>
export default meta
type Story = StoryObj<typeof meta>

export const Active: Story = {
	args: { children: 'Пицца', active: true, href: '/admin/products?category=1' },
}

export const Inactive: Story = {
	args: { children: 'Шаурма', active: false, href: '/admin/products' },
}
