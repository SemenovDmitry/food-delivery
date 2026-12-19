import { cn } from 'cn'

/** Один слот под контролом по принципу helperText из Material UI: ошибка краснит и перекрывает подсказку */
export function FieldMessage({ id, error, text }: { id: string; error: boolean; text?: string }) {
	if (text == null) return null
	return (
		<p id={id} className={cn('text-sm', error ? 'text-destructive' : 'text-muted-foreground')}>
			{text}
		</p>
	)
}
