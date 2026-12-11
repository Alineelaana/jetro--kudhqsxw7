/**
 * Fixture de teste do parser de Importação de Produtos — reproduz a estrutura
 * reportada na planilha Gran_Romano_Descricao.xlsx (Sankhya/TGFPRO, 2ª aba):
 * título decorativo na linha 1, cabeçalho só na linha 3, colunas extras sem
 * título (__EMPTY) e 58 produtos. Gerado com a biblioteca xlsx do projeto.
 * Uso: node scripts/make-products-import-fixture.mjs [saida.xlsx]
 */
import * as XLSX from 'xlsx'
import { writeFileSync } from 'node:fs'

const outPath = process.argv[2] ?? 'scripts/fixtures/gran-romano-fixture.xlsx'

// 1ª aba (ignorada pelo parser)
const capa = [['Gran Romano'], ['Relação de produtos'], []]

const header = [
  'COD_PROD', // título decorativo acima do cabeçalho real (coluna A)
  'REFERENCIA',
  'DESCRPROD',
  'CODVOL',
  'COD_GRUPO',
  'QT_EMBALAGEM',
  'PESO_LIQ',
  'PESO_BRUT',
  'COD_BARRA',
  'NCM',
  'ORIGPROD',
  'CST_ICMS',
  'CFOP',
  'CEST',
  'ALIQ_ICMS',
  'ALIQ_IPI',
  'ALIQ_PIS',
  'ALIQ_COFINS',
  'VL_PRECO',
  'COD_LINHA',
  'USUARIO',
  'DT_CADASTRO',
]

const rows = [header]
const unidades = ['UN', 'PC', 'CX', 'KG', 'FD', 'MT']
const origens = ['0', '0', '0', '2', '1', '8']
const cstcsosn = ['00', '40', '102', '500', '00', '60']
for (let i = 1; i <= 58; i++) {
  const ean = String(7890000000000 + i * 7)
  rows.push([
    i, // COD_PROD (extra, sem campo no Huram)
    ean, // REFERENCIA = código do produto no Huram
    `PRODUTO GRAN ROMANO ${String(i).padStart(3, '0')} — ITEM DE TESTE`,
    unidades[i % unidades.length],
    `G${(i % 9) + 1}`,
    String(i % 12 === 0 ? 20 : i % 6),
    (0.1 + i * 0.05).toFixed(3).replace('.', ','),
    (0.15 + i * 0.06).toFixed(3).replace('.', ','),
    ean,
    String(10000000 + i * 13).slice(0, 8),
    origens[i % origens.length],
    cstcsosn[i % cstcsosn.length],
    String(5100 + (i % 6) * 2),
    i % 3 === 0 ? String(2000000 + i) : '',
    String((i % 4) * 7 + 7).replace(/^/, '') + '%',
    i % 5 === 0 ? '0' : '5,0',
    '1,65',
    '7,60',
    (10 + i * 0.37).toFixed(2).replace('.', ','),
    `L${i % 5}`,
    'JETRO',
    '01/12/2026',
  ])
}

// Duas linhas com problema proposital (motivo real por linha no preview)
rows[10][9] = '12345' // NCM com menos de 8 dígitos
rows[20][2] = '' // descrição obrigatória faltando
rows[30][1] = rows[31][1] // REFERENCIA duplicada na própria planilha

// Rodapé decorativo (deve ser ignorado)
const footer = ['', '', 'Consulta realizada em 09/12/2026 às 14:32 — Gran Romano S/A']

const wb = XLSX.utils.book_new()
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(capa), 'Capa')
XLSX.utils.book_append_sheet(
  wb,
  XLSX.utils.aoa_to_sheet([[], rows[0], ...rows.slice(1), footer]),
  'Produtos',
)
writeFileSync(outPath, XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }))
console.log(
  `Fixture gravada em ${outPath} (aba "Produtos" com ${rows.length - 1} linhas de produto)`,
)
