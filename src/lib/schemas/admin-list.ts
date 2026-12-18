import { z } from 'zod'
import { ORDER_STATUSES } from '@/db/schema'

export const PER_PAGE_OPTIONS = [10, 25, 50] as const
export type PerPage = (typeof PER_PAGE_OPTIONS)[number]

export const listParamsSchema = z.object({
	page: z.coerce.number().int().min(1).catch(1),
	perPage: z.coerce
		.number()
		.pipe(z.union([z.literal(10), z.literal(25), z.literal(50)]))
		.catch(25),
})

export type ListParams = z.infer<typeof listParamsSchema>

const first = (value: unknown) => (Array.isArray(value) ? value[0] : value)

export const ordersListParamsSchema = listParamsSchema.extend({
	status: z.preprocess(
		first,
		z.enum(['all', 'active', 'terminal', ...ORDER_STATUSES]).catch('all'),
	),
})

export type OrdersStatusFilter = z.infer<typeof ordersListParamsSchema>['status']

export const usersListParamsSchema = listParamsSchema.extend({
	q: z.preprocess(first, z.string().catch('')),
	archived: z.preprocess((value) => first(value) === '1', z.boolean()),
})

export const productsListParamsSchema = listParamsSchema.extend({
	category: z.preprocess(first, z.coerce.number().int().positive().nullable().catch(null)),
})
