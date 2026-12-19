'use client'

import { cn } from 'cn'
import { useId } from 'react'

export function FieldMessage({
	id: idProp,
	error,
	text,
}: {
	// явный id — когда слот упомянут в aria-describedby контрола; иначе useId
	id?: string
	error?: boolean | null
	text?: string
}) {
	const autoId = useId()
	const id = idProp ?? autoId
	if (text == null) return null
	return (
		<p id={id} className={cn('text-sm', error ? 'text-destructive' : 'text-muted-foreground')}>
			{text}
		</p>
	)
}
