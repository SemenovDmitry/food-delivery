/**
 * URL со строкой запроса из плоских значений (замена adminListHref, 2026-12-18):
 * кодирование — URLSearchParams, `undefined` — параметр опускается, число —
 * String(). Патч-семантики нет: параметры передаются все, строится с нуля —
 * мерж в текущий запрос делает хук use-url-search-params (клиент).
 */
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
