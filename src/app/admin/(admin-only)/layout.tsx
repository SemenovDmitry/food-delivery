import { Suspense } from 'react'
import { requireAdminOnly } from '@/lib/session'

/**
 * Admin-only секция (Q2): payments/settings. Товары/категории/акции/пользователи
 * переехали в общий admin/ (2026-12-20) — менеджер работает с ними под гардом
 * requireAdmin общего layout. Здесь manager срезается тихим redirect'ом на
 * /admin/orders — без 403-страницы. Гвард и children — в ОДНОЙ Suspense-границе:
 * менеджерский children не рендерится раньше проверки.
 */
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
