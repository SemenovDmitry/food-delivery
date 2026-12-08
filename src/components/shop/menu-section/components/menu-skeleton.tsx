import { Skeleton } from '@/components/ui/skeleton'

export function MenuSkeleton() {
	return (
		<div className='mx-auto max-w-6xl px-4' aria-hidden>
			<Skeleton className='my-4 h-10 w-full' />
			<div className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3'>
				{Array.from({ length: 6 }).map((_, i) => (
					<Skeleton key={i} className='h-64 rounded-xl' />
				))}
			</div>
		</div>
	)
}
