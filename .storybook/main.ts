import { fileURLToPath } from 'node:url'
import type { StorybookConfig } from '@storybook/nextjs-vite'
import tailwindcss from '@tailwindcss/vite'

/**
 * Storybook 10 + nextjs-vite (этап 13, тикет 01, Q7): единственный актуальный
 * фреймворк для Next 16 (webpack-вариант legacy). Tailwind v4 — нативный
 * vite-плагин, globals.css подключается в preview. Стори — ко-локация
 * `*.stories.tsx` рядом с компонентами (Q12).
 */
const config: StorybookConfig = {
	framework: '@storybook/nextjs-vite',
	stories: ['../src/**/*.stories.@(ts|tsx)'],
	// SB 9/10: essentials discontinued — controls/toolbars/viewport в ядре; a11y отдельно
	addons: ['@storybook/addon-a11y'],
	viteFinal: async (vite) => {
		vite.plugins = vite.plugins ?? []
		vite.plugins.push(tailwindcss())
		// styled-jsx/style (зависимость next-чанка) — предупреждение optimizeDeps
		vite.optimizeDeps = vite.optimizeDeps ?? {}
		vite.optimizeDeps.include = [...(vite.optimizeDeps.include ?? []), 'styled-jsx/style']
		// 'use server' модули тянут drizzle/env — в браузере стори-iframe
		// неподняемы; компоненты не трогаем (нулевые правки прод-кода),
		// моки подставляются алиасами, сигнатуры контролирует tsc
		vite.resolve = vite.resolve ?? {}
		vite.resolve.alias = [
			...(Array.isArray(vite.resolve.alias) ? vite.resolve.alias : []),
			{
				find: '@/lib/actions/cart',
				replacement: fileURLToPath(new URL('./mocks/cart-actions.ts', import.meta.url)),
			},
			{
				find: '@/lib/actions/orders',
				replacement: fileURLToPath(new URL('./mocks/order-actions.ts', import.meta.url)),
			},
			{
				find: '@/lib/actions/auth',
				replacement: fileURLToPath(new URL('./mocks/auth-actions.ts', import.meta.url)),
			},
			{
				find: '@/lib/actions/categories',
				replacement: fileURLToPath(new URL('./mocks/categories-actions.ts', import.meta.url)),
			},
			{
				find: '@/lib/actions/products',
				replacement: fileURLToPath(new URL('./mocks/products-actions.ts', import.meta.url)),
			},
			{
				find: '@/lib/actions/images',
				replacement: fileURLToPath(new URL('./mocks/images-actions.ts', import.meta.url)),
			},
			{
				find: '@/lib/actions/promotions',
				replacement: fileURLToPath(new URL('./mocks/promotions-actions.ts', import.meta.url)),
			},
			{
				find: '@/lib/actions/users',
				replacement: fileURLToPath(new URL('./mocks/users-actions.ts', import.meta.url)),
			},
			{
				find: '@/lib/actions/settings',
				replacement: fileURLToPath(new URL('./mocks/settings-actions.ts', import.meta.url)),
			},
			{
				find: '@/lib/actions/payments',
				replacement: fileURLToPath(new URL('./mocks/payments-actions.ts', import.meta.url)),
			},
			{
				find: '@/lib/actions/search',
				replacement: fileURLToPath(new URL('./mocks/search-actions.ts', import.meta.url)),
			},
			{
				find: '@/lib/auth-client',
				replacement: fileURLToPath(new URL('./mocks/auth-client.ts', import.meta.url)),
			},
		]
		return vite
	},
}

export default config
