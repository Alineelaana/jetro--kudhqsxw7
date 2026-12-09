import pb from '@/lib/pocketbase/client'

/**
 * Serviço de IMPORTAÇÃO DE PRODUTOS (padrão Sankhya/TGFPRO)
 * - Lê a planilha XLSX no navegador via import dinâmico da lib `xlsx` (aba 2 = dados de cadastro).
 * - Detecção DINÂMICA da linha de cabeçalho: planilhas reais trazem linhas de título decorativas
 *   ("Cadastro completo de produtos Gran Romano") e colunas sem título (xlsx: __EMPTY) antes do
 *   cabeçalho verdadeiro — adotamos como cabeçalho a linha que contém as colunas-chave
 *   (REFERENCIA/Código + Descrição), e linhas puramente decorativas são descartadas (não contam
 *   como erro).
 * - Normaliza os cabeçalhos e mapeia para a coleção `products` (arquitetura mestre, migração 0319).
 * - Multitenancy: vínculo produto ↔ empresa via `product_company_links` (unique product_id+empresa_id).
 * - Upsert por código/REFERENCIA: atualiza o produto existente preservando campos não previstos
 *   na planilha (ex.: imagens) e grava/atualiza o vínculo com cada empresa selecionada.
 */

export interface ParsedImportRow {
  rowNumber: number
  code: string
  raw: Record<string, string>
  data: Record<string, string>
  errors: string[]
  duplicatedInSheet: boolean
}

export interface ParsedWorkbook {
  sheetName: string
  /** Linha (1-based) da aba onde o cabeçalho real foi detectado. */
  headerRowIndex: number
  headers: string[]
  unmappedHeaders: string[]
  /** Quantidade de colunas sem título (__EMPTY etc.) descartadas silenciosamente. */
  emptyColumnCount: number
  /** Linhas decorativas (título/rodapé, sem dados) descartadas antes da validação. */
  skippedRowCount: number
  rows: ParsedImportRow[]
  validCount: number
  errorCount: number
}

export interface EmpresaOption {
  id: string
  razaoSocial: string
  nomeExibicao: string
}

export interface ImportProgress {
  done: number
  total: number
  currentCode: string
}

export interface ImportResult {
  created: number
  updated: number
  linksCreated: number
  linksKept: number
  failures: { code: string; message: string }[]
}

