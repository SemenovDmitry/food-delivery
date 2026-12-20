import { env } from '@/lib/env'

export function paymentWindowMinutes(): number {
	return env.PAYMENT_WINDOW_MINUTES
}

export function paymentWindowCutoff(now = Date.now()): Date {
	return new Date(now - paymentWindowMinutes() * 60_000)
}
