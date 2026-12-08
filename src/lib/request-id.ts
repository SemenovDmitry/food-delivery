import { headers } from 'next/headers'

export async function getRequestId(): Promise<string | null> {
	try {
		const store = await headers()
		return store.get('x-request-id')
	} catch {
		return null
	}
}