// ---------------------------------------------------------------
// Mapeamento cabeçalho da planilha → campo da coleção `products`
// (alias já normalizado: sem acentos, pontuação e em caixa alta)
// ---------------------------------------------------------------
const FIELD_ALIASES: Record<string, string[]> = {
  code: [
    'COD',
    'CODIGO',
    'CODIGOPRODUTO',
    'CODIGOINTERNO',
    'CODREF',
    'REFERENCIA',
    'REF',
    'SKU',
    'CODPROD',
    'CODPRODSANKHYA',
    'CODIGOSANKHYA',
    'CODIGODEREFERENCIA',
    'CODIGOMERCADORIA',
  ],
  name: [
    'DESCRICAO',
    'DESCRICAOPRODUTO',
    'DESCRICAODOPRODUTO',
    'DESCRICAORESUMIDA',
    'NOME',
    'NOMEPRODUTO',
    'PRODUTO',
  ],
  description_complementar: ['DESCRICAOCOMPLETA', 'COMPLEMENTO', 'DESCRICAOCOMPLEMENTAR'],
  ncm: ['NCM', 'NCMSH', 'CLASSIFICACAOFISCALNCM'],
  ean: [
    'EAN',
    'EAN13',
    'CODIGOBARRAS',
    'CODIGODEBARRAS',
    'GTIN',
    'CODIGOEAN',
    'CODIGOEAN13',
    'BARRAS',
  ],
  dun14: ['DUN14', 'GTIN14', 'DUN'],
  unit: ['UN', 'UNID', 'UNIDADE', 'UND', 'UM', 'SIGLAUNIDADE', 'UNIDADEMEDIDA'],
  origin: ['ORIGEM', 'ORIGEMMERCADORIA', 'ORIGEMPRODUTO'],
  cst_csosn: ['CST', 'CSOSN', 'CSTCSOSN', 'CSTICMS', 'CSOSNICMS', 'CSTICMSECSOSN'],
  cfop: ['CFOP', 'CFOPSAIDA', 'CFOPVENDA'],
  cest: ['CEST'],
  icms_aliquot: ['ALIQUOTAICMS', 'ICMSALIQ', 'ALIQICMS', 'ICMSALIQUOTA', 'PERCENTUALICMS', 'ICMS'],
  ipi: ['IPI', 'ALIQUOTAIPI', 'ALIQIPI', 'PERCENTUALIPI'],
  pis: ['PIS', 'ALIQUOTAPIS', 'ALIQPIS', 'PERCENTUALPIS'],
  cofins: ['COFINS', 'ALIQUOTACOFINS', 'ALIQCOFINS', 'PERCENTUALCOFINS'],
  price: [
    'PRECO',
    'PRECOVENDA',
    'PRECOUNITARIO',
    'PRECODEVENDA',
    'VALOR',
    'VALORVENDA',
    'VLUNITARIO',
    'VRUNIT',
    'VALORUNITARIO',
  ],
  cost_price: ['PRECOCUSTO', 'PRECODECUSTO', 'CUSTO', 'CUSTOUNITARIO', 'CUSTOULTIMO', 'VLCUSTO'],
  profit_margin: ['MARGEM', 'MARGEMLUCRO', 'MARGEMDELUClucro', 'MARGEMDELLUCRO', 'PERCENTUALLUCRO'],
  category: ['GRUPO', 'GRUPOPRODUTO', 'CATEGORIA', 'FAMILIA'],
  subcategory: ['SUBGRUPO', 'SUBCATEGORIA', 'SUBFAMILIA'],
  brand: ['MARCA', 'CODMARCA', 'NOMEMARCA'],
  fabricante: ['FABRICANTE'],
  modelo: ['MODELO'],
  main_supplier: ['FORNECEDOR', 'FORNECEDORPRINCIPAL', 'RAZAOSOCIALFORNECEDOR'],
  supplier_product_code: ['CODFORNECEDOR', 'CODIGOFORNECEDOR', 'CODFORN'],
  manufacturer_code: ['CODFABRICANTE', 'CODIGOFABRICANTE', 'CODFAB'],
  weight_net: ['PESOLIQUIDO', 'PESOLIQ', 'PESONET', 'PESOLIQUIDOG'],
  weight_gross: ['PESOBRUTO', 'PESOBR', 'PESOGROSS', 'PESOBRUTOG'],
  packaging_qty: [
    'QTDEMBALAGEM',
    'QTDCAIXA',
    'UNIDADESPORCAIXA',
    'MASTERCASE',
    'QTDEPORCAIXA',
    'QTDMASTER',
    'QTDEMB',
  ],
  location: ['LOCALESTOQUE', 'LOCAL', 'LOCALIZACAO', 'ENDERECOESTOQUE'],
  internal_observations: ['OBSERVACAO', 'OBS', 'OBSERVACOES', 'OBSERVACAOINTERNA'],
}

/**
 * Aliases Sankhya/TGFPRO (nomes reais da planilha do usuário) que entram como FALLBACK:
 * o alias específico tem prioridade quando a mesma célula alimenta dois campos
 * (ex.: CODVOL → unit e UNIDADE → dim_unit).
 */
const FIELD_FALLBACK_ALIASES: Partial<Record<string, string[]>> = {
  code: ['CODPROD'],
  name: ['DESCRPROD'],
  description_complementar: ['COMPLDESC'],
  unit: ['CODVOL', 'CODVOLCOMPRA'],
  origin: ['ORIGPROD'],
  dim_length: ['ALTURA'],
  dim_width: ['LARGURA'],
  dim_depth: ['ESPESSURA'],
  dim_unit: ['UNIDADE'],
  weight_gross: ['PESOBRUTO'],
  weight_net: ['PESOLIQ'],
}

/** Colunas-chave que identificam a linha de cabeçalho real da aba. */
const HEADER_KEY_ALIASES = [...FIELD_ALIASES.code, ...FIELD_ALIASES.name]
const HEADER_SECONDARY_ALIASES = [...HEADER_KEY_ALIASES, 'NCM', 'CODVOL', 'ORIGPROD', 'CODIPI']

/** Colunas sem título geradas pelo SheetJS para células órfãs (__EMPTY, __EMPTY_1...). */
const EMPTY_COLUMN_PATTERN = /^__EMPTY(_\d+)?$/

const ITEM_TYPE_VALUES = [
  'Não Classificado',
  'Matéria-prima',
  'Embalagem',
  'Produto Acabado',
  'Insumo',
  'Componente',
  'Subproduto',
]

