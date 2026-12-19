'use client'

import type { FieldError, UseFormRegisterReturn } from 'react-hook-form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FieldError as FieldErrorMessage } from './field-error'

export function ProductNameField({
	register,
	error,
}: {
	register: (name: 'name') => UseFormRegisterReturn
	error?: FieldError
}) {
	return (
		<div className='flex flex-col gap-1.5'>
			<Label htmlFor='product-name'>Название</Label>
			<Input
				id='product-name'
				aria-invalid={error ? true : undefined}
				aria-describedby={error ? 'product-name-error' : undefined}
				{...register('name')}
			/>
			<FieldErrorMessage id='product-name-error' message={error?.message} />
		</div>
	)
}
