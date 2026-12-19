'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import type { DefaultValues } from 'react-hook-form'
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
import { PhotoField } from '@/components/ui/photo-field'
import { SelectField } from '@/components/ui/select-field'
import { SwitchField } from '@/components/ui/switch-field'
import { TextAreaField } from '@/components/ui/text-area-field'
import { TextField } from '@/components/ui/text-field'
import { removeProductImage, uploadProductImage } from '@/lib/actions/images'
import { createProduct, deleteProduct, updateProduct } from '@/lib/actions/products'
import type { ProductType } from '@/lib/constants'
import {
	type ProductFormInput,
	type ProductFormValues,
	productFormSchema,
} from '@/lib/schemas/product'
import type { CategoryOption } from '@/queries/categories'

import { SetComponentsField } from './set-components-field'

export type FormProductOption = { id: string; name: string }
export type FormProduct = {
	name: string
	description: string | null
	price: number // копейки
	type: ProductType
	emoji: string
	categoryId: number
	isActive: boolean
	components: { productId: string; qty: number }[]
}

function prepareInitialValues(product?: FormProduct | null): DefaultValues<ProductFormInput> {
	return {
		name: product?.name ?? '',
		description: product?.description ?? '',
		priceRubles: product ? product.price / 100 : ('' as unknown as number),
		type: product?.type ?? 'single',
		emoji: product?.emoji ?? '🍽️',
		categoryId: product?.categoryId ?? ('' as unknown as number),
		isActive: product?.isActive ?? true,
		components: product?.components ?? [],
	}
}

type ProductFormProps =
	| {
			mode: 'create'
			categories: CategoryOption[]
			productOptions: FormProductOption[]
	  }
	| {
			mode: 'edit'
			id: string
			initial: FormProduct
			imageSrc: string | null
			categories: CategoryOption[]
			productOptions: FormProductOption[]
	  }

