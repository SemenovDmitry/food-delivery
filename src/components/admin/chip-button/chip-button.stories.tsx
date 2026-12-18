import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { fn } from 'storybook/test'
import { ChipButton } from './chip-button'

/**
 * Чип-фильтр списков: всегда button, контент — children (строка или узел),
 * навигацию создаёт владелец колбэка (server action или router.push — для
 * компонента неразличимо). Активный чип помечен aria-current.
 */
const meta = {
	title: 'Admin/ChipButton',
	component: ChipButton,
} satisfies Meta<typeof ChipButton>
export default meta
type Story = StoryObj<typeof meta>

export const Active: Story = {
	args: { children: 'Пицца', active: true, onClick: fn() },
}

export const Inactive: Story = {
	args: { children: 'Готовится', active: false, onClick: fn() },
}
