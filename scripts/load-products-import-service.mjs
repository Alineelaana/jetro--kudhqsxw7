/**
 * Ponte para rodar o products-import-service.ts (browser) em Node:
 * converte o TS na hora (esbuild transform) e stuba o client do PocketBase
 * (o serviço só o usa para gravar; o parsing não toca nele).
 */
import { transformSync } from 'esbuild'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const src = readFileSync(
  new URL('../src/services/products-import-service.ts', import.meta.url),
  'utf8',
)
const js = transformSync(src, { loader: 'ts', format: 'esm', target: 'node18' }).code

const tmpDir = mkdtempSync(join(tmpdir(), 'huram-import-'))
const tmpFile = join(tmpDir, 'products-import-service.mjs')
writeFileSync(tmpFile, js)

// Stub do client PocketBase (default export) — parsing não o usa
const stub = { collection: () => ({ getList: async () => ({ items: [] }) }) }
const stubFile = join(tmpDir, 'pocketbase-client-stub.mjs')
writeFileSync(stubFile, `export default ${JSON.stringify(stub)}\n`)

const rewritten = js.replace(
  'from "@/lib/pocketbase/client"',
  `from ${JSON.stringify(pathToFileURL(stubFile).href)}`,
)
writeFileSync(tmpFile, rewritten)

globalThis.window = globalThis
const mod = await import(pathToFileURL(tmpFile).href)
export default mod
