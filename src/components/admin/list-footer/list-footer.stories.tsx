import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { ListFooter } from './list-footer'

/**
 * Нижняя строка списка админкки: владелец URL-стейта пагинации (хук
 * use-url-search-params — переходы видит мок-роутер preview как [sb-router]
 * push в консоли). Дети глупые: Paginator/PerPageSelect — только дисплей и
 * колбэки.
 */
const meta = {
	title: 'Admin/ListFooter',
	component: ListFooter,
} satisfies Meta<typeof ListFooter>
export default meta
type Story = StoryObj<typeof meta>

/** Середина списка (120 / 10 → 12 страниц): пагинатор живой, селектор на 10 */
export const Middle: Story = {
	args: { page: 4, total: 120, perPage: 10 },
}

/** Единственная страница (5 / 25 → 1): стрелки отключены */
export const SinglePage: Story = {
	args: { page: 1, total: 5, perPage: 25 },
}
