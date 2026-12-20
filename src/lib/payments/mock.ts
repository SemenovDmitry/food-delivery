import { randomUUID } from 'node:crypto'
import { env } from '@/lib/env'
import { verifyHmac, WEBHOOK_SIGNATURE_HEADER } from './hmac'
import type { InitiateInput, InitiateResult, PaymentProvider, WebhookEvent } from './types'

export class MockProvider implements PaymentProvider {
	async initiate(input: InitiateInput): Promise<InitiateResult> {
		return {
			externalId: `mock_${randomUUID()}`,
			redirectUrl: `/orders/${input.orderId}/pay`,
		}
	}

	async refund(_input: { externalId: string; amount: number }): Promise<{ refundId: string }> {
		return { refundId: `mock_refund_${randomUUID()}` }
	}

	async verifyWebhook(headers: Headers, rawBody: string): Promise<WebhookEvent | null> {
		const signature = headers.get(WEBHOOK_SIGNATURE_HEADER)
		if (!signature || !verifyHmac(rawBody, env.PAYMENTS_WEBHOOK_SECRET, signature)) return null

		try {
			const parsed: unknown = JSON.parse(rawBody)
			if (typeof parsed !== 'object' || parsed === null) return null
			const { paymentId, status } = parsed as Record<string, unknown>
			if (typeof paymentId !== 'string' || !paymentId) return null
			if (status !== 'paid' && status !== 'failed' && status !== 'refunded') return null
			return { paymentId, status }
		} catch {
			return null // кривой JSON — не событие
		}
	}
}
