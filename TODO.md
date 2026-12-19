# TODO

Закладки-вопросы `// TODO: WAT` — места, которые непонятны и требуют разбора.
Найти все: `grep -rn "TODO: WAT" src/`.

- [ ] [src/components/shop/support-chat.tsx:60](src/components/shop/support-chat.tsx#L60) —
      перед `SupportChat`: плавающий виджет чата (WS + история по клику, записи через
      WS-релей, отправитель рендерит из эха) — сформулировать, что именно «WAT».

## Задачи

- [ ] **Убрать копейки** — перестать хранить деньги в копейках, перейти на рубли
      (GLOSSARY «Копейка»). Хвосты двойного счёта, которые при этом уйдут:
      transform ×100 в `productFormSchema.priceRubles` и серверная схема без
      transform'ов (`lib/schemas/product.ts`, §5.31), `price / 100` в
      `prepareInitialValues` (product-form), `formatPrice` (÷100 в `lib/format.ts`),
      рубль→копейка transform в `deliverySettingsServerSchema` (settings).
      Колонки к пересчёту (÷100, миграция с данными): `products.price`,
      `order_items.price`, `orders.discountAmount`, `orders.deliveryFee`,
      `promotions.minTotal`, `payments.amount` + значения настроек
      `delivery_fee`/`free_delivery_threshold` в `settings` (key/value — текст).
      ⚠️ `promotions.discountValue` — только fixed-строки (percent хранит 1–99,
      это не деньги — слепое ÷100 испортит проценты).
      Попутно: сидер (цены), демо-данные в AGENTS.md §4, `counter` корзины.

## Записать в AGENTS.md — правила для агентов

- [ ] **Комментарии — только для сложного**: не писать докстринги/комментарии
      несложным компонентам — самодостаточное имя и пропсы читаются сами;
      комментировать лишь нетривиальные решения и инварианты. Прецедент:
      докстринги `ChipLink`/`OrdersFilters` вычищены пользователем (2026-12-19).
- [ ] **Типы — не обобщать**: не терять типы и не расширять их до `string`/`number`,
      выводить самый точный там, где он существует. Пример (2026-12-19): у
      `OrdersFilters`/`OrdersTable`/`getAdminOrders` был `status: string`, хотя схемой
      задан union — восстановлен `OrdersStatusFilter`
      (`z.infer<typeof ordersListParamsSchema>['status']` из `lib/schemas/admin-list.ts`),
      доведён до пропсов компонентов и query-параметра, `GROUP_FILTERS` приколот
      `satisfies` (опечатка в токене ловится на компиляции, а не молча уходит в
      `.catch('all')` схемы).
