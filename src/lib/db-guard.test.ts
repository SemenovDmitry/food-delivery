import { readdirSync, readFileSync } from 'node:fs'
import { join, posix, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * Гвард слоя данных: сырые вызовы drizzle (`db.<op>` / `tx.<op>` для
 * select/insert/update/delete/execute) разрешены ТОЛЬКО в `src/queries/**`
 * (репозитории) и `src/db/**` (движок + сидер). Любая новая сырая цепочка
 * в lib/actions/components = падение этого теста: вынести в метод
 * репозитория queries/* рядом с родственными (словарь — GLOSSARY
 * «Именование запросов»).
 *
 * `db.transaction` НЕ флагается — владелец операции легально открывает
 * транзакцию у себя, а тело зовёт методы репозиториев (прецедент
 * cartRepository.bump / paymentRepository.cancelTimedOut: метод принимает
 * tx: DbExecutor первым параметром).
 */

const EXTENSIONS = new Set(['.ts', '.tsx', '.mts', '.mjs', '.js'])
const SCAN_DIRS = ['src', 'ws-gateway/src', '.storybook', 'e2e']

/** Префиксы-allowlist (posix-путь от корня репо): слой данных целиком */
const ALLOWED_PREFIXES = ['src/queries/', 'src/db/']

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

/** Грубая чистка комментариев (блочные и строчные в начале строки) — докстринги с примерами не шумят */
function stripComments(code: string): string {
	return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '')
}

/** Иглы собираются в рантайме — литералы в этом файле сами совпали бы с поиском */
const OPS = ['select', 'insert', 'update', 'delete', 'execute'] as const
const NEEDLES = OPS.flatMap((op) => [['db', op].join('.'), ['tx', op].join('.')])

describe('db-guard — сырые вызовы drizzle только в слое данных', () => {
	it('каждый файл с сырыми db/tx-вызовами — под allowlist-префиксом', () => {
		const paths = SCAN_DIRS.flatMap((dir) => collectFiles(join(ROOT, dir)))

		const offenders = paths
			.map((full) => posix.join(...relative(ROOT, full).split(/[\\/]/)))
			.filter((rel) => !ALLOWED_PREFIXES.some((prefix) => rel.startsWith(prefix)))
			.filter((rel) => {
				const code = stripComments(readFileSync(join(ROOT, rel), 'utf8'))
				return NEEDLES.some((needle) => code.includes(needle))
			})
			.map((rel) => `  ${rel}`)

		expect(
			offenders.join('\n'),
			offenders.length
				? 'Сырые вызовы drizzle вне слоя данных — вынеси в именованный примитив src/queries/*'
				: 'noop',
		).toBe('')
	})
})
