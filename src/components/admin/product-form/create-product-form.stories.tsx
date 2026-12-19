import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import type { CategoryOption } from '@/queries/categories'
import { CreateProductForm } from './create-product-form'
import type { FormProductOption } from './product-form-fields'

/**
 * Форма создания товара: пустые дефолты, фото в hold-режиме — файл держится
 * до сабмита и льётся в MinIO сразу после createProduct (по id из ответа).
 * Actions createProduct/uploadProductImage замоканы алиасами (.storybook/mocks/*).
 */
const meta = {
	title: 'Admin/CreateProductForm',
	component: CreateProductForm,
	args: {
		categories: [
			{ id: 1, name: 'Пицца' },
			{ id: 2, name: 'Шаурма' },
			{ id: 3, name: 'Сеты' },
		] satisfies CategoryOption[],
		productOptions: [
			{ id: '11111111-1111-1111-1111-111111111111', name: 'Маргарита' },
			{ id: '44444444-4444-4444-4444-444444444444', name: 'Классическая' },
			{ id: '55555555-5555-5555-5555-555555555555', name: 'Кола 0.5' },
		] satisfies FormProductOption[],
	},
} satisfies Meta<typeof CreateProductForm>
export default meta
type Story = StoryObj<typeof meta>

/** Создание: пустые дефолты, emoji-заглушка 🍽️, фото в hold-режиме */
export const Create: Story = {}
