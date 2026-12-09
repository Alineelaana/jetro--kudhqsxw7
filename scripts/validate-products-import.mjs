/**
 * Validação do parser products-import-service contra o XLSX REAL do usuário
 * (granromanodescricao-82473.xlsx, baixado de message-attachments).
 * Uso: node scripts/validate-products-import.mjs <arquivo.xlsx>
 * NÃO grava nada na base — apenas roda a mesma lógica de parsing/validação.
 */
import { readFileSync } from 'node:fs'
import service from './load-products-import-service.mjs'

const filePath = process.argv[2]
if (!filePath) {
  console.error('Uso: node scripts/validate-products-import.mjs <arquivo.xlsx>')
  process.exit(1)
}

const buffer = readFileSync(filePath)
const fileLike = {
  name: filePath,
  arrayBuffer: async () =>
    buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength),
}
const parsed = await service.parseProductsWorkbook(fileLike)

console.log(`Aba: "${parsed.sheetName}" | Cabeçalho detectado na linha ${parsed.headerRowIndex}`)
console.log(
  `Colunas nomeadas: ${parsed.headers.filter(Boolean).length} | __EMPTY ignoradas: ${parsed.emptyColumnCount} | não reconhecidas: ${parsed.unmappedHeaders.length}`,
)
console.log(
  `Linhas de produto: ${parsed.rows.length} | válidas: ${parsed.validCount} | com erro: ${parsed.errorCount} | ignoradas (título/rodapé/branco): ${parsed.skippedRowCount}`,
)
if (parsed.unmappedHeaders.length) {
  console.log(
    `Colunas não reconhecidas (resumo): ${parsed.unmappedHeaders.slice(0, 15).join(', ')}${parsed.unmappedHeaders.length > 15 ? ` — e mais ${parsed.unmappedHeaders.length - 15}` : ''}`,
  )
}
for (const row of parsed.rows.filter((r) => r.errors.length > 0).slice(0, 8)) {
  console.log(`  Linha ${row.rowNumber} (${row.code || 'sem código'}): ${row.errors.join(' | ')}`)
}
const dupCount = parsed.rows.filter((r) => r.duplicatedInSheet).length
console.log(`Duplicadas na planilha: ${dupCount}`)
console.log('\nAmostra de 5 produtos:')
for (const row of parsed.rows.slice(0, 5)) {
  console.log(
    `  linha ${row.rowNumber} | código=${row.code} | nome=${(row.data.name || '').slice(0, 50)} | un=${row.data.unit || ''} | ncm=${row.data.ncm || ''} | origem=${row.data.origin || ''} | marca=${row.data.brand || ''} | pesoLiq=${row.data.weight_net || ''}`,
  )
}
if (parsed.validCount < 55) {
  console.error(`\nFALHOU: esperado ~58-60 linhas válidas, obtido ${parsed.validCount}`)
  process.exit(1)
}
console.log('\nOK: parser validado contra o arquivo real.')
