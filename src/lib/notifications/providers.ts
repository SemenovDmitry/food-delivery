import { sendEmail } from '@/lib/email'
import { logger } from '@/lib/logger'

const log = logger.child({ component: 'notifications' })

export type NotificationPayload = Record<string, unknown>

export interface ChannelProvider {
	send: (payload: NotificationPayload) => Promise<void>
}

function readString(payload: NotificationPayload, key: string): string {
	const value = payload[key]
	if (typeof value !== 'string' || value.length === 0) {
		throw new Error(`payload.${key} отсутствует или не строка`)
	}
	return value
}

const smsProvider: ChannelProvider = {
	send: async (payload) => {
		const to = readString(payload, 'to')
		const text = readString(payload, 'text')
		log.info(`[SMS-заглушка] «${text}» → ${to}`)
	},
}

const emailProvider: ChannelProvider = {
	send: async (payload) => {
		await sendEmail({
			to: readString(payload, 'to'),
			subject: readString(payload, 'subject'),
			text: readString(payload, 'text'),
			html: typeof payload.html === 'string' ? payload.html : undefined,
		})
	},
}

const PROVIDERS: Record<string, ChannelProvider> = {
	sms: smsProvider,
	email: emailProvider,
}

export function getChannelProvider(channel: string): ChannelProvider {
	const provider = PROVIDERS[channel]
	if (!provider) {
		throw new Error(`Нет провайдера для канала «${channel}»`)
	}
	return provider
}
