import { readdirSync, readFileSync } from 'node:fs'
import { join, posix, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * Гвард env-чтений: process.env в коде разрешён ТОЛЬКО в файл-allowlist'е ниже
 * (GLOSSARY «Env-схема»). lib/env.ts — серверная zod-схема, lib/public-env.ts —
 * клиентские NEXT_PUBLIC_* (инлайн на build, §5.32-г). Любое новое прямое
 * чтение = падение этого теста: добавить в allowlist с обоснованием или перейти
 * на `env` из lib/env.ts / константу из lib/public-env.ts.
 *
 * Тест файл-уровневый (не построчный) — дешёвый и достаточный: легитимные
 * зоны стабильны, построчный контроль избыточен.
 */

const EXTENSIONS = new Set(['.ts', '.tsx', '.mts', '.mjs', '.js'])
const SCAN_DIRS = ['src', 'ws-gateway/src', 'scripts', 'e2e', '.storybook']
const ROOT_CONFIGS = [
	'next.config.ts',
	'drizzle.config.ts',
	'playwright.config.ts',
	'vitest.config.mts',
]

/** Файл (posix-путь от корня репо) → обоснование прямого чтения process.env */
const ALLOWLIST: Record<string, string> = {
	// ── санкционированные env-модули ──
	'src/lib/env.ts': 'сама zod-схема + NEXT_PHASE/NODE_ENV-гварды + BUILD_FALLBACK-цепочки',
	'src/lib/public-env.ts': 'клиентский NEXT_PUBLIC_* — инлайн на build (§5.32-г)',
	'ws-gateway/src/env.ts': 'env-схема шлюза (отдельный процесс)',
	// ── Next-инфраструктура вне модульного графа приложения ──
	'src/instrumentation.ts':
		'литералы NEXT_RUNTIME/NEXT_PHASE — §5.38 (статический import env тянет env/logger в Edge-бандл)',
	'next.config.ts': 'конфиг исполняется до модульного графа (S3-цепочка для remotePatterns)',
	// ── флаги тест-раннеров ──
	'src/lib/actions/kit.ts': 'флаг VITEST — контекст тест-раннера, не конфигурация',
	'playwright.config.ts': 'e2e-оркестратор (E2E_DATABASE_URL, INTERNAL_API_SECRET, CI)',
	'e2e/helpers.ts': 'E2E_* тест-переменные',
	'e2e/p3-complex.spec.ts': 'E2E_DATABASE_URL — прямое подключение postgres для assert',
	// ── plain node вне бандла Next (.mjs не импортирует TS-модуль) ──
	'scripts/migrate.mjs': 'CMD контейнера до server.js — fail-fast DATABASE_URL',
	'scripts/e2e-run.mjs': 'e2e-оркестратор: парсинг .env и запись env дочерним процессам',
	'scripts/e2e-db-setup.mjs': 'e2e-оркестратор: спред env в migrate/seed',
	'drizzle.config.ts': 'drizzle-kit (dev, DATABASE_URL с dev-фолбэком)',
}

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

/** Грубая чистка комментариев (блочные и строчные в начале строки) — URL внутри строк не трогаем */
function stripComments(code: string): string {
	return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '')
}

/** Игла собирается в рантайме — литерал в этом файле сам совпал бы с поиском */
const NEEDLE = ['process', 'env'].join('.')

describe('env-guard — прямые env-чтения только в allowlist (GLOSSARY «Env-схема»)', () => {
	it('каждый файл с env-чтением — в allowlist, каждый allowlist-файл существует', () => {
		const paths = SCAN_DIRS.flatMap((dir) => collectFiles(join(ROOT, dir))).concat(
			ROOT_CONFIGS.map((f) => join(ROOT, f)),
		)

		const relPaths = paths.map((full) => posix.join(...relative(ROOT, full).split(/[\\/]/)))

		const offenders = relPaths
			.filter((rel) => !ALLOWLIST[rel])
			.filter((rel) => stripComments(readFileSync(join(ROOT, rel), 'utf8')).includes(NEEDLE))
			.map((rel) => `  ${rel} — нет в allowlist`)

		const missing = Object.keys(ALLOWLIST).filter((rel) => !relPaths.some((p) => p === rel))

		expect(
			[...offenders, ...missing].join('\n'),
			offenders.length
				? 'Прямые env-чтения вне allowlist — добавь с обоснованием или перейди на env/lib/public-env.ts'
				: 'Allowlist указывает на несуществующие файлы — удали строки',
		).toBe('')
	})
})
