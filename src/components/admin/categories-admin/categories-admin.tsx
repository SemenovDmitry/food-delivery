'use client'

import { useOptimistic, useState, useTransition } from 'react'
import { toast } from 'sonner'
import { SortableList } from '@/components/admin/sortable-list'
import { Button } from '@/components/ui/button'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog'
import { deleteCategory, reorderCategories } from '@/lib/actions/categories'
import { plural } from '@/lib/format'
import type { AdminCategory } from '@/queries/categories'
import { CategoryForm } from './category-form'

export function CategoriesAdmin({ categories }: { categories: AdminCategory[] }) {
	const [isPending, startTransition] = useTransition()
	const [optimistic, applyOrder] = useOptimistic(
		categories,
		(_current: AdminCategory[], next: AdminCategory[]) => next,
	)
	const [editing, setEditing] = useState<AdminCategory | null>(null)
	const [creating, setCreating] = useState(false)
	const [deleting, setDeleting] = useState<AdminCategory | null>(null)

	function closeForm() {
		setCreating(false)
		setEditing(null)
	}

	function handleReorder(next: AdminCategory[]) {
		startTransition(async () => {
			applyOrder(next)
			const result = await reorderCategories(next.map((item) => item.id))
			if (result.data === null) {
				toast.error(result.error)
				return // useOptimistic откатится
			}
			toast.success('Порядок сохранён')
		})
	}

	function handleDelete() {
		if (!deleting) return
		startTransition(async () => {
			const result = await deleteCategory(deleting.id)
			if (result.data === null) {
				toast.error(result.error)
				return
			}
			toast.success('Категория удалена')
			setDeleting(null)
		})
	}

	return (
		<div className='space-y-3'>
			<div className='flex items-center justify-between'>
				<p className='text-sm text-muted-foreground'>
					{optimistic.length} {plural(optimistic.length, 'категория', 'категории', 'категорий')} ·
					порядок виден на главной (навигация и секции)
				</p>
				<Button onClick={() => setCreating(true)}>Добавить категорию</Button>
			</div>

			<SortableList
				items={optimistic}
				onReorder={handleReorder}
				ariaLabel='Категории каталога'
				renderItem={(category) => (
					<div className='flex flex-wrap items-center gap-x-3 gap-y-1 py-2 pr-3'>
						<div className='min-w-0'>
							<p className='truncate text-sm font-medium'>{category.name}</p>
							<p className='font-mono text-xs text-muted-foreground'>
								#{category.slug} · {category.productCount}{' '}
								{plural(category.productCount, 'товар', 'товара', 'товаров')}
							</p>
						</div>
						<div className='ml-auto flex gap-2'>
							<Button
								variant='outline'
								size='sm'
								onClick={() => setEditing(category)}
								disabled={isPending}
							>
								Изменить
							</Button>
							<Button
								variant='destructive'
								size='sm'
								onClick={() => setDeleting(category)}
								disabled={isPending}
							>
								Удалить
							</Button>
						</div>
					</div>
				)}
			/>

			<Dialog open={creating || editing !== null} onOpenChange={(open) => !open && closeForm()}>
				<DialogContent className='sm:max-w-md'>
					<DialogHeader>
						<DialogTitle>{editing ? 'Изменить категорию' : 'Новая категория'}</DialogTitle>
						<DialogDescription>
							slug — латиницей: он становится якорем #slug в навигации главной
						</DialogDescription>
					</DialogHeader>
					<CategoryForm category={editing} onDone={closeForm} />
				</DialogContent>
			</Dialog>

			<Dialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
				<DialogContent className='sm:max-w-md'>
					<DialogHeader>
						<DialogTitle>Удалить категорию?</DialogTitle>
						<DialogDescription>
							«{deleting?.name}» ({deleting?.slug}) будет удалена безвозвратно. Товары внутри —
							причина отказа: категория с товарами не удаляется.
						</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<Button variant='outline' onClick={() => setDeleting(null)}>
							Вернуться
						</Button>
						<Button variant='destructive' onClick={handleDelete} disabled={isPending}>
							Удалить
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	)
}
