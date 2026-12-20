import { readdirSync, readFileSync } from 'node:fs'
import { join, posix, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * Гвард слоя данных. Два инварианта:
 *
 * 1. Сырые вызовы drizzle (`db.<op>` / `tx.<op>` для
 *    select/insert/update/delete/execute) разрешены ТОЛЬКО в `src/queries/**`
 *    (репозитории) и `src/db/**` (движок + сидер). Любая новая сырая цепочка
 *    в lib/actions/components = падение этого теста: вынести в метод
 *    репозитория queries/* рядом с родственными (словарь — GLOSSARY
 *    «Именование запросов»). Матч — по коду без пробелов: многострочная
 *    цепочка `await db
.select(...)` ловится так же, как однострочная
 *    (урок confirm-роута: подстрочный `db.select` её не видел); lookbehind
 *    отсекает суффиксы вида `paymentDb.select`.
 *
 * 2. Импорт сырого хендла (`import { db } from '@/db'`) — только слой данных
 *    плюс `src/lib/auth.ts` (шов better-auth: drizzleAdapter(db) принимает
 *    сырой инстанс). Вне слоя данных владельцы транзакций зовут
 *    `withTransaction`, примитивы — методы репозиториев; типы (DbExecutor/
 *    DbTx) и `@/db/schema` разрешены всегда.
 *
 * `db.transaction` НЕ флагается — он существует ТОЛЬКО в db/index.ts
 * (withTransaction); владельцы операций в lib зовут withTransaction, а методы
 * репозиториев берут исполнитель из контекста — currentExecutor() возвращает
 * tx внутри scope, глобальный пул снаружи (ambient-транзакции, AsyncLocalStorage;
 * 2026-12-20). Сырой `tx.<op>` остаётся валиден в queries/** (телах репозиториев).
 */

const EXTENSIONS = new Set(['.ts', '.tsx', '.mts', '.mjs', '.js'])
const SCAN_DIRS = ['src', 'ws-gateway/src', '.storybook', 'e2e']

/** Префиксы-allowlist (posix-путь от корня репо): слой данных целиком */
const ALLOWED_PREFIXES = ['src/queries/', 'src/db/']

/** Импорт сырого db: слой данных + шов better-auth (drizzleAdapter требует инстанс) */
const DB_IMPORT_ALLOWLIST = [...ALLOWED_PREFIXES, 'src/lib/auth.ts']

/** Корень репо = родитель src/ (тест лежит в src/lib) */
const ROOT = fileURLToPath(new URL('../..', import.meta.url))

function collectFiles(dir: string): string[] {
	const out: string[] = []
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue
		const full = join(dir, entry.name)
		if (entry.isDirectory()) out.push(...collectFiles(full))
		else if (EXTENSIONS.has(posix.extname(entry.name))) out.push(full)
	}
	return out
}

/** Чистка комментариев (блочные и строчные в начале строки) — докстринги с примерами не шумят */
function stripComments(code: string): string {
	return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '')
}

/** Сырые db/tx-вызовы собираются в рантайме — литералы в этом файле сами не матчатся */
const RAW_OP = /(?<![A-Za-z0-9_$])(?:db|tx)\.(?:select|insert|update|delete|execute)/

/** Импорт сырого db в списке спецификаторов '@/db' (импорт-гвард) */
const DB_IMPORT = /import\s*\{[^}]*\bdb\b[^}]*\}\s*from\s*['"]@\/db['"]/

describe('db-guard — слой данных закрыт', () => {
	it('каждый файл с сырыми db/tx-вызовами — под allowlist-префиксом', () => {
		const paths = SCAN_DIRS.flatMap((dir) => collectFiles(join(ROOT, dir)))

		const offenders = paths
			.map((full) => posix.join(...relative(ROOT, full).split(/[\\/]/)))
			.filter((rel) => !ALLOWED_PREFIXES.some((prefix) => rel.startsWith(prefix)))
			.filter((rel) => {
				// пробелы схлопываются: многострочные цепочки ловятся как однострочные
				const code = stripComments(readFileSync(join(ROOT, rel), 'utf8')).replace(/\s+/g, '')
				return RAW_OP.test(code)
			})
			.map((rel) => `  ${rel}`)

		expect(
			offenders.join('\n'),
			offenders.length
				? 'Сырые вызовы drizzle вне слоя данных — вынеси в именованный примитив src/queries/*'
				: 'noop',
		).toBe('')
	})

	it('import { db } из "@/db" — только слой данных и шов better-auth', () => {
		const paths = SCAN_DIRS.flatMap((dir) => collectFiles(join(ROOT, dir)))

		const offenders = paths
			.map((full) => posix.join(...relative(ROOT, full).split(/[\\/]/)))
			.filter((rel) => !DB_IMPORT_ALLOWLIST.some((prefix) => rel.startsWith(prefix)))
			.filter((rel) => DB_IMPORT.test(stripComments(readFileSync(join(ROOT, rel), 'utf8'))))
			.map((rel) => `  ${rel}`)

		expect(
			offenders.join('\n'),
			offenders.length
				? 'Импорт сырого db вне слоя данных — соло-запись через метод репозитория (дефолтный исполнитель), транзакции через withTransaction'
				: 'noop',
		).toBe('')
	})
})
