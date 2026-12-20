'use server'

import { db } from '@/db'
import { invalidateMenu, parseOrError, uuidOrError } from '@/lib/actions/kit'
import { plural } from '@/lib/format'
import { isUuid } from '@/lib/id'
import { type ProductFormValues, productServerSchema } from '@/lib/schemas/product'
import { requireAdmin } from '@/lib/session'
import type { ActionResult } from '@/lib/types'
import {
	categoryExists,
	deleteProductRow,
	deleteSetItemsBySetId,
	findProductImage,
	getExistingProductIds,
	getLastProductPositionInCategory,
	getSetItemsCount,
	insertProduct,
	insertSetItems,
	setProductIsActive,
	setProductPosition,
	updateProductRow,
} from '@/queries/products'

/**
 * CRUD товаров (этап 5, Q16/Q26). Мутации инвалидируют витрину —
 * invalidateMenu (§5.29). Позиция НЕ меняется при редактировании — только
 * reorder (DnD) и create (в конец категории).
 */

/** Общая серверная валидация формы: категория и состав существуют */
async function validateReferences(
	values: ProductFormValues,
	selfId?: string,
): Promise<string | null> {
	if (!(await categoryExists(values.categoryId))) return 'Категория не найдена'

	if (values.type === 'set' && values.components.length > 0) {
		const ids = values.components.map((component) => component.productId)
		if (selfId && ids.includes(selfId)) {
			return 'Сет не может включать сам себя в состав'
		}
		const existing = await getExistingProductIds([...new Set(ids)])
		if (existing.length !== new Set(ids).size) return 'Некоторые товары состава не найдены'
	}
	return null
}

function parsedOrError(values: ProductFormValues) {
	return parseOrError(productServerSchema, values, 'Проверьте поля формы')
}

export async function createProduct(
	values: ProductFormValues,
): Promise<ActionResult<{ id: string }>> {
	await requireAdmin()

	const { error, data } = parsedOrError(values)
	if (!data) return { data: null, error }
	const refError = await validateReferences(data)
	if (refError) return { data: null, error: refError }

	// новый товар — в конец своей категории (Q26)
	const last = await getLastProductPositionInCategory(data.categoryId)

	const id = await db.transaction(async (tx) => {
		const created = await insertProduct(tx, {
			categoryId: data.categoryId,
			name: data.name,
			description: data.description || null,
			price: data.priceRubles,
			type: data.type,
			emoji: data.emoji,
			isActive: data.isActive,
			position: (last ?? -1) + 1,
		})

		if (data.type === 'set' && data.components.length > 0) {
			await insertSetItems(
				tx,
				data.components.map((component) => ({
					setId: created.id,
					productId: component.productId,
					qty: component.qty,
				})),
			)
		}
		return created.id
	})

	invalidateMenu('/admin/products')
	return { data: { id }, error: null }
}

export async function updateProduct(
	id: string,
	values: ProductFormValues,
): Promise<ActionResult<{ id: string }>> {
	await requireAdmin()

	const idError = uuidOrError(id, 'Товар не найден')
	if (idError) return { data: null, error: idError }
	const { error, data } = parsedOrError(values)
	if (!data) return { data: null, error }
	const refError = await validateReferences(data, id)
	if (refError) return { data: null, error: refError }

	await db.transaction(async (tx) => {
		await updateProductRow(tx, id, {
			categoryId: data.categoryId,
			name: data.name,
			description: data.description || null,
			price: data.priceRubles,
			type: data.type,
			emoji: data.emoji,
			isActive: data.isActive,
			updatedAt: new Date(),
			// position не трогаем: порядок меняет только DnD (Q26)
		})

		// состав пересоздаётся (паттерн сидера): уход из set — состав пустеет
		await deleteSetItemsBySetId(tx, id)
		if (data.type === 'set' && data.components.length > 0) {
			await insertSetItems(
				tx,
				data.components.map((component) => ({
					setId: id,
					productId: component.productId,
					qty: component.qty,
				})),
			)
		}
	})

	invalidateMenu('/admin/products')
	return { data: { id }, error: null }
}

/**
 * Деактивация (Q16): скрывает из каталога (getFullMenu фильтр isActive),
 * корзину НЕ трогает — снятый с меню товар, лежащий у кого-то, заказываем.
 */
export async function setProductActive(
	id: string,
	isActive: boolean,
): Promise<ActionResult<{ isActive: boolean }>> {
	await requireAdmin()

	const idError = uuidOrError(id, 'Товар не найден')
	if (idError) return { data: null, error: idError }
	const product = await findProductImage(id)
	if (!product) return { data: null, error: 'Товар не найден' }

	await setProductIsActive(db, id, isActive)

	invalidateMenu('/admin/products')
	return { data: { isActive }, error: null }
}

/**
 * Удаление хард (Q16): cart_items исчезают каскадом, order_items переживают
 * (снапшот + set null). Единственный стопор — состав сетов (FK restrict):
 * явная ошибка вместо молчаливой поломки чужих сетов.
 */
export async function deleteProduct(id: string): Promise<ActionResult<{ deleted: true }>> {
	await requireAdmin()

	const idError = uuidOrError(id, 'Товар не найден')
	if (idError) return { data: null, error: idError }

	const setCount = await getSetItemsCount(id)
	if (setCount > 0) {
		return {
			data: null,
			error: `Товар входит в ${setCount} ${plural(setCount, 'сет', 'сета', 'сетов')} — сначала уберите его из состава`,
		}
	}

	await deleteProductRow(db, id)

	invalidateMenu('/admin/products')
	return { data: { deleted: true }, error: null }
}

/** Порядок внутри категории после DnD (Q26): position = индекс присланного массива */
export async function reorderProducts(
	categoryId: number,
	ids: string[],
): Promise<ActionResult<{ reordered: number }>> {
	await requireAdmin()

	if (!Number.isInteger(categoryId) || categoryId < 1) {
		return { data: null, error: 'Категория не найдена' }
	}
	if (!Array.isArray(ids) || ids.length === 0 || ids.some((id) => !isUuid(id))) {
		return { data: null, error: 'Некорректный порядок товаров' }
	}

	await db.transaction(async (tx) => {
		for (const [position, id] of ids.entries()) {
			await setProductPosition(tx, id, position)
		}
	})

	invalidateMenu('/admin/products')
	return { data: { reordered: ids.length }, error: null }
}
