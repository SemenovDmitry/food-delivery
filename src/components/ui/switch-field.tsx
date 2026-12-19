'use client'

import { cn } from 'cn'
import { type ComponentProps, type ReactNode, useId } from 'react'
import { FieldMessage } from '@/components/ui/field-message'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'

type LabelSide = 'left' | 'right' | 'top' | 'bottom'

type SwitchFieldProps = ComponentProps<typeof Switch> & {
	label?: ReactNode
	labelSide?: LabelSide
	helperText?: string
	error?: { message?: string }
	// отступ контейнера (в формах — pt-6 дляbaseline'а с инпутами)
	className?: string
}

// DOM-порядок постоянен (switch → label), сторона меняется направлением флекс-оси
const LABEL_SIDE_LAYOUT: Record<LabelSide, string> = {
	left: 'flex-row-reverse',
	right: 'flex-row',
	top: 'flex-col-reverse',
	bottom: 'flex-col',
}

export function SwitchField({
	label,
	labelSide = 'right',
	helperText,
	error,
	className,
	id: idProp,
	...switchProps
}: SwitchFieldProps) {
	const autoId = useId()
	const id = idProp ?? autoId
	const message = error?.message ?? helperText
	const isColumn = labelSide === 'top' || labelSide === 'bottom'

	return (
		<div className={cn('flex flex-col gap-1.5', className)}>
			<div
				className={cn(
					'flex items-center',
					isColumn ? 'gap-1.5' : 'gap-3',
					LABEL_SIDE_LAYOUT[labelSide],
				)}
			>
				<Switch
					id={id}
					aria-invalid={error ? true : undefined}
					aria-describedby={error ? `${id}-message` : undefined}
					{...switchProps}
				/>
				{label != null && (
					<Label htmlFor={id} className='text-sm font-normal'>
						{label}
					</Label>
				)}
			</div>
			<FieldMessage id={`${id}-message`} error={error != null} text={message} />
		</div>
	)
}
