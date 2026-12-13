import { cn } from 'cn'
import { Minus, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { MAX_QTY } from '@/lib/constants'

type CounterProps = {
	value: number
	decreaseLabel: string
	increaseLabel: string
	disabled?: boolean
	min?: number
	max?: number
	size?: 'sm' | 'default'
	announceValue?: boolean
	className?: string
	onDecrease: () => void
	onIncrease: () => void
}

export function Counter({
	value,
	onDecrease,
	onIncrease,
	decreaseLabel,
	increaseLabel,
	disabled = false,
	min = 1,
	max = MAX_QTY,
	size = 'default',
	announceValue = false,
	className,
}: CounterProps) {
	const compact = size === 'sm'
	return (
		<div className={cn('flex items-center', compact ? 'gap-1' : 'gap-3', className)}>
			<Button
				variant='outline'
				size='icon'
				className={compact ? 'size-8' : undefined}
				aria-label={decreaseLabel}
				disabled={disabled || value <= min}
				onClick={onDecrease}
			>
				<Minus aria-hidden className='size-4' />
			</Button>
			<span aria-live={announceValue ? 'polite' : undefined} className='w-8 text-center'>
				{value}
			</span>
			<Button
				variant='outline'
				size='icon'
				className={compact ? 'size-8' : undefined}
				aria-label={increaseLabel}
				disabled={disabled || value >= max}
				onClick={onIncrease}
			>
				<Plus aria-hidden className='size-4' />
			</Button>
		</div>
	)
}
