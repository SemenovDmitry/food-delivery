import { NotFound } from '@/components/shop/not-found'

export default function ProductNotFound() {
	return (
		<NotFound>
			<NotFound.Emoji>🍕</NotFound.Emoji>
			<NotFound.Title>Товар не найден</NotFound.Title>
			<NotFound.Description>
				Возможно, ссылка устарела или товар убрали из меню.
			</NotFound.Description>
		</NotFound>
	)
}
