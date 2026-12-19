import type { ComponentProps } from 'react'
import type { UseFormRegisterReturn } from 'react-hook-form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type TextFieldProps = ComponentProps<'input'> & {
	label: string
	id: string
	registration: UseFormRegisterReturn
	// структурный минимум, не FieldError: у coerce-полей (z.input = unknown) RHF
	// даёт Merge<FieldError, FieldErrorsImpl<…>>, не присваиваемый листовому типу
	error?: { message?: string }
}

export function TextField({ label, id, registration, error, ...inputProps }: TextFieldProps) {
	return (
		<div className='flex flex-col gap-1.5'>
			<Label htmlFor={id}>{label}</Label>
			<Input
				id={id}
				aria-invalid={error ? true : undefined}
				aria-describedby={error ? `${id}-error` : undefined}
				{...registration}
				{...inputProps}
			/>
			<FieldMessage id={`${id}-error`} error={error} />
		</div>
	)
}

function FieldMessage({ id, error }: { id: string; error?: { message?: string } }) {
	if (!error?.message) return null
	return (
		<p id={id} className='text-sm text-destructive'>
			{error.message}
		</p>
	)
}
