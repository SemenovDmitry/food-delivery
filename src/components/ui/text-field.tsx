import { cn } from 'cn'
import type { UseFormRegisterReturn } from 'react-hook-form'
import { Input, type InputProps } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type TextFieldProps = InputProps & {
	label: string
	id: string
	// опционален: без формы поле управляется нативными value/onChange/defaultValue
	registration?: UseFormRegisterReturn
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
	return (
		<div className='flex flex-col gap-1.5'>
			<Label htmlFor={id}>{label}</Label>
			<Input
				id={id}
				aria-invalid={error ? true : undefined}
				aria-describedby={error ? `${id}-message` : undefined}
				{...(registration ?? {})}
				{...inputProps}
			/>
			<HelperMessage
				id={`${id}-message`}
				error={Boolean(error)}
				text={error?.message ?? helperText}
			/>
		</div>
	)
}

function HelperMessage({ id, error, text }: { id: string; error: boolean; text?: string }) {
	if (text == null) return null
	return (
		<p id={id} className={cn('text-sm', error ? 'text-destructive' : 'text-muted-foreground')}>
			{text}
		</p>
	)
}