// Campos cujo valor decimal usa vírgula na planilha (normalizar para ponto)
const DECIMAL_FIELDS = new Set([
  'price',
  'cost_price',
  'profit_margin',
  'icms_aliquot',
  'ipi',
  'pis',
  'cofins',
  'weight_net',
  'weight_gross',
])

function normHeader(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
}

function resolveFieldForHeader(norm: string): string | null {
  for (const [fieldName, aliases] of Object.entries(FIELD_ALIASES)) {
    if (aliases.includes(norm)) return fieldName
  }
  for (const [fieldName, aliases] of Object.entries(FIELD_FALLBACK_ALIASES)) {
    if (aliases?.includes(norm)) return fieldName
  }
  return null
}

function buildHeaderMap(headers: string[]): {
  map: Record<string, string>
  unmapped: string[]
  emptyColumnCount: number
} {
  const map: Record<string, string> = {}
  const unmapped: string[] = []
  let emptyColumnCount = 0
  for (const header of headers) {
    // Colunas sem título (__EMPTY*) são descartadas silenciosamente (só contadas),
    // para não poluir a lista de colunas ignoradas com centenas de entradas.
    if (EMPTY_COLUMN_PATTERN.test(header)) {
      emptyColumnCount++
      continue
    }
    const norm = normHeader(header)
    if (!norm) {
      emptyColumnCount++
      continue
    }
    const field = resolveFieldForHeader(norm)
    if (field && !map[norm]) {
      map[norm] = field
    } else if (!field) {
      unmapped.push(header)
    }
  }
  return { map, unmapped, emptyColumnCount }
}

/**
 * Detecta a linha de cabeçalho real da aba: varre as primeiras linhas (via sheet_to_json
 * com header:1, matriz bruta) e adota como cabeçalho a primeira que contiver as colunas-chave
 * (código/REFERENCIA + descrição) — ignora linhas de título decorativas e linhas em branco.
 * Retorna null quando nenhuma linha qualifica (aba sem dados no padrão esperado).
 */
function detectHeaderRow(matrix: unknown[][]): { index: number; headers: string[] } | null {
  for (let i = 0; i < matrix.length; i++) {
    const cells = matrix[i] ?? []
    const normalized = cells.map((c) => normHeader(c))
    const nonEmpty = normalized.filter(Boolean)
    if (nonEmpty.length < 2) continue // linha decorativa/vazia (título com 1 célula preenchida)
    const primaryHits = normalized.filter((h) => h && HEADER_KEY_ALIASES.includes(h)).length
    const secondaryHits = normalized.filter((h) => h && HEADER_SECONDARY_ALIASES.includes(h)).length
    // Cabeçalho real: ao menos uma coluna-chave + outra coluna conhecida (ex.: NCM/CODVOL)
    if (primaryHits >= 1 && secondaryHits >= 2) {
      return { index: i, headers: cells.map((c) => String(c ?? '').trim()) }
    }
  }
  return null
}

/**
 * Uma linha de dados é decorativa (título/rodapé) quando é texto solto: nenhuma coluna
 * reconhecida, ou pouquíssimas células preenchidas e sem código (um produto real tem
 * código + descrição + demais atributos preenchidos; título/rodapé não tem código).
 */
function isDecorativeRow(filledCount: number, data: Record<string, string>): boolean {
  if (Object.keys(data).length === 0) return true
  return !data.code && filledCount <= 2
}

function normalizeDecimal(value: string): string {
  const v = value.trim()
  if (!v) return ''
  if (v.includes(',') && v.includes('.')) {
    return v.replace(/\./g, '').replace(',', '.')
  }
  if (v.includes(',')) return v.replace(',', '.')
  return v
}

function truthy(value: string): boolean {
  const v = normHeader(value)
  return ['S', 'SIM', 'ATIVO', '1', 'TRUE', 'X', 'VERDADEIRO'].includes(v)
}

function onlyDigits(value: string): string {
  return value.replace(/\D/g, '')
}

