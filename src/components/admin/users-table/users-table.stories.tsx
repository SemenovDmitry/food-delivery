import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import type { AdminUserRow } from '@/queries/users'
import { UsersTable } from './users-table'

/**
 * Таблица пользователей (этап 5, Q12/Q24): ban/unban/archiveUser/restoreUser
 * замоканы алиасами (.storybook/mocks/users-actions — успех). Строки: self-ряд
 * (кнопки disabled — self-guard), забаненный (бейдж + «Разблокировать»),
 * архивный ряд — только «Восстановить» (сюжет Archived). Диалог архивации —
 * интеракция; действия живьём покрыты приёмкой этапа 5 и браузером.
 */
const meta = {
	title: 'Admin/UsersTable',
	component: UsersTable,
	args: { currentUserId: 'user-admin' },
} satisfies Meta<typeof UsersTable>
export default meta
type Story = StoryObj<typeof meta>

/** 4 строки: admin (self, кнопки disabled), manager, клиент (заблокирован), клиент */
export const Table: Story = {
	args: {
		rows: [
			{
				id: 'user-admin',
				name: 'Админ',
				email: 'admin@food.local',
				role: 'admin',
				phoneNumber: '+7 999 000-00-01',
				createdAt: new Date('2026-01-01T00:00:00Z'),
				bannedAt: null,
				deletedAt: null,
				orderCount: 0,
			},
			{
				id: 'user-manager',
				name: 'Менеджер',
				email: 'manager@food.local',
				role: 'manager',
				phoneNumber: '+7 999 000-00-02',
				createdAt: new Date('2026-01-01T00:00:00Z'),
				bannedAt: null,
				deletedAt: null,
				orderCount: 0,
			},
			{
				id: 'user-banned',
				name: 'Бунтарский Клиент',
				email: 'banned@food.local',
				role: 'customer',
				phoneNumber: '+7 999 555-00-01',
				createdAt: new Date('2026-03-15T12:00:00Z'),
				bannedAt: new Date('2026-11-01T10:00:00Z'),
				deletedAt: null,
				orderCount: 7,
			},
			{
				id: 'user-client',
				name: 'Клиент',
				email: 'client@food.local',
				role: 'customer',
				phoneNumber: '+7 999 000-00-03',
				createdAt: new Date('2026-01-02T00:00:00Z'),
				bannedAt: null,
				deletedAt: null,
				orderCount: 12,
			},
		] satisfies AdminUserRow[],
	},
}

/** Архивный список: только «Восстановить» (заблокированный в архиве — без бан-действий) */
export const Archived: Story = {
	args: {
		rows: [
			{
				id: 'user-archived',
				name: 'Архивный Клиент',
				email: 'archived@food.local',
				role: 'customer',
				phoneNumber: '+7 999 777-00-01',
				createdAt: new Date('2026-02-10T00:00:00Z'),
				bannedAt: null,
				deletedAt: new Date('2026-12-01T09:00:00Z'),
				orderCount: 2,
			},
			{
				id: 'user-archived-banned',
				name: 'Архив с блокировкой',
				email: 'archived-banned@food.local',
				role: 'customer',
				phoneNumber: '+7 999 777-00-02',
				createdAt: new Date('2026-02-11T00:00:00Z'),
				bannedAt: new Date('2026-11-20T10:00:00Z'),
				deletedAt: new Date('2026-12-05T09:00:00Z'),
				orderCount: 1,
			},
		] satisfies AdminUserRow[],
	},
}

/** Пустой результат поиска */
export const Empty: Story = { args: { rows: [] } }
