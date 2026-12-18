# TODO

Закладки-вопросы `// TODO: WAT` — места, которые непонятны и требуют разбора.
Найти все: `grep -rn "TODO: WAT" src/`.

- [ ] [src/components/shop/header/components/auth-area.tsx:33](src/components/shop/header/components/auth-area.tsx#L33) —
      перед `onSignOut`: логика выхода инлайн в компоненте (`authClient.signOut` → `/` → `refresh`),
      при этом `hooks/use-sign-out.ts` с той же логикой не используется никем —
      решить: удалить хук или вернуть его использование.
- [ ] [src/components/shop/support-chat.tsx:60](src/components/shop/support-chat.tsx#L60) —
      перед `SupportChat`: плавающий виджет чата (WS + история по клику, записи через
      WS-релей, отправитель рендерит из эха) — сформулировать, что именно «WAT».
- [ ] [src/components/shop/header/hooks/use-search-menu.ts:13](src/components/shop/header/hooks/use-search-menu.ts#L13) —
      перед `useSearchMenu`: ленивая загрузка меню для подсказок (guard через ref,
      молчаливая деградация при сбое) — сформулировать, что именно «WAT».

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
