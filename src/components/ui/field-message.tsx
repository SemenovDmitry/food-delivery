import { cn } from 'cn'

type FieldMessageProps = {
	id?: string
	error?: boolean | null
	text?: string
}

export function FieldMessage({ id, error, text }: FieldMessageProps) {
	if (text == null) return null
	return (
		<p id={id} className={cn('text-sm', error ? 'text-destructive' : 'text-muted-foreground')}>
			{text}
		</p>
	)
}
