'use client'

import { CircleX, CreditCard, Loader2 } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { toast } from 'sonner'
import { StatusBadge } from '@/components/shop/status-badge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog'
import { cancelOrder } from '@/lib/actions/orders'
import { formatDateTime } from '@/lib/format'
import { isTerminalStatus } from '@/lib/order-timeline'
import { orderTrackingView, type PaymentChipView } from '@/lib/order-view'

const POLL_INTERVAL_MS = 25_000

/** Контракт GET /api/orders/[id] (тикет 03): даты — ISO-строки */
type OrderStatusDto = { status: string; paymentStatus: string; updatedAt: string }

type OrderTrackerProps = {
	orderId: string
	/** text-колонка — приходит строкой, валидация в isOrderStatus (ревью S7) */
	initialStatus: string
	/** способ оплаты (этап 9, Q16): online | on_receipt */
	initialPaymentMethod: string
	/** pending | paid — чип оплаты доезжает тем же поллингом (Q9) */
	initialPaymentStatus: string
	updatedAt: string
}

/**
 * Трекинг (этап 4, гриллинг Q1/Q6): начальный статус из RSC, дальше — поллинг
 * 25 с с ETag (304 → пустое тело, экономия; 200 → setState). Ошибки сети и 404
 * молча ждут следующего тика, терминальный статус замолкает навсегда.
 * 4-бис (2026-11-16): цепочка шагов заменена цветным бейджем статуса.
 * Оплата (этап 9, Q9): платёжный чип ВСЕГДА (виден и держателю uuid — статус
 * оплаты не чувствителен, Q11a-семантика); online+pending → CTA «Оплатить».
 * Этап 18: презентационные правила (чип/CTA/отмена/баннеры) — order-view
 * (ЕДИНСТВЕННЫЙ источник), компонент рендерит поля view, не выводит FSM.
 */
export function OrderTracker({
	orderId,
	initialStatus,
	initialPaymentMethod,
	initialPaymentStatus,
	updatedAt,
}: OrderTrackerProps) {
	const [status, setStatus] = useState(initialStatus)
	const [paymentStatus, setPaymentStatus] = useState(initialPaymentStatus)
	const [statusUpdatedAt, setStatusUpdatedAt] = useState(updatedAt)
	const [dialogOpen, setDialogOpen] = useState(false)
	const [isCancelling, startCancel] = useTransition()

	// Зеркала для колбэка интервала: эффект не пересоздаёт таймер на каждой смене статуса
	const statusRef = useRef(initialStatus)
	const paymentStatusRef = useRef(initialPaymentStatus)
	const etagRef = useRef<string | null>(null)

	const poll = useCallback(async () => {
		if (document.hidden) return // фоновая вкладка — тик пропущен, возврат догонит следующим тиком
		if (isTerminalStatus(statusRef.current)) return // терминальный — запросов больше не будет
		try {
			const headers: HeadersInit = {}
			if (etagRef.current !== null) headers['If-None-Match'] = etagRef.current
			const response = await fetch(`/api/orders/${orderId}`, { headers })
			if (!response.ok) return // 404/5xx — страница уже отрендерена, ждём следующего тика
			etagRef.current = response.headers.get('etag')
			const dto = (await response.json()) as OrderStatusDto
			if (dto.status !== statusRef.current) {
				statusRef.current = dto.status
				setStatus(dto.status) // aria-live-регион объявит новый статус (см. разметку)
			}
			if (dto.paymentStatus !== paymentStatusRef.current) {
				paymentStatusRef.current = dto.paymentStatus
				setPaymentStatus(dto.paymentStatus) // чип «Ожидает оплаты» → «Оплачено» без перезагрузки
			}
			setStatusUpdatedAt(dto.updatedAt)
		} catch {
			// сеть упала — молча, без бэккофа и UI-ошибки (гриллинг Q6)
		}
	}, [orderId])

	useEffect(() => {
		const interval = setInterval(() => void poll(), POLL_INTERVAL_MS)
		return () => clearInterval(interval)
	}, [poll])

	function handleCancel() {
		startCancel(async () => {
			const result = await cancelOrder(orderId)
			setDialogOpen(false)
			if (result.error !== null) {
				toast.error(result.error)
				return
			}
			// мгновенный баннер отмены; следующий тик подтвердит тем же ETag (Q12)
			statusRef.current = 'cancelled_by_customer'
			setStatus('cancelled_by_customer')
			toast.success('Заказ отменён')
		})
	}

	// презентационная вью — одна функция для RSC-начала, поллинга и оптимистики
	const view = useMemo(
		() => orderTrackingView({ status, paymentMethod: initialPaymentMethod, paymentStatus }),
		[status, initialPaymentMethod, paymentStatus],
	)

	return (
		<Card>
			<CardHeader>
				<CardTitle>Статус заказа</CardTitle>
				<CardAction className='flex items-center gap-2'>
					<PaymentChipBadge chip={view.paymentChip} />
					<StatusBadge status={status} className='h-6 px-2.5 text-sm' />
				</CardAction>
			</CardHeader>
			<CardContent className='space-y-4'>
				{/* смена статуса объявляется скринридеру без перезагрузки (a11y §7) */}
				<p aria-live='polite' className='sr-only'>
					Текущий статус: {view.statusLabel}
				</p>

				{/* отмена — баннер вместо таймлайна (гриллинг Q2); тексты — order-view */}
				{view.cancelBanner && <CancelledBanner text={view.cancelBanner} />}

				<p className='text-xs text-muted-foreground'>
					Статус обновлён {formatDateTime(statusUpdatedAt)}
				</p>

				{view.canPay && (
					<Button asChild className='w-full'>
						<Link href={`/orders/${orderId}/pay`}>
							<CreditCard aria-hidden className='size-4' />
							Оплатить заказ
						</Link>
					</Button>
				)}

				{view.canCancel && (
					<Button variant='outline' className='w-full' onClick={() => setDialogOpen(true)}>
						Отменить заказ
					</Button>
				)}
			</CardContent>

			<Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
				<DialogContent role='alertdialog'>
					<DialogHeader>
						<DialogTitle>Отменить заказ?</DialogTitle>
						<DialogDescription>
							Заказ № {orderId.slice(0, 8)} будет отменён. Действие необратимо.
							{view.refundNote ?? ''}
						</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<Button variant='outline' onClick={() => setDialogOpen(false)}>
							Вернуться
						</Button>
						<Button variant='destructive' disabled={isCancelling} onClick={handleCancel}>
							{isCancelling && <Loader2 aria-hidden className='size-4 animate-spin' />}
							Да, отменить
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</Card>
	)
}

function CancelledBanner({ text }: { text: string }) {
	return (
		<p className='flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive'>
			<CircleX aria-hidden className='size-4 shrink-0' />
			{text}
		</p>
	)
}

/** Тон чипа → классы темы (единственная презентация в компоненте; правила — order-view) */
const CHIP_TONE_CLASSES = {
	info: 'border-status-info/30 bg-status-info/10 text-status-info',
	success: 'border-status-success/30 bg-status-success/10 text-status-success',
	neutral: 'text-muted-foreground',
} as const

/** Dumb-рендер платёжного чипа (этап 18): text и тон приезжают из order-view */
function PaymentChipBadge({ chip }: { chip: PaymentChipView }) {
	if (!chip) return null // «Ожидает оплаты» рядом с «Отменён» — семантический шум (ревью этапа 9)
	return (
		<Badge variant='outline' className={`h-6 px-2.5 text-sm ${CHIP_TONE_CLASSES[chip.tone]}`}>
			{chip.label}
		</Badge>
	)
}
