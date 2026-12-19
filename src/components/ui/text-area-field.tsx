'use client'

import { type ComponentProps, useId } from 'react'
import type { UseFormRegisterReturn } from 'react-hook-form'
import { FieldMessage } from '@/components/ui/field-message'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

type TextAreaFieldProps = ComponentProps<'textarea'> & {
	label: string
	// явный id — стабильный якорь для e2e/DOM; не задан → useId (уникальность гарантирована)
	id?: string
	registration?: UseFormRegisterReturn
	helperText?: string
	// структурный минимум, не FieldError: у coerce-полей (z.input = unknown) RHF
	// даёт Merge<FieldError, FieldErrorsImpl<…>>, не присваиваемый листовому типу
	error?: { message?: string }
}

export function TextAreaField({
	label,
	id: idProp,
	registration,
	error,
	helperText,
	rows = 2,
	className,
	...textareaProps
}: TextAreaFieldProps) {
	const autoId = useId()
	const id = idProp ?? autoId
	return (
		<div className='flex flex-col gap-1.5'>
			<Label htmlFor={id}>{label}</Label>
			<Textarea
				id={id}
				rows={rows}
				className={className}
				aria-invalid={error ? true : undefined}
				aria-describedby={error ? `${id}-message` : undefined}
				{...(registration ?? {})}
				{...textareaProps}
			/>
			<FieldMessage
				id={`${id}-message`}
				error={Boolean(error)}
				text={error?.message ?? helperText}
			/>
		</div>
	)
}
