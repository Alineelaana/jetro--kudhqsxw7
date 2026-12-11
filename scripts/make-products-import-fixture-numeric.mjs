/**
 * Gera uma cópia da fixture com códigos de barras/REFERENCIA gravados como NÚMEROS
 * (não texto) — reproduz o caso real em que o Excel exibe EAN em notação científica
 * ("7.89876E+12") no texto formatado da célula.
 * Uso: node scripts/make-products-import-fixture-numeric.mjs [origem.xlsx] [saida.xlsx]
 */
import * as XLSX from 'xlsx'
import { readFileSync, writeFileSync } from 'node:fs'

const srcPath = process.argv[2] ?? 'scripts/fixtures/gran-romano-fixture.xlsx'
const outPath = process.argv[3] ?? 'scripts/fixtures/gran-romano-fixture-numeric.xlsx'

const wb = XLSX.read(readFileSync(srcPath), { type: 'buffer' })
const sheetName = wb.SheetNames[1]
/** @type {unknown[][]} */
const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: '' })
/** @type {string[]} */
const header = /** @type {unknown[]} */ (rows[1])
const refCol = header.indexOf('REFERENCIA')
const eanCol = header.indexOf('COD_BARRA')
const weightCol = header.indexOf('PESO_LIQ')

const out = [rows[0], header]
for (let i = 2; i < rows.length; i++) {
  const row = [.../** @type {unknown[]} */ (rows[i])]
  if (typeof row[refCol] === 'string' && row[refCol].length >= 12) {
    row[refCol] = Number(row[refCol])
    row[eanCol] = Number(row[eanCol])
  }
  if (typeof row[weightCol] === 'string' && row[weightCol].includes(',')) {
    row[weightCol] = Number(row[weightCol].replace(',', '.'))
  }
  out.push(row)
}

const wbOut = XLSX.utils.book_new()
XLSX.utils.book_append_sheet(wbOut, XLSX.utils.aoa_to_sheet(out), sheetName)
writeFileSync(outPath, XLSX.write(wbOut, { type: 'buffer', bookType: 'xlsx' }))
console.log(`Fixture numérica gravada em ${outPath}`)
