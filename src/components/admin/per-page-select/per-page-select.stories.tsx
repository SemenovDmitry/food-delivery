import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { fn } from 'storybook/test'
import { PerPageSelect } from './per-page-select'

/**
 * Селектор per-page пагинации (этап 5, Q19/Q27): глупый рендер — дисплеит
 * пропс, выбор отдаёт наверх через onChange (владелец стейта — страница: server actions в её табличном компоненте).
 */
const meta = {
	title: 'Admin/PerPageSelect',
	component: PerPageSelect,
} satisfies Meta<typeof PerPageSelect>
export default meta
type Story = StoryObj<typeof meta>

/** Канон списка: 10 на странице */
export const Default: Story = { args: { perPage: 10, onChange: fn() } }
