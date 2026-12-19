import { cn } from 'cn'

export function FieldMessage({
	id,
	error,
	text,
}: {
	// id — только если слот упомянут в aria-describedby контрола; иначе не нужен
	id?: string
	error?: boolean | null
	text?: string
}) {
	if (text == null) return null
	return (
		<p id={id} className={cn('text-sm', error ? 'text-destructive' : 'text-muted-foreground')}>
			{text}
		</p>
	)
}
