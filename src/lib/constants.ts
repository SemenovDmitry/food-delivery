/** Общий кап количества товара в корзине/заказе */
export const MAX_QTY = 99

/** Тип товара: union-источник для drizzle-колонки products.type, zod-схем и UI */
export const PRODUCT_TYPES = ['single', 'set'] as const
export type ProductType = (typeof PRODUCT_TYPES)[number]

/** Тип скидки акции: union-источник для drizzle-колонки promotions.discountType, zod-схем и UI */
export const PROMO_DISCOUNT_TYPES = ['percent', 'fixed'] as const
export type PromoDiscountType = (typeof PROMO_DISCOUNT_TYPES)[number]

/**
 * Доставка (этап 1, гриллинг 2026-11-15): копейки ниже порога и порог
 * бесплатной доставки от суммы товаров ДО скидки. Живые значения — из
 * таблицы settings (getDeliverySettings); этап 5 заменит источник формой
 * в админке, константы остаются fallback'ом и значением по умолчанию.
 */
export const DELIVERY_FEE = 19900
export const FREE_DELIVERY_THRESHOLD = 100000
