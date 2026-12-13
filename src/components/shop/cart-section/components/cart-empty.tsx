import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

export function CartEmpty() {
	return (
		<Card className='mt-6'>
			<CardContent className='flex flex-col items-center gap-3 py-12 text-center'>
				<p aria-hidden className='text-5xl'>
					🛒
				</p>
				<p className='text-lg font-semibold'>Корзина пуста</p>
				<p className='text-sm text-muted-foreground'>Загляните в меню — там шаурма и пицца</p>
				<Button asChild className='mt-2'>
					<Link href='/'>В меню</Link>
				</Button>
			</CardContent>
		</Card>
	)
}
