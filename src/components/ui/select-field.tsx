'use client'

import { useId } from 'react'
import { FieldMessage } from '@/components/ui/field-message'
import { Label } from '@/components/ui/label'
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from '@/components/ui/select'

type SelectOption = { value: string; label: string }

type SelectFieldProps = {
	label: string
	id?: string
	options: SelectOption[]
	placeholder?: string
	helperText?: string
	value?: string
	onValueChange?: (value: string) => void
	error?: { message?: string }
}

export function SelectField({
	label,
	id: idProp,
	options,
	placeholder,
	helperText,
	value,
	onValueChange,
	error,
}: SelectFieldProps) {
	const autoId = useId()
	const id = idProp ?? autoId
	const message = error?.message ?? helperText

	return (
		<div className='flex flex-col gap-1.5'>
			<Label htmlFor={id}>{label}</Label>
			<Select value={value ?? ''} onValueChange={onValueChange}>
				<SelectTrigger
					id={id}
					className='cursor-pointer'
					aria-invalid={error ? true : undefined}
					aria-describedby={error ? `${id}-message` : undefined}
				>
					<SelectValue placeholder={placeholder} />
				</SelectTrigger>
				<SelectContent position='popper' align='start'>
					{options.map((option) => (
						<SelectItem key={option.value} value={option.value} className='cursor-pointer'>
							{option.label}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
			<FieldMessage id={`${id}-message`} error={error != null} text={message} />
		</div>
	)
}
