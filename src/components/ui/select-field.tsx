'use client'

import { useId } from 'react'
import type { Control, FieldValues, Path } from 'react-hook-form'
import { Controller } from 'react-hook-form'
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

type SelectFieldProps<TFieldValues extends FieldValues> = {
	label: string
	// явный id — стабильный якорь для e2e/DOM; не задан → useId (уникальность гарантирована)
	id?: string
	options: SelectOption[]
	placeholder?: string
	helperText?: string
	// RHF-режим: оба заданы → Controller внутри, ошибка берётся из fieldState;
	// onChange отдаёт сырую строку — число доводит z.coerce в схеме формы
	control?: Control<TFieldValues>
	name?: Path<TFieldValues>
	// без формы: контролируемый Radix Select
	value?: string
	onValueChange?: (value: string) => void
	error?: { message?: string }
}

export function SelectField<TFieldValues extends FieldValues>({
	label,
	id: idProp,
	options,
	placeholder,
	helperText,
	control,
	name,
	value,
	onValueChange,
	error,
}: SelectFieldProps<TFieldValues>) {
	const autoId = useId()
	const id = idProp ?? autoId

	if (control && name) {
		return (
			<Controller
				control={control}
				name={name}
				render={({ field, fieldState }) => {
					const message = fieldState.error?.message ?? helperText
					return (
						<div className='flex flex-col gap-1.5'>
							<Label htmlFor={id}>{label}</Label>
							<SelectBox
								id={id}
								options={options}
								placeholder={placeholder}
								value={field.value != null && field.value !== '' ? String(field.value) : ''}
								onValueChange={(v) => field.onChange(v)}
								invalid={fieldState.error != null}
								describedBy={fieldState.error ? `${id}-message` : undefined}
							/>
							<FieldMessage id={`${id}-message`} error={fieldState.error != null} text={message} />
						</div>
					)
				}}
			/>
		)
	}

	const message = error?.message ?? helperText
	return (
		<div className='flex flex-col gap-1.5'>
			<Label htmlFor={id}>{label}</Label>
			<SelectBox
				id={id}
				options={options}
				placeholder={placeholder}
				value={value ?? ''}
				onValueChange={onValueChange}
				invalid={error != null}
				describedBy={error ? `${id}-message` : undefined}
			/>
			<FieldMessage id={`${id}-message`} error={error != null} text={message} />
		</div>
	)
}

function SelectBox({
	id,
	options,
	placeholder,
	value,
	onValueChange,
	invalid,
	describedBy,
}: {
	id: string
	options: SelectOption[]
	placeholder?: string
	value: string
	onValueChange?: (value: string) => void
	invalid: boolean
	describedBy?: string
}) {
	return (
		<Select value={value} onValueChange={onValueChange}>
			<SelectTrigger
				id={id}
				className='cursor-pointer'
				aria-invalid={invalid ? true : undefined}
				aria-describedby={describedBy}
			>
				<SelectValue placeholder={placeholder} />
			</SelectTrigger>
			{/* popper — поповер под якорем-триггером; item-aligned (дефолт Radix) накрывает поле;
			    align='start' — по левому краю триггера, не по центру */}
			<SelectContent position='popper' align='start'>
				{options.map((option) => (
					<SelectItem key={option.value} value={option.value} className='cursor-pointer'>
						{option.label}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	)
}
