'use client'

import type { Control } from 'react-hook-form'
import { Controller, useFieldArray, useFormState, useWatch } from 'react-hook-form'
import { Counter } from '@/components/shop/counter'
import { Button } from '@/components/ui/button'
import { FieldMessage } from '@/components/ui/field-message'
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from '@/components/ui/select'
import type { ProductFormInput } from '@/lib/schemas/product'
import type { FormProductOption } from './product-form-fields'

type SetComponentsFieldProps = {
	control: Control<ProductFormInput>
	productOptions: FormProductOption[]
}

export function SetComponentsField({ control, productOptions }: SetComponentsFieldProps) {
	const { fields, append, remove, update } = useFieldArray({ control, name: 'components' })
	const watchedComponents = useWatch({ control, name: 'components' })
	const { errors } = useFormState({ control, name: 'components' })
	const componentsError =
		errors.components?.root?.message ??
		(errors.components as { message?: string } | undefined)?.message

	return (
		<fieldset className='space-y-2 rounded-lg border p-4'>
			<legend className='px-1 text-sm font-medium'>Состав сета</legend>
			{fields.length === 0 && <p className='text-sm text-muted-foreground'>Позиций пока нет</p>}
			{fields.map((field, index) => (
				<div key={field.id} className='flex flex-wrap items-center gap-2'>
					<div className='min-w-52 flex-1'>
						<Controller
							control={control}
							name={`components.${index}.productId`}
							render={({ field: selectField }) => (
								<Select value={selectField.value} onValueChange={selectField.onChange}>
									<SelectTrigger size='sm' aria-label={`Товар позиции ${index + 1}`}>
										<SelectValue placeholder='Выберите товар' />
									</SelectTrigger>
									<SelectContent>
										{productOptions.map((option) => (
											<SelectItem key={option.id} value={option.id}>
												{option.name}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							)}
						/>
					</div>
					<Controller
						control={control}
						name={`components.${index}.qty`}
						render={({ field: qtyField }) => {
							const qty = Number(qtyField.value) || 1
							return (
								<Counter
									size='sm'
									value={qty}
									min={1}
									max={20}
									decreaseLabel={`Убрать одну единицу позиции ${index + 1}`}
									increaseLabel={`Добавить одну единицу позиции ${index + 1}`}
									onDecrease={() =>
										update(index, {
											productId: watchedComponents[index]?.productId ?? '',
											qty: Math.max(1, qty - 1),
										})
									}
									onIncrease={() =>
										update(index, {
											productId: watchedComponents[index]?.productId ?? '',
											qty: Math.min(20, qty + 1),
										})
									}
								/>
							)
						}}
					/>
					<Button
						type='button'
						variant='ghost'
						size='sm'
						onClick={() => remove(index)}
						aria-label={`Убрать позицию ${index + 1}`}
					>
						✕
					</Button>
				</div>
			))}
			<Button
				type='button'
				variant='outline'
				size='sm'
				onClick={() => append({ productId: '', qty: 1 })}
			>
				Добавить позицию
			</Button>
			<FieldMessage error={componentsError != null} text={componentsError ?? undefined} />
		</fieldset>
	)
}