export function ProductForm(props: ProductFormProps) {
	const router = useRouter()
	const isEdit = props.mode === 'edit'

	const [currentSrc, setCurrentSrc] = useState<string | null>(
		props.mode === 'edit' ? props.imageSrc : null,
	)
	const [pendingImage, setPendingImage] = useState<{ file: File; previewUrl: string } | null>(null)
	const [deleteOpen, setDeleteOpen] = useState(false)
	const [isDeleting, startDeleting] = useTransition()

	const categoryOptions = props.categories.map((category) => ({
		value: String(category.id),
		label: category.name,
	}))

	const {
		register,
		handleSubmit,
		watch,
		control,
		formState: { errors },
	} = useForm<ProductFormInput, unknown, ProductFormValues>({
		resolver: zodResolver(productFormSchema),
		mode: 'onTouched',
		defaultValues: prepareInitialValues(props.mode === 'edit' ? props.initial : null),
	})

	const productType = watch('type')

	async function onSubmit(values: ProductFormValues) {
		if (props.mode === 'create') {
			// create: товар нужен раньше фото — id отдаёт createProduct, картинку льём следом
			const created = await createProduct(values)
			if (created.data === null) {
				toast.error(created.error)
				return
			}
			if (pendingImage) {
				const formData = new FormData()
				formData.set('file', pendingImage.file)
				const uploaded = await uploadProductImage(created.data.id, formData)
				URL.revokeObjectURL(pendingImage.previewUrl)
				setPendingImage(null)
				if (uploaded.data === null) {
					toast.error(`Товар создан, но фото не загрузилось: ${uploaded.error}`)
				} else {
					toast.success('Фото загружено')
				}
			}
			toast.success('Товар создан')
			router.push('/admin/products')
			return
		}

		const result = await updateProduct(props.id, values)
		if (result.data === null) {
			toast.error(result.error)
			return
		}
		toast.success('Товар сохранён')
		router.push('/admin/products')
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
									<TextField label='Название' {...field} error={fieldState.error} />
								)}
							/>
							<Controller
								control={control}
								name='priceRubles'
								render={({ field, fieldState }) => (
									<TextField
										label='Цена, ₽'
										type='number'
										step='0.01'
										min='1'
										inputMode='decimal'
										value={field.value == null ? '' : String(field.value)}
										onChange={field.onChange}
										onBlur={field.onBlur}
										ref={field.ref}
										error={fieldState.error}
									/>
								)}
							/>
							<Controller
								control={control}
								name='categoryId'
								render={({ field, fieldState }) => (
									<SelectField
										label='Категория'
										placeholder='Выберите категорию'
										options={categoryOptions}
										value={field.value == null ? undefined : String(field.value)}
										onValueChange={field.onChange}
										error={fieldState.error}
									/>
								)}
							/>
							<Controller
								control={control}
								name='type'
								render={({ field }) => (
									<SelectField
										label='Тип'
										value={field.value}
										onValueChange={field.onChange}
										options={[
											{ value: 'single', label: 'Одиночный товар' },
											{ value: 'set', label: 'Сет' },
										]}
									/>
								)}
							/>
							<Controller
								control={control}
								name='emoji'
								render={({ field, fieldState }) => (
									<TextField
										label='Emoji-фолбэк'
										className='w-24 text-lg'
										{...field}
										error={fieldState.error}
									/>
								)}
							/>
							<Controller
								control={control}
								name='isActive'
								render={({ field }) => (
									<SwitchField
										label='Показывать в каталоге'
										className='pt-6'
										checked={field.value}
										onCheckedChange={field.onChange}
									/>
								)}
							/>
						</div>

						<TextAreaField
							label='Описание'
							registration={register('description')}
							error={errors.description}
						/>

						<PhotoField
							src={currentSrc}
							onSrcChange={setCurrentSrc}
							hint={
								isEdit
									? 'Фото нет — витрина показывает emoji-фолбэк. Загрузите JPEG/PNG/WebP до 5 МБ (width → 800px, webp).'
									: 'Выберите фото — оно загрузится сразу после создания товара (JPEG/PNG/WebP до 5 МБ).'
							}
							upload={async (file) => {
								if (props.mode === 'create') {
									// товар ещё не создан: держим файл, льём в MinIO после createProduct
									if (pendingImage) URL.revokeObjectURL(pendingImage.previewUrl)
									const previewUrl = URL.createObjectURL(file)
									setPendingImage({ file, previewUrl })
									return previewUrl
								}
								const formData = new FormData()
								formData.set('file', file)
								const result = await uploadProductImage(props.id, formData)
								if (result.data === null) {
									toast.error(result.error)
									return null
								}
								toast.success('Фото загружено')
								return result.data.src
							}}
							remove={async () => {
								if (props.mode === 'create') {
									if (pendingImage) URL.revokeObjectURL(pendingImage.previewUrl)
									setPendingImage(null)
									return true
								}
								const result = await removeProductImage(props.id)
								if (result.data === null) {
									toast.error(result.error)
									return false
								}
								toast.success('Фото убрано')
								return true
							}}
						/>

						{productType === 'set' && (
							<SetComponentsField control={control} productOptions={props.productOptions} />
						)}

						<div className='flex items-center justify-between gap-2'>
							{isEdit ? (
								<Button type='button' variant='destructive' onClick={() => setDeleteOpen(true)}>
									Удалить товар
								</Button>
							) : (
								<span />
							)}
							<div className='flex gap-2'>
								<Button
									type='button'
									variant='outline'
									onClick={() => router.push('/admin/products')}
								>
									Отмена
								</Button>
								<Button type='submit'>{isEdit ? 'Сохранить' : 'Создать'}</Button>
							</div>
						</div>
					</form>
				</CardContent>
			</Card>

			<Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
				<DialogContent className='sm:max-w-md'>
					<DialogHeader>
						<DialogTitle>Удалить товар?</DialogTitle>
						<DialogDescription>
							«{props.mode === 'edit' ? props.initial.name : ''}» исчезнет из каталога и корзин
							навсегда. Прошлые заказы сохранят снапшот позиций. Товар, входящий в состав сетов, не
							удалится — сервер вернёт ошибку с числом сетов.
						</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<Button variant='outline' onClick={() => setDeleteOpen(false)}>
							Вернуться
						</Button>
						<Button
							variant='destructive'
							disabled={isDeleting}
							onClick={() => {
								if (props.mode !== 'edit') return
								startDeleting(async () => {
									const result = await deleteProduct(props.id)
									if (result.data === null) {
										toast.error(result.error)
										setDeleteOpen(false)
										return
									}
									toast.success('Товар удалён')
									router.push('/admin/products')
								})
							}}
						>
							Удалить
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</>
	)
}