function validateFiscal(row: ParsedImportRow): void {
  const data = row.data
  if (data.ncm && onlyDigits(data.ncm).length !== 8) {
    row.errors.push(`NCM "${data.ncm}" inválido — deve ter 8 dígitos`)
  }
  if (data.cest && onlyDigits(data.cest).length !== 7) {
    row.errors.push(`CEST "${data.cest}" inválido — deve ter 7 dígitos`)
  }
  if (data.cfop) {
    const cfop = onlyDigits(data.cfop)
    if (cfop.length !== 4 || !'1-7'.includes(cfop[0] || '')) {
      row.errors.push(`CFOP "${data.cfop}" inválido — deve ter 4 dígitos iniciando de 1 a 7`)
    }
  }
  if (data.ean) {
    const ean = onlyDigits(data.ean)
    if (![8, 12, 13, 14].includes(ean.length)) {
      row.errors.push(`EAN "${data.ean}" inválido — deve ter 8, 12, 13 ou 14 dígitos`)
    }
  }
  for (const field of ['icms_aliquot', 'ipi', 'pis', 'cofins', 'price', 'cost_price']) {
    const v = data[field]
    if (v && Number.isNaN(Number(v))) {
      row.errors.push(`Valor numérico inválido em ${FIELD_LABELS[field] ?? field}: "${v}"`)
    }
  }
}

/** Lê a planilha no navegador (import dinâmico) e normaliza as linhas da aba de dados. */
export async function parseProductsWorkbook(file: File): Promise<ParsedWorkbook> {
  const XLSX = await import('xlsx')
  const buffer = await file.arrayBuffer()
  const workbook = XLSX.read(buffer, { type: 'array' })

  // Regra do usuário: os dados de cadastro estão na SEGUNDA aba; com uma única aba, usa-se ela.
  const sheetName =
    workbook.SheetNames.length >= 2 ? workbook.SheetNames[1] : workbook.SheetNames[0]
  const sheet = workbook.Sheets[sheetName]
  if (!sheet) {
    throw new Error('Não foi possível ler a aba de dados da planilha.')
  }

  // Matriz bruta (header:1) para detectar DINAMICAMENTE a linha de cabeçalho real —
  // planilhas do Sankhya trazem linhas de título decorativas antes dos cabeçalhos.
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    raw: false,
  })
  const detected = detectHeaderRow(matrix)
  if (!detected) {
    throw new Error(
      'Não encontramos a linha de cabeçalho na aba de dados: procure as colunas Código/REFERENCIA (ou CODPROD) e Descrição (ou DESCRPROD). Confira se o arquivo é a planilha padrão Sankhya/TGFPRO.',
    )
  }
  const headers = detected.headers
  const { map, unmapped, emptyColumnCount } = buildHeaderMap(headers)

  // Colunas nomeadas (ignora as __EMPTY* e as sem título, que só entram na contagem)
  const namedColumns = headers
    .map((header, colIndex) => ({ header, colIndex }))
    .filter((c) => c.header !== '' && !EMPTY_COLUMN_PATTERN.test(c.header))

  const rows: ParsedImportRow[] = []
  let skippedRowCount = 0
  for (let i = detected.index + 1; i < matrix.length; i++) {
    const cells = matrix[i] ?? []
    const raw: Record<string, unknown> = {}
    let filled = 0
    for (const { header, colIndex } of namedColumns) {
      const value = String(cells[colIndex] ?? '').trim()
      if (!value) continue
      raw[header] = value
      filled++
    }
    if (filled === 0) {
      skippedRowCount++ // linha em branco (separadora/rodapé) — não é erro
      continue
    }
    const parsedRow = buildParsedRow(raw, i + 1, map)
    // Linha decorativa (título/rodapé): texto solto sem código — ignorada, sem contar como erro.
    if (isDecorativeRow(filled, parsedRow.data)) {
      skippedRowCount++
      continue
    }
    finalizeParsedRow(parsedRow)
    rows.push(parsedRow)
  }
  markDuplicatesInSheet(rows)

  const validCount = rows.filter((r) => r.errors.length === 0).length
  return {
    sheetName,
    headerRowIndex: detected.index + 1,
    headers,
    unmappedHeaders: unmapped,
    emptyColumnCount,
    skippedRowCount,
    rows,
    validCount,
    errorCount: rows.length - validCount,
  }
}

