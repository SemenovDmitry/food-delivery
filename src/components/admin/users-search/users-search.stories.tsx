import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { UsersSearch } from './users-search'

/**
 * Строка поиска списка пользователей: серверный фильтр через ?q=, навигация —
 * replace с дебаунсом 500 мс (useDebounce), поэтому сторя — только статичный
 * ввод; набор текста не сторифицируется (e2e-территория).
 */
const meta = {
	title: 'Admin/UsersSearch',
	component: UsersSearch,
} satisfies Meta<typeof UsersSearch>
export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = {
	args: { q: '', perPage: 25, archived: false },
}

export const WithQuery: Story = {
	args: { q: 'food.local', perPage: 25, archived: false },
}

export const InArchive: Story = {
	args: { q: '', perPage: 25, archived: true },
}
