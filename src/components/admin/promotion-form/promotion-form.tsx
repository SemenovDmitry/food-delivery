'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog'
import { SelectField } from '@/components/ui/select-field'
import { SwitchField } from '@/components/ui/switch-field'
import { TextField } from '@/components/ui/text-field'
import type { Promotion } from '@/db/schema'
import { createPromotion, deletePromotion, updatePromotion } from '@/lib/actions/promotions'
import { formatPrice, kopecksToRubles, rublesToKopecks } from '@/lib/format'
import {
	type PromotionFormInput,
	type PromotionFormValues,
	promotionFormSchema,
} from '@/lib/schemas/promotion'
import type { CategoryOption } from '@/queries/categories'

function toLocalInput(value: Date | string | null): string {
	if (!value) return ''
	const date = new Date(value)
	const pad = (n: number) => String(n).padStart(2, '0')
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function PromotionForm({
	categories,
	promotion,
}: {
	categories: CategoryOption[]
	promotion?: Promotion | null
}) {
	const router = useRouter()
	const isEdit = promotion != null
	const [deleteOpen, setDeleteOpen] = useState(false)
	const [isPending, startTransition] = useTransition()
	const {
		register,
		handleSubmit,
		watch,
		control,
		formState: { errors },
	} = useForm<PromotionFormInput, unknown, PromotionFormValues>({
		resolver: zodResolver(promotionFormSchema),
		mode: 'onTouched',
		defaultValues: {
			name: promotion?.name ?? '',
			code: promotion?.code ?? '',
			discountType: promotion?.discountType ?? 'percent',
			discountPercent:
				promotion && promotion.discountType === 'percent' ? promotion.discountValue : undefined,
			discountRubles:
				promotion && promotion.discountType === 'fixed'
					? kopecksToRubles(promotion.discountValue)
					: undefined,
			categoryId: promotion?.categoryId ?? undefined,
			minTotalRubles: promotion ? kopecksToRubles(promotion.minTotal) : 0,
			startsAt: toLocalInput(promotion?.startsAt ?? null),
			endsAt: toLocalInput(promotion?.endsAt ?? null),
			isActive: promotion?.isActive ?? true,
			isPublic: promotion?.isPublic ?? true,
		},
	})
	const discountType = watch('discountType')
	const minTotal = Number(watch('minTotalRubles')) || 0

	const scopeOptions = [
		{ value: 'all', label: 'Весь заказ' },
		...categories.map((category) => ({ value: String(category.id), label: category.name })),
	]
	const minTotalHint = `Условие сравнивается с полной суммой товаров (до скидки); 0 — без условия${
		minTotal > 0 ? ` · сейчас: от ${formatPrice(rublesToKopecks(minTotal))}` : ''
	}`

	function onSubmit(values: PromotionFormValues) {
		if (!isEdit) {
			startTransition(async () => {
				const result = await createPromotion(values)
				if (result.data === null) {
					toast.error(result.error)
					return
				}
				toast.success('Акция создана')
				router.push('/admin/promotions')
			})
			return
		}
		const id = promotion.id
		startTransition(async () => {
			const result = await updatePromotion(id, values)
			if (result.data === null) {
				toast.error(result.error)
				return
			}
			toast.success('Акция сохранена')
			router.push('/admin/promotions')
		})
	}

	function onDelete() {
		if (!isEdit) return
		const id = promotion.id
		startTransition(async () => {
			const result = await deletePromotion(id)
			if (result.data === null) {
				toast.error(result.error)
				return
			}
			toast.success('Акция удалена (старые заказы сохранят сумму скидки)')
			router.push('/admin/promotions')
		})
	}

	return (
		<>
			<Card>
				<CardContent>
					<form onSubmit={handleSubmit(onSubmit)} className='space-y-5' noValidate>
						<div className='grid gap-5 sm:grid-cols-2'>
							<Controller
								control={control}
								name='name'
								render={({ field, fieldState }) => (
									<TextField
										label='Название'
										placeholder='−20% на всю шаурму'
										{...field}
										error={fieldState.error}
									/>
								)}
							/>
							<Controller
								control={control}
								name='code'
								render={({ field, fieldState }) => (
									<TextField
										label='Промокод (пусто — акция без кода)'
										placeholder='SHAWARMA20'
										className='font-mono'
										{...field}
										error={fieldState.error}
									/>
								)}
							/>
							<Controller
								control={control}
								name='discountType'
								render={({ field }) => (
									<SelectField
										label='Тип скидки'
										value={field.value}
										onValueChange={field.onChange}
										options={[
											{ value: 'percent', label: 'Процент' },
											{ value: 'fixed', label: 'Фиксированная сумма' },
										]}
									/>
								)}
							/>
							{discountType === 'percent' ? (
								<Controller
									control={control}
									name='discountPercent'
									render={({ field, fieldState }) => (
										<TextField
											label='Процент скидки (1–99)'
											type='number'
											min='1'
											max='99'
											inputMode='decimal'
											value={field.value == null ? '' : String(field.value)}
											onChange={field.onChange}
											onBlur={field.onBlur}
											ref={field.ref}
											error={fieldState.error}
										/>
									)}
								/>
							) : (
								<Controller
									control={control}
									name='discountRubles'
									render={({ field, fieldState }) => (
										<TextField
											label='Сумма скидки, ₽'
											type='number'
											step='0.01'
											min='0.01'
											inputMode='decimal'
											value={field.value == null ? '' : String(field.value)}
											onChange={field.onChange}
											onBlur={field.onBlur}
											ref={field.ref}
											error={fieldState.error}
										/>
									)}
								/>
							)}
							<Controller
								control={control}
								name='categoryId'
								render={({ field }) => (
									<SelectField
										label='Скоуп скидки'
										options={scopeOptions}
										value={field.value == null ? 'all' : String(field.value)}
										onValueChange={(v) => field.onChange(v === 'all' ? undefined : Number(v))}
									/>
								)}
							/>
							<Controller
								control={control}
								name='minTotalRubles'
								render={({ field, fieldState }) => (
									<TextField
										label='Минимальная сумма корзины, ₽'
										type='number'
										step='0.01'
										min='0'
										inputMode='decimal'
										helperText={minTotalHint}
										value={field.value == null ? '' : String(field.value)}
										onChange={field.onChange}
										onBlur={field.onBlur}
										ref={field.ref}
										error={fieldState.error}
									/>
								)}
							/>
							<TextField
								label='Начало окна (пусто — без окна)'
								type='datetime-local'
								registration={register('startsAt')}
								error={errors.startsAt}
							/>
							<TextField
								label='Конец окна'
								type='datetime-local'
								registration={register('endsAt')}
								error={errors.endsAt}
							/>
							<Controller
								control={control}
								name='isActive'
								render={({ field }) => (
									<SwitchField
										label='Активна'
										className='pt-6'
										checked={field.value}
										onCheckedChange={field.onChange}
									/>
								)}
							/>
							<Controller
								control={control}
								name='isPublic'
								render={({ field }) => (
									<SwitchField
										label='Публичная (в лентах; иначе только ввод кода — GLOSSARY)'
										className='pt-6'
										checked={field.value}
										onCheckedChange={field.onChange}
									/>
								)}
							/>
						</div>
						<div className='flex justify-between gap-2'>
							{isEdit ? (
								<Button
									type='button'
									variant='destructive'
									onClick={() => setDeleteOpen(true)}
									disabled={isPending}
								>
									Удалить акцию
								</Button>
							) : (
								<span />
							)}
							<div className='flex gap-2'>
								<Button
									type='button'
									variant='outline'
									onClick={() => router.push('/admin/promotions')}
								>
									Отмена
								</Button>
								<Button type='submit' disabled={isPending}>
									{isEdit ? 'Сохранить' : 'Создать'}
								</Button>
							</div>
						</div>
					</form>
				</CardContent>
			</Card>

			<Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
				<DialogContent className='sm:max-w-md'>
					<DialogHeader>
						<DialogTitle>Удалить акцию?</DialogTitle>
						<DialogDescription>
							«{promotion?.name}» исчезнет из витрины и не применится по коду. Прошлые заказы
							сохранят сумму скидки, но подпись станет безымянной (Q23).
						</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<Button variant='outline' onClick={() => setDeleteOpen(false)}>
							Вернуться
						</Button>
						<Button variant='destructive' onClick={onDelete} disabled={isPending}>
							Удалить
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</>
	)
}
