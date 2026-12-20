export function toQueryString(
	base: string,
	params: Record<string, string | number | undefined>,
): string {
	const qs = new URLSearchParams()
	for (const [key, value] of Object.entries(params)) {
		if (value !== undefined) qs.set(key, String(value))
	}
	const query = qs.toString()
	return query === '' ? base : `${base}?${query}`
}
