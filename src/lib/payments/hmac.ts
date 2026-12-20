import { createHmac, timingSafeEqual } from 'node:crypto'

export const WEBHOOK_SIGNATURE_HEADER = 'x-payment-signature'

export function signHmac(rawBody: string, secret: string): string {
	return createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex')
}

export function verifyHmac(rawBody: string, secret: string, signature: string): boolean {
	const expected = signHmac(rawBody, secret)
	const a = Buffer.from(expected, 'utf8')
	const b = Buffer.from(signature, 'utf8')
	if (a.length !== b.length) return false
	return timingSafeEqual(a, b)
}
