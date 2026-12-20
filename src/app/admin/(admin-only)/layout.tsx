import { Suspense } from 'react'
import { requireAdminOnly } from '@/lib/session'

export default function AdminOnlyLayout({ children }: LayoutProps<'/admin'>) {
	return (
		<Suspense fallback={null}>
			<Guard>{children}</Guard>
		</Suspense>
	)
}

async function Guard({ children }: { children: React.ReactNode }) {
	await requireAdminOnly()
	return children
}
