'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { useForm } from 'react-hook-form'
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
import { removeProductImage, uploadProductImage } from '@/lib/actions/images'
import { deleteProduct, updateProduct } from '@/lib/actions/products'
import {
	type ProductFormInput,
	type ProductFormValues,
	productFormSchema,
} from '@/lib/schemas/product'
import type { CategoryOption } from '@/queries/categories'
import type { FormProduct, FormProductOption } from './product-form-fields'
import { ProductFormFields, prepareInitialValues } from './product-form-fields'

type EditProductFormProps = {
	id: string
	initial: FormProduct
	imageSrc: string | null
	categories: CategoryOption[]
	productOptions: FormProductOption[]
}

export function EditProductForm({
	id,
	initial,
	imageSrc,
	categories,
	productOptions,
}: EditProductFormProps) {
	const router = useRouter()
	const [currentSrc, setCurrentSrc] = useState<string | null>(imageSrc)
	const [deleteOpen, setDeleteOpen] = useState(false)
	const [isDeleting, startDeleting] = useTransition()

	const { handleSubmit, control, register } = useForm<ProductFormInput, unknown, ProductFormValues>(
		{
			resolver: zodResolver(productFormSchema),
			mode: 'onTouched',
			defaultValues: prepareInitialValues(initial),
		},
	)

	async function onSubmit(values: ProductFormValues) {
		const result = await updateProduct(id, values)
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
						<ProductFormFields
							control={control}
							register={register}
							categories={categories}
							productOptions={productOptions}
						/>

						<PhotoField
							label='Фото'
							src={currentSrc}
							onSrcChange={setCurrentSrc}
							hint='Фото нет — витрина показывает emoji-фолбэк. Загрузите JPEG/PNG/WebP до 5 МБ (width → 800px, webp).'
							upload={async (file) => {
								const formData = new FormData()
								formData.set('file', file)
								const result = await uploadProductImage(id, formData)
								if (result.data === null) {
									toast.error(result.error)
									return null
								}
								toast.success('Фото загружено')
								return result.data.src
							}}
							remove={async () => {
								const result = await removeProductImage(id)
								if (result.data === null) {
									toast.error(result.error)
									return false
								}
								toast.success('Фото убрано')
								return true
							}}
						/>

						<div className='flex items-center justify-between gap-2'>
							<Button type='button' variant='destructive' onClick={() => setDeleteOpen(true)}>
								Удалить товар
							</Button>
							<div className='flex gap-2'>
								<Button
									type='button'
									variant='outline'
									onClick={() => router.push('/admin/products')}
								>
									Отмена
								</Button>
								<Button type='submit'>Сохранить</Button>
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
							«{initial.name}» исчезнет из каталога и корзин навсегда. Прошлые заказы сохранят
							снапшот позиций. Товар, входящий в состав сетов, не удалится — сервер вернёт ошибку с
							числом сетов.
						</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<Button variant='outline' onClick={() => setDeleteOpen(false)}>
							Вернуться
						</Button>
						<Button
							variant='destructive'
							disabled={isDeleting}
							onClick={() =>
								startDeleting(async () => {
									const result = await deleteProduct(id)
									if (result.data === null) {
										toast.error(result.error)
										setDeleteOpen(false)
										return
									}
									toast.success('Товар удалён')
									router.push('/admin/products')
								})
							}
						>
							Удалить
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</>
	)
}
