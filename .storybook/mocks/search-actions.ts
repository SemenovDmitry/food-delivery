/**
 * Мок server actions поиска для Storybook: настоящий модуль — 'use server' с
 * drizzle-цепочкой, в браузере стори-iframe он неподняем; Vite-алиас в main.ts
 * подставляет этот файл. Сигнатуры контролируются typeof — расхождение
 * с прод-модулем ловит tsc.
 */
import type * as SearchActions from '@/lib/actions/search'

/** Фикстура на каждый ввод — выпадающий список поиска в стори живой */
export const getMenuForSearch: typeof SearchActions.getMenuForSearch = async () => ({
	data: [
		{ id: 'sb-cola', name: 'Кола 0.5', price: 9000, categoryName: 'Напитки', emoji: '🥤' },
		{ id: 'sb-margarita', name: 'Маргарита', price: 59000, categoryName: 'Пицца', emoji: '🍕' },
	],
	error: null,
})
