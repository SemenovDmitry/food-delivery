export type PaymentAction = 'pay' | 'cancel'

export type WebhookEvent = {
	paymentId: string
	status: 'paid' | 'failed' | 'refunded'
}

export type InitiateInput = {
	orderId: string
	amount: number
}

export type InitiateResult = {
	externalId: string
	redirectUrl: string
}

export interface PaymentProvider {
	initiate(input: InitiateInput): Promise<InitiateResult>
	verifyWebhook(headers: Headers, rawBody: string): Promise<WebhookEvent | null>
	refund?(input: { externalId: string; amount: number }): Promise<{ refundId: string }>
}
