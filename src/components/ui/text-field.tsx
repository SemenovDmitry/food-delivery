import { cn } from 'cn'
import type { ComponentProps } from 'react'
import type { UseFormRegisterReturn } from 'react-hook-form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type TextFieldProps = ComponentProps<'input'> & {
	label: string
	id: string
	registration: UseFormRegisterReturn
	/** нейтральная подсказка под инпутом; ошибка RHF перекрывает её */
	helperText?: string
	// структурный минимум, не FieldError: у coerce-полей (z.input = unknown) RHF
	// даёт Merge<FieldError, FieldErrorsImpl<…>>, не присваиваемый листовому типу
	error?: { message?: string }
}

export function TextField({
	label,
	id,
	registration,
	error,
	helperText,
	...inputProps
}: TextFieldProps) {
	const showMessage = error?.message != null || helperText != null
	return (
		<div className='flex flex-col gap-1.5'>
			<Label htmlFor={id}>{label}</Label>
			<Input
				id={id}
				aria-invalid={error ? true : undefined}
				aria-describedby={showMessage ? `${id}-message` : undefined}
				{...registration}
				{...inputProps}
			/>
			<FieldMessage id={`${id}-message`} error={error} helperText={helperText} />
		</div>
	)
}

/** Один слот по принципу helperText из Material UI: ошибка краснит и перекрывает подсказку */
function FieldMessage({
	id,
	error,
	helperText,
}: {
	id: string
	error?: { message?: string }
	helperText?: string
}) {
	const message = error?.message ?? helperText
	if (message == null) return null
	return (
		<p
			id={id}
			className={cn(
				'text-sm',
				error?.message != null ? 'text-destructive' : 'text-muted-foreground',
			)}
		>
			{message}
		</p>
	)
}
