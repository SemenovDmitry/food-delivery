'use server'

import { cookies } from 'next/headers'
import { withTransaction } from '@/db'
import { invalidateShop, parseOrError } from '@/lib/actions/kit'
import { auth } from '@/lib/auth'
import { CART_COOKIE } from '@/lib/cart'
import { authPhoneSchema, linkEmailSchema } from '@/lib/schemas/auth'
import { getSession } from '@/lib/session'
import { cartRepository } from '@/queries/carts'
import { userRepository } from '@/queries/users'
import type { ActionResult } from '@/types/action-result'

/**
 * SMS-OTP через better-auth (server-to-server). Проверки существования номера —
 * ВЫШЕ по стеку (§5.15): сам sendOTP шлёт код кому угодно.
 * Ошибки API (в т.ч. rate limit в prod) — текст UI, не 500.
 */
async function sendPhoneOtp(phoneNumber: string): Promise<ActionResult<null>> {
	try {
		await auth.api.sendPhoneNumberOTP({ body: { phoneNumber } })
		return { data: null, error: null }
	} catch {
		return { data: null, error: 'Не удалось отправить SMS. Попробуйте ещё раз' }
	}
}

/** Вход: телефон должен быть зарегистрирован — иначе «зарегистрируйтесь» (§5.15) */
export async function sendLoginOtp(phoneRaw: string): Promise<ActionResult<null>> {
	const parsed = parseOrError(authPhoneSchema, phoneRaw, 'Введите корректный телефон')
	if (parsed.data === null) return parsed

	const found = await userRepository.findByPhone(parsed.data)
	if (!found) return { data: null, error: 'Номер не зарегистрирован — зарегистрируйтесь' }
	// бан/архив (этап 5, Q14/Q24): SMS не уходит, до better-auth не доходит
	if (found.deletedAt) return { data: null, error: 'Аккаунт удалён' }
	if (found.bannedAt) return { data: null, error: 'Аккаунт заблокирован' }

	return sendPhoneOtp(parsed.data)
}

/** Регистрация: телефон должен быть свободен — занятый уводит на вход */
export async function sendRegisterOtp(phoneRaw: string): Promise<ActionResult<null>> {
	const parsed = parseOrError(authPhoneSchema, phoneRaw, 'Введите корректный телефон')
	if (parsed.data === null) return parsed

	const found = await userRepository.findByPhone(parsed.data)
	if (found) return { data: null, error: 'Этот номер уже зарегистрирован — войдите' }

	return sendPhoneOtp(parsed.data)
}

/**
 * Привязка email (этап 3, Q1/Q5): настоящий email на юзера ДО запроса кода —
 * sendVerificationOtp молча не шлёт письмо для несуществующего email
 * (анти-энумерация). Уникальность — явной ошибкой (changeEmail молчит).
 */
export async function linkEmail(emailRaw: string): Promise<ActionResult<{ email: string }>> {
	const session = await getSession()
	if (!session) return { data: null, error: 'Войдите, чтобы привязать email' }

	const parsed = parseOrError(linkEmailSchema, emailRaw, 'Введите корректный email')
	if (parsed.data === null) return parsed
	const email = parsed.data

	if (session.user.emailVerified) return { data: null, error: 'Email уже привязан' }

	// повторная привязка своего же email допустима (возобновление потока — новый код)
	const taken = await userRepository.findIdByEmail(email)
	if (taken && taken !== session.user.id) {
		return { data: null, error: 'Этот email уже используется' }
	}

	await userRepository.setEmail(session.user.id, email)

	try {
		await auth.api.sendVerificationOTP({ body: { email, type: 'email-verification' } })
	} catch {
		return { data: null, error: 'Не удалось отправить письмо. Попробуйте ещё раз' }
	}
	return { data: { email }, error: null }
}

/**
 * Слияние гостевой корзины с пользовательской при входе (этап 3, Q4).
 * Вызывается клиентом после успешного verify в обоих потоках. Ошибка merge
 * вход не блокирует (возврат null/null — тихий no-op допустим).
 */
export async function mergeGuestCartOnAuth(): Promise<ActionResult<null>> {
	const session = await getSession()
	if (!session) return { data: null, error: null }

	const cookieStore = await cookies()
	const guestCartId = cookieStore.get(CART_COOKIE)?.value
	if (!guestCartId) return { data: null, error: null }

	const guestCart = await cartRepository.findById(guestCartId)
	if (!guestCart) {
		// протухшая cookie — снимаем, корзины нет
		cookieStore.delete(CART_COOKIE)
		return { data: null, error: null }
	}

	const userCart = await cartRepository.findByUserId(session.user.id)

	if (userCart && userCart.id === guestCart.id) {
		// корзина уже одна (повторный вход) — cookie лишняя
		cookieStore.delete(CART_COOKIE)
		return { data: null, error: null }
	}

	if (!userCart) {
		// у юзера корзины нет — усыновление гостевой
		await cartRepository.adopt(guestCart.id, session.user.id)
		cookieStore.delete(CART_COOKIE)
		invalidateShop()
		return { data: null, error: null }
	}

	const guestItems = await cartRepository.listLines(guestCart.id)

	// слияние в транзакции (§5.10): qty суммируются с капом (cartRepository.bump —
	// одна точка, этап 17), промо юзера иначе гостя
	await withTransaction(async (tx) => {
		for (const line of guestItems) {
			await cartRepository.bump(userCart.id, line.product.id, line.qty, tx)
		}

		await cartRepository.setPromo(userCart.id, userCart.promoId ?? guestCart.promoId, tx)

		// гостевая корзина целиком — позиции уйдут по onDelete: cascade
		await cartRepository.delete(guestCart.id, tx)
	})

	cookieStore.delete(CART_COOKIE)
	invalidateShop()
	return { data: null, error: null }
}
