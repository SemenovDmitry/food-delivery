import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

export function EmailBanner() {
	return (
		<Card className='border-primary/40 bg-primary/5'>
			<CardContent className='flex flex-wrap items-center justify-between gap-3 py-4'>
				<p className='text-sm'>Подтвердите email, чтобы получать уведомления о заказах</p>
				<Button size='sm' asChild>
					<Link href='/email'>Привязать email</Link>
				</Button>
			</CardContent>
		</Card>
	)
}
