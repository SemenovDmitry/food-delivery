'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { TextField } from '@/components/ui/text-field'
import { createCategory, updateCategory } from '@/lib/actions/categories'
import { type CategoryFormValues, categoryFormSchema } from '@/lib/schemas/category'
import type { AdminCategory } from '@/queries/categories'

export function CategoryForm({
	category,
	onDone,
}: {
	category: AdminCategory | null
	onDone: () => void
}) {
	const isEdit = category !== null
	const {
		handleSubmit,
		control,
		formState: { isSubmitting },
	} = useForm<CategoryFormValues>({
		resolver: zodResolver(categoryFormSchema),
		mode: 'onTouched',
		defaultValues: { name: category?.name ?? '', slug: category?.slug ?? '' },
	})

	async function onSubmit(values: CategoryFormValues) {
		const result = category
			? await updateCategory(category.id, values)
			: await createCategory(values)
		if (result.data === null) {
			toast.error(result.error)
			return
		}
		toast.success(isEdit ? 'Категория обновлена' : 'Категория создана')
		onDone()
	}

	return (
		<form onSubmit={handleSubmit(onSubmit)} className='space-y-4' noValidate>
			<Controller
				control={control}
				name='name'
				render={({ field, fieldState }) => (
					<TextField label='Название' placeholder='Пицца' {...field} error={fieldState.error} />
				)}
			/>
			<Controller
				control={control}
				name='slug'
				render={({ field, fieldState }) => (
					<TextField
						label='slug'
						placeholder='pizza'
						className='font-mono'
						{...field}
						error={fieldState.error}
					/>
				)}
			/>
			<div className='flex justify-end gap-2'>
				<Button type='button' variant='outline' onClick={onDone}>
					Отмена
				</Button>
				<Button type='submit' disabled={isSubmitting}>
					{isEdit ? 'Сохранить' : 'Создать'}
				</Button>
			</div>
		</form>
	)
}
