import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import type { CategoryOption } from '@/queries/categories'
import { EditProductForm } from './edit-product-form'
import type { FormProduct, FormProductOption } from './product-form-fields'

/**
 * Форма редактирования товара: prefill из initial, фото — немедленная загрузка
 * в MinIO, delete-диалог. Actions updateProduct/deleteProduct/
 * uploadProductImage/removeProductImage замоканы алиасами (.storybook/mocks/*).
 * imageSrc=null — next/image remote в iframe не конфигурим.
 */
const meta = {
	title: 'Admin/EditProductForm',
	component: EditProductForm,
	args: {
		id: '11111111-1111-1111-1111-111111111111',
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
		imageSrc: null,
	},
} satisfies Meta<typeof EditProductForm>
export default meta
type Story = StoryObj<typeof meta>

/** Редактирование: префилл Маргариты + delete-кнопка + поле фото («Фото нет») */
export const Edit: Story = {
	args: {
		initial: {
			name: 'Маргарита',
			description: 'Классика на томатном соусе',
			price: 59000,
			type: 'single',
			emoji: '🍕',
			categoryId: 1,
			isActive: true,
			components: [],
		} satisfies FormProduct,
	},
}

/** Сет-состав: fieldset useFieldArray с 2 позициями (Select товара + Counter qty) */
export const SetComposition: Story = {
	args: {
		initial: {
			name: 'Шаурма для двоих',
			description: 'Сет из двух шаурм и напитка',
			price: 69000,
			type: 'set',
			emoji: '🌯',
			categoryId: 3,
			isActive: true,
			components: [
				{ productId: '44444444-4444-4444-4444-444444444444', qty: 2 },
				{ productId: '55555555-5555-5555-5555-555555555555', qty: 1 },
			],
		} satisfies FormProduct,
	},
}
