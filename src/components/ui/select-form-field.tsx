'use client'

import { type Control, Controller, type FieldValues, type Path } from 'react-hook-form'
import { SelectField } from '@/components/ui/select-field'

type FormSelectFieldProps<TFieldValues extends FieldValues> = {
	label: string
	id?: string
	options: { value: string; label: string }[]
	placeholder?: string
	helperText?: string
	// onChange отдаёт сырую строку — число/дату доводит coerce в схеме формы
	control: Control<TFieldValues>
	name: Path<TFieldValues>
}

export function FormSelectField<TFieldValues extends FieldValues>({
	label,
	id,
	options,
	placeholder,
	helperText,
	control,
	name,
}: FormSelectFieldProps<TFieldValues>) {
	return (
		<Controller
			control={control}
			name={name}
			render={({ field, fieldState }) => (
				<SelectField
					label={label}
					id={id}
					options={options}
					placeholder={placeholder}
					helperText={helperText}
					value={field.value != null && field.value !== '' ? String(field.value) : ''}
					onValueChange={(v) => field.onChange(v)}
					error={fieldState.error}
				/>
			)}
		/>
	)
}
