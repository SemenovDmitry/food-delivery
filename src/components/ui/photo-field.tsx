'use client'

import { cn } from 'cn'
import Image from 'next/image'
import { type ComponentProps, useTransition } from 'react'
import { Button } from '@/components/ui/button'

type PhotoFieldProps = {
	label?: string
	src: string | null
	onSrcChange: (src: string | null) => void
	// IO-действия хоста: тосты ошибок и успеха — в замыканиях вызывающего,
	// контракт — «вернул новый src / true = успех, компонент обновляет отображение»
	upload: (file: File) => Promise<string | null>
	remove?: () => Promise<boolean>
	// текст пустого состояния (ограничения загрузки и т.п.)
	hint?: string
} & ComponentProps<'fieldset'>

export function PhotoField({
	label = 'Фото',
	src,
	onSrcChange,
	upload,
	remove,
	hint = 'Фото нет',
	className,
	...fieldsetProps
}: PhotoFieldProps) {
	const [isUploading, startUploading] = useTransition()

	return (
		<fieldset className={cn('space-y-3 rounded-lg border p-4', className)} {...fieldsetProps}>
			<legend className='px-1 text-sm font-medium'>{label}</legend>
			{src ? (
				<Image
					src={src}
					alt='Фото товара'
					width={240}
					height={120}
					className='h-28 w-60 rounded-md object-cover'
				/>
			) : (
				<p className='text-sm text-muted-foreground'>{hint}</p>
			)}
			<div className='flex flex-wrap items-center gap-3'>
				{/* скрытый input + стилизованная кнопка: onChange сразу льёт файл в upload */}
				<label className='inline-flex cursor-pointer items-center rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary'>
					Выбрать файл…
					<input
						type='file'
						accept='image/jpeg,image/png,image/webp'
						className='sr-only'
						disabled={isUploading}
						onChange={(event) => {
							const file = event.target.files?.[0]
							event.target.value = '' // повторный выбор того же файла тоже сработает
							if (!file) return
							startUploading(async () => {
								const nextSrc = await upload(file)
								if (nextSrc === null) return
								onSrcChange(nextSrc)
							})
						}}
					/>
				</label>
				{src && remove && (
					<Button
						type='button'
						variant='outline'
						size='sm'
						disabled={isUploading}
						onClick={() =>
							startUploading(async () => {
								if (await remove()) onSrcChange(null)
							})
						}
					>
						Убрать фото
					</Button>
				)}
				{isUploading && <span className='text-sm text-muted-foreground'>Загрузка…</span>}
			</div>
		</fieldset>
	)
}
