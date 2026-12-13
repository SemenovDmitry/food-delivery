import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

export function NoOrders() {
	return (
		<Card>
			<CardContent className='flex flex-col items-center gap-3 py-10 text-center'>
				<p aria-hidden className='text-4xl'>
					🧾
				</p>
				<p className='text-sm text-muted-foreground'>Заказов пока нет</p>
				<Button size='sm' asChild>
					<Link href='/'>Перейти в меню</Link>
				</Button>
			</CardContent>
		</Card>
	)
}
