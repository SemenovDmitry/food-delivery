'use client'

import type { Control, DefaultValues, UseFormRegister } from 'react-hook-form'
import { Controller, useFormState, useWatch } from 'react-hook-form'
import { SelectField } from '@/components/ui/select-field'
import { SwitchField } from '@/components/ui/switch-field'
import { TextAreaField } from '@/components/ui/text-area-field'
import { TextField } from '@/components/ui/text-field'
import type { ProductType } from '@/lib/constants'
import { kopecksToRubles } from '@/lib/format'
import type { ProductFormInput } from '@/lib/schemas/product'
import type { CategoryOption } from '@/queries/categories'
import { SetComponentsField } from './set-components-field'

export type FormProductOption = { id: string; name: string }
export type FormProduct = {
	name: string
	description: string | null
	price: number // копейки
	type: ProductType
	emoji: string
	categoryId: number
	isActive: boolean
	components: { productId: string; qty: number }[]
}

export function prepareInitialValues(
	product?: FormProduct | null,
): DefaultValues<ProductFormInput> {
	return {
		name: product?.name ?? '',
		description: product?.description ?? '',
		priceRubles: product ? kopecksToRubles(product.price) : ('' as unknown as number),
		type: product?.type ?? 'single',
		emoji: product?.emoji ?? '🍽️',
		categoryId: product?.categoryId ?? ('' as unknown as number),
		isActive: product?.isActive ?? true,
		components: product?.components ?? [],
	}
}

type ProductFormFieldsProps = {
	control: Control<ProductFormInput>
	register: UseFormRegister<ProductFormInput>
	categories: CategoryOption[]
	productOptions: FormProductOption[]
}

export function ProductFormFields({
	control,
	register,
	categories,
	productOptions,
}: ProductFormFieldsProps) {
	const { errors } = useFormState({ control })
	const productType = useWatch({ control, name: 'type' })
	const categoryOptions = categories.map((category) => ({
		value: String(category.id),
		label: category.name,
	}))

	return (
		<>
			<div className='grid gap-5 sm:grid-cols-2'>
				<Controller
					control={control}
					name='name'
					render={({ field, fieldState }) => (
						<TextField label='Название' {...field} error={fieldState.error} />
					)}
				/>
				<Controller
					control={control}
					name='priceRubles'
					render={({ field, fieldState }) => (
						<TextField
							label='Цена, ₽'
							type='number'
							step='0.01'
							min='1'
							inputMode='decimal'
							value={field.value == null ? '' : String(field.value)}
							onChange={field.onChange}
							onBlur={field.onBlur}
							ref={field.ref}
							error={fieldState.error}
						/>
					)}
				/>
				<Controller
					control={control}
					name='categoryId'
					render={({ field, fieldState }) => (
						<SelectField
							label='Категория'
							placeholder='Выберите категорию'
							options={categoryOptions}
							value={field.value == null ? undefined : String(field.value)}
							onValueChange={field.onChange}
							error={fieldState.error}
						/>
					)}
				/>
				<Controller
					control={control}
					name='type'
					render={({ field }) => (
						<SelectField
							label='Тип'
							value={field.value}
							onValueChange={field.onChange}
							options={[
								{ value: 'single', label: 'Одиночный товар' },
								{ value: 'set', label: 'Сет' },
							]}
						/>
					)}
				/>
				<Controller
					control={control}
					name='emoji'
					render={({ field, fieldState }) => (
						<TextField
							label='Emoji-фолбэк'
							className='w-24 text-lg'
							{...field}
							error={fieldState.error}
						/>
					)}
				/>
				<Controller
					control={control}
					name='isActive'
					render={({ field }) => (
						<SwitchField
							label='Показывать в каталоге'
							className='pt-6'
							checked={field.value}
							onCheckedChange={field.onChange}
						/>
					)}
				/>
			</div>

			<TextAreaField
				label='Описание'
				registration={register('description')}
				error={errors.description}
			/>

			{productType === 'set' && (
				<SetComponentsField control={control} productOptions={productOptions} />
			)}
		</>
	)
}
