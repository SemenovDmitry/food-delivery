import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { fn } from 'storybook/test'
import { Paginator } from './paginator'

/**
 * Пагинатор списков админки (этап 5, Q19; унификация 2026-12-18): глупый
 * рендер, переходы — onPageChange колбэк (владелец стейта — ListFooter, его
 * router.push видит мок-роутер preview как [sb-router] push в консоли).
 */
const meta = {
	title: 'Admin/Paginator',
	component: Paginator,
} satisfies Meta<typeof Paginator>
export default meta
type Story = StoryObj<typeof meta>

/** Середина списка: окно 7 номеров, обе стрелки живые */
export const Middle: Story = {
	args: { page: 4, totalPages: 12, total: 120, onPageChange: fn() },
}

/** Первая страница: «Назад» отключена, окно обрезано слева */
export const FirstPage: Story = {
	args: { page: 1, totalPages: 3, total: 30, onPageChange: fn() },
}

/** Единственная страница: обе стрелки отключены, один номер */
export const SinglePage: Story = {
	args: { page: 1, totalPages: 1, total: 5, onPageChange: fn() },
}
