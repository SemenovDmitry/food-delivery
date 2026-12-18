import { Suspense } from 'react'
import { AdminNav } from '@/components/admin/admin-nav'
import { Skeleton } from '@/components/ui/skeleton'
import { requireAdmin } from '@/lib/session'

export const metadata = { title: 'Админка' }

export default function AdminLayout({ children }: LayoutProps<'/admin'>) {
	return (
		<div className='mx-auto w-full max-w-6xl px-4 pb-16'>
			<Suspense fallback={<HeaderSkeleton />}>
				<AdminHeader />
			</Suspense>
			<main id='main-content' className='pt-6'>
				<Suspense fallback={null}>{children}</Suspense>
			</main>
		</div>
	)
}

async function AdminHeader() {
	const { role } = await requireAdmin()
	return (
		<header className='flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b py-4'>
			<h1 className='text-lg font-bold'>Админка</h1>
			<Suspense fallback={<NavSkeleton />}>
				<AdminNav role={role} />
			</Suspense>
		</header>
	)
}

function HeaderSkeleton() {
	return (
		<div className='flex flex-wrap items-center justify-between gap-3 border-b py-4' aria-hidden>
			<Skeleton className='h-6 w-28 rounded-md' />
		</div>
	)
}

function NavSkeleton() {
	return (
		<div className='flex gap-2' aria-hidden>
			<Skeleton className='h-8 w-24 rounded-md' />
			<Skeleton className='h-8 w-24 rounded-md' />
			<Skeleton className='h-8 w-24 rounded-md' />
		</div>
	)
}