/** Rótulos dos campos reconhecidos (passo de conferência do mapeamento na tela). */
export const FIELD_LABELS: Record<string, string> = {
  code: 'Código/Referência',
  name: 'Descrição (nome)',
  description_complementar: 'Descrição complementar',
  ncm: 'NCM',
  ean: 'EAN/GTIN',
  dun14: 'DUN-14',
  unit: 'Unidade',
  origin: 'Origem',
  cst_csosn: 'CST/CSOSN',
  cfop: 'CFOP',
  cest: 'CEST',
  icms_aliquot: 'Alíquota ICMS (%)',
  ipi: 'IPI (%)',
  pis: 'PIS (%)',
  cofins: 'COFINS (%)',
  price: 'Preço de venda',
  cost_price: 'Preço de custo',
  profit_margin: 'Margem (%)',
  category: 'Grupo/Família',
  subcategory: 'Subgrupo',
  brand: 'Marca',
  fabricante: 'Fabricante',
  modelo: 'Modelo',
  main_supplier: 'Fornecedor',
  supplier_product_code: 'Código do fornecedor',
  manufacturer_code: 'Código do fabricante',
  weight_net: 'Peso líquido',
  weight_gross: 'Peso bruto',
  packaging_qty: 'Qtd. por embalagem',
  location: 'Local de estoque',
  internal_observations: 'Observação interna',
}

export const ALL_IMPORT_FIELDS = Object.keys(FIELD_LABELS)

/** Sugestão automática de mapeamento cabeçalho→campo ('' = coluna ignorada). */
export function suggestMapping(headers: string[]): Record<string, string> {
  const realHeaders = headers.filter((h) => h !== '' && !EMPTY_COLUMN_PATTERN.test(h))
  const { map } = buildHeaderMap(realHeaders)
  const suggestion: Record<string, string> = {}
  for (const header of realHeaders) {
    suggestion[header] = map[normHeader(header)] ?? ''
  }
  return suggestion
}

function buildParsedRow(
  raw: Record<string, unknown>,
  rowNumber: number,
  map: Record<string, string>,
): ParsedImportRow {
  const parsed: ParsedImportRow = {
    rowNumber,
    code: '',
    raw: {},
    data: {},
    errors: [],
    duplicatedInSheet: false,
  }
  for (const [header, value] of Object.entries(raw)) {
    const str = String(value ?? '').trim()
    parsed.raw[header] = str
    const field = map[normHeader(header)]
    if (!field || !str) continue
    parsed.data[field] = DECIMAL_FIELDS.has(field) ? normalizeDecimal(str) : str
  }
  finalizeParsedRow(parsed)
  return parsed
}

function finalizeParsedRow(row: ParsedImportRow): void {
  row.errors = []
  row.duplicatedInSheet = false
  row.code = (row.data.code || '').trim()
  if (!row.code) row.errors.push('Código/Referência obrigatório não informado')
  if (!row.data.name) row.errors.push('Descrição (nome) obrigatória não informada')

  // item_type é select: validar contra os valores aceitos pela coleção
  if (row.data.item_type) {
    const match = ITEM_TYPE_VALUES.find((v) => normHeader(v) === normHeader(row.data.item_type))
    if (match) row.data.item_type = match
    else delete row.data.item_type
  }

  // description é obrigatória na coleção: completa com o que houver
  if (!row.data.description) {
    row.data.description = row.data.description_complementar || row.data.name || row.code
  }
  validateFiscal(row)
}

function markDuplicatesInSheet(rows: ParsedImportRow[]): void {
  // Código duplicado DENTRO da planilha: marca as ocorrências além da primeira
  const seen = new Map<string, number>()
  for (const row of rows) {
    if (!row.code) continue
    if (seen.has(row.code)) {
      row.duplicatedInSheet = true
      row.errors.push(
        `Código ${row.code} duplicado na planilha (primeira ocorrência na linha ${seen.get(row.code)})`,
      )
    } else {
      seen.set(row.code, row.rowNumber)
    }
  }
}

/**
 * Reaplica o mapeamento cabeçalho→campo ajustado pelo usuário no passo de conferência
 * (mapping: header → campo da coleção ou '' para ignorar a coluna) e revalida as linhas.
 */
export function rebuildRowsWithMapping(
  rows: ParsedImportRow[],
  mapping: Record<string, string>,
): ParsedImportRow[] {
  const map: Record<string, string> = {}
  for (const [header, field] of Object.entries(mapping)) {
    if (field) map[normHeader(header)] = field
  }
  const rebuilt = rows.map((row) => {
    const clone: ParsedImportRow = {
      rowNumber: row.rowNumber,
      code: row.code,
      raw: { ...row.raw },
      data: {},
      errors: [],
      duplicatedInSheet: false,
    }
    for (const [header, value] of Object.entries(clone.raw)) {
      const field = map[normHeader(header)]
      if (!field || !value) continue
      clone.data[field] = DECIMAL_FIELDS.has(field) ? normalizeDecimal(value) : value
    }
    finalizeParsedRow(clone)
    return clone
  })
  markDuplicatesInSheet(rebuilt)
  return rebuilt
}

