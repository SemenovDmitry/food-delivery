'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { PhotoField } from '@/components/ui/photo-field'
import { uploadProductImage } from '@/lib/actions/images'
import { createProduct } from '@/lib/actions/products'
import {
	type ProductFormInput,
	type ProductFormValues,
	productFormSchema,
} from '@/lib/schemas/product'
import type { CategoryOption } from '@/queries/categories'
import type { FormProductOption } from './product-form-fields'
import { ProductFormFields, prepareInitialValues } from './product-form-fields'

type CreateProductFormProps = {
	categories: CategoryOption[]
	productOptions: FormProductOption[]
}

export function CreateProductForm({ categories, productOptions }: CreateProductFormProps) {
	const router = useRouter()
	const [currentSrc, setCurrentSrc] = useState<string | null>(null)
	const [pendingImage, setPendingImage] = useState<{ file: File; previewUrl: string } | null>(null)

	const { handleSubmit, control, register } = useForm<ProductFormInput, unknown, ProductFormValues>(
		{
			resolver: zodResolver(productFormSchema),
			mode: 'onTouched',
			defaultValues: prepareInitialValues(null),
		},
	)

	async function onSubmit(values: ProductFormValues) {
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
	}

	return (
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
						src={currentSrc}
						onSrcChange={setCurrentSrc}
						hint='Выберите фото — оно загрузится сразу после создания товара (JPEG/PNG/WebP до 5 МБ).'
						upload={async (file) => {
							if (pendingImage) URL.revokeObjectURL(pendingImage.previewUrl)
							const previewUrl = URL.createObjectURL(file)
							setPendingImage({ file, previewUrl })
							return previewUrl
						}}
					/>

					<div className='flex items-center justify-between gap-2'>
						<span />
						<div className='flex gap-2'>
							<Button
								type='button'
								variant='outline'
								onClick={() => router.push('/admin/products')}
							>
								Отмена
							</Button>
							<Button type='submit'>Создать</Button>
						</div>
					</div>
				</form>
			</CardContent>
		</Card>
	)
}
