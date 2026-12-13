import { NotFound } from '@/components/shop/not-found'

export default function OrderNotFound() {
	return (
		<NotFound>
			<NotFound.Emoji>🧾</NotFound.Emoji>
			<NotFound.Title>Заказ не найден</NotFound.Title>
			<NotFound.Description>
				Проверьте ссылку — она должна быть из квитанции заказа.
			</NotFound.Description>
		</NotFound>
	)
}