/** Carrega as empresas do grupo Gran Romano (filiais 10, 11 e 12) para seleção. */
export async function listGranRomanoEmpresas(): Promise<EmpresaOption[]> {
  const filter =
    "razao_social ~ 'GRAN ROMANO' || razao_social ~ 'GR COMERCIO' || razao_social ~ 'GR INDUSTRIA' || marca_nome_exibicao ~ 'GR '"
  const result = await pb
    .collection('empresas')
    .getList<EmpresaOption & Record<string, unknown>>(1, 50, {
      filter,
      sort: 'razao_social',
    })
  return result.items.map((item) => ({
    id: item.id,
    razaoSocial: String(item.razao_social ?? ''),
    nomeExibicao: String(item.marca_nome_exibicao ?? item.nome_fantasia ?? item.razao_social ?? ''),
  }))
}

function buildPayload(row: ParsedImportRow): Record<string, string> {
  const payload: Record<string, string> = {}
  for (const [field, value] of Object.entries(row.data)) {
    if (DECIMAL_FIELDS.has(field) || typeof value === 'string') {
      if (value !== '') payload[field] = value
    }
  }
  // Campos fiscais derivados da planilha gravados sem pontuação
  if (payload.ncm) payload.ncm = onlyDigits(payload.ncm)
  if (payload.cest) payload.cest = onlyDigits(payload.cest)
  if (payload.cfop) payload.cfop = onlyDigits(payload.cfop)
  if (payload.ean) payload.ean = onlyDigits(payload.ean)
  return payload
}

async function findProductByCode(code: string): Promise<{ id: string } | null> {
  try {
    const found = await pb.collection('products').getList(1, 1, {
      filter: `code = "${code.replace(/"/g, '\\"')}"`,
    })
    return found.items[0] ?? null
  } catch {
    return null
  }
}

async function ensureCompanyLink(
  productId: string,
  empresaId: string,
): Promise<{ created: boolean }> {
  try {
    const existing = await pb.collection('product_company_links').getList(1, 1, {
      filter: `product_id = "${productId}" && empresa_id = "${empresaId}"`,
    })
    if (existing.items.length > 0) {
      const link = existing.items[0]
      if (String(link.status) === 'ativo') return { created: false }
      await pb.collection('product_company_links').update(link.id, {
        status: 'ativo',
        motivo: 'Reativado pela Importação de Produtos',
      })
      return { created: false }
    }
    await pb.collection('product_company_links').create({
      product_id: productId,
      empresa_id: empresaId,
      status: 'ativo',
      can_purchase: true,
      can_sell: true,
      can_move_stock: true,
      responsavel: 'importacao_produtos',
      motivo: 'Vínculo criado pela Importação de Produtos (planilha Sankhya/TGFPRO)',
      activated_at: new Date().toISOString(),
    })
    return { created: true }
  } catch {
    return { created: false }
  }
}

/**
 * Grava a importação: upsert por código na coleção mestre `products` (somente os campos
 * presentes na planilha — preserva imagens e demais campos fora dela) e vínculo com as
 * empresas selecionadas via product_company_links.
 */
export async function importProducts(opts: {
  rows: ParsedImportRow[]
  empresaIds: string[]
  onProgress?: (progress: ImportProgress) => void
}): Promise<ImportResult> {
  const { rows, empresaIds, onProgress } = opts
  const result: ImportResult = {
    created: 0,
    updated: 0,
    linksCreated: 0,
    linksKept: 0,
    failures: [],
  }
  const total = rows.length
  let done = 0

  for (const row of rows) {
    onProgress?.({ done, total, currentCode: row.code })
    try {
      const payload = buildPayload(row)
      const existing = await findProductByCode(row.code)
      let productId: string
      if (existing) {
        // Upsert: atualiza apenas os campos da planilha, preservando o restante (ex.: imagens)
        await pb.collection('products').update(existing.id, payload)
        productId = existing.id
        result.updated++
      } else {
        const created = await pb.collection('products').create({
          ...payload,
          active: true,
          cadastro_status: 'ativo',
        })
        productId = created.id
        result.created++
      }
      for (const empresaId of empresaIds) {
        const link = await ensureCompanyLink(productId, empresaId)
        if (link.created) result.linksCreated++
        else result.linksKept++
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      result.failures.push({ code: row.code, message })
    } finally {
      done++
      onProgress?.({ done, total, currentCode: row.code })
    }
  }

  return result
}
