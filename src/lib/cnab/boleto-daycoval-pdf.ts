/**
 * PDF único de boletos Daycoval (A4, um boleto por página) — SEM dependências.
 *
 * Gera um arquivo PDF 1.4 à mão (tabela xref + objetos; streams de conteúdo
 * comprimidos com CompressionStream('deflate') quando disponível — senão
 * literais):
 *  - fontes-base Helvetica e Courier-Bold (14 fontes padrão do PDF);
 *  - código de barras ITF desenhado como retângulos vetoriais (mesmos runs de
 *    itfSvg em src/lib/cnab/boleto-daycoval.ts);
 *  - texto em WinAnsi (acentos de "INSTRUÇÕES", "Espécie", "Convênio" ok);
 *  - nome de arquivo BOLETOS_DAY{DDMM}{S}.PDF (mesma data/sequência da remessa).
 *
 * Motivo: jsPDF abortava o build desta esteira (OOM do sandbox ao comprimir a
 * lib no bundle). Aqui não há nenhuma dependência nova.
 */

import type { DaycovalConfig, DaycovalBoleto } from '@/services/daycoval'
import { DAYCOVAL_BANCO_CODIGO } from '@/services/daycoval'
import { modulo10 } from './daycoval400'

/* ================================================================== */
/* WinAnsiEncoding                                                     */
/* ================================================================== */

/** Escapa texto para um literal PDF em WinAnsi (acentos latim-1 diretos). */
function pdfEscape(s: string): string {
  let out = ''
  for (const ch of s) {
    const c = ch.codePointAt(0) ?? 0
    if (ch === '\\') out += '\\\\'
    else if (ch === '(') out += '\\('
    else if (ch === ')') out += '\\)'
    else if (c === 0x2013 || c === 0x2014 || c === 0x2022)
      out += '-' // –—• → hífen
    else if (c < 0x100)
      out += ch // ASCII + latim-1 (é á ç Õ · etc.)
    else out += '?'
  }
  return out
}

/* ================================================================== */
/* ITF — mesmos padrões de src/lib/cnab/boleto-daycoval.ts             */
/* ================================================================== */

const ITF_PATTERNS: Record<string, string> = {
  '0': 'NNWWN',
  '1': 'WNNNW',
  '2': 'NWNNW',
  '3': 'WWNNN',
  '4': 'NNWNW',
  '5': 'WNWNN',
  '6': 'NWWNN',
  '7': 'NNNWW',
  '8': 'WNNWN',
  '9': 'NWNWN',
}

interface ItfRun {
  w: number
  bar: boolean
}

/** Mesmos runs de itfSvg (unidade fina = 1, larga = 3, quiet zone 4). */
function itfRuns(codigoBarras: string): ItfRun[] {
  const d = (codigoBarras || '').replace(/\D/g, '')
  if (!d) return []
  const data = d.length % 2 === 0 ? d : `0${d}`
  const runs: ItfRun[] = [{ w: 4, bar: false }]
  const push = (bar: boolean, w: number) => {
    const last = runs[runs.length - 1]
    if (last && last.bar === bar) last.w += w
    else runs.push({ w, bar })
  }
  for (let i = 0; i < data.length; i += 2) {
    const p1 = ITF_PATTERNS[data[i]]
    const p2 = ITF_PATTERNS[data[i + 1]]
    for (let j = 0; j < 5; j++) {
      push(true, p1[j] === 'W' ? 3 : 1)
      push(false, p2[j] === 'W' ? 3 : 1)
    }
  }
  push(true, 3) // stop
  push(false, 4) // quiet zone final
  return runs
}

/* ================================================================== */
/* Formatação                                                          */
/* ================================================================== */

function brl(n: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
    Number.isFinite(n) ? n : 0,
  )
}

function formatCnpj(v: string): string {
  const d = (v || '').replace(/\D/g, '')
  if (d.length !== 14) return v || '-'
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`
}

function dateBR(iso: string): string {
  const p = (iso || '').slice(0, 10).split('-')
  return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : iso || '-'
}

function nossoNumeroDigits(nn: string): string {
  return (nn || '').replace(/\D/g, '')
}

/** DV do Nosso Número (mesmo cálculo do buildBoletoDaycoval, para reimpressão). */
function dvNossoNumero(config: DaycovalConfig, nossoNumero: string): string {
  const nn8 = nossoNumeroDigits(nossoNumero).padStart(8, '0').slice(-8)
  return String(modulo10(`${(config.carteira || '121').padStart(3, '0')}${nn8}`))
}

function nossoNumeroCompleto(config: DaycovalConfig, nossoNumero: string): string {
  return `${nossoNumeroDigits(nossoNumero).padStart(8, '0')}-${dvNossoNumero(config, nossoNumero)}`
}

/**
 * Extrai a sequência S de um nome no padrão DAY{DDMM}{S}.TXT (ou .PDF).
 * Fallback 1 quando o nome não casa com o padrão.
 */
export function sequenciaFromArquivoNome(nome: string): number {
  const m = /DAY\d{4}(\d+)\.(TXT|PDF)$/i.exec((nome || '').trim())
  if (!m) return 1
  const s = Number(m[1])
  return Number.isFinite(s) && s > 0 ? s : 1
}

/* ================================================================== */
/* Modelo do boleto (recibo do sacado — mesmo modelo do modal)         */
/* ================================================================== */

// A4: 210 × 297 mm. Origem do PDF: canto INFERIOR esquerdo; os helpers da
// página recebem Y a partir do TOPO e convertem (yPdf = PAGE_H - yTop).
const PAGE_W = 210
const PAGE_H = 297
const M = 14

export interface BoletoPdfData {
  config: DaycovalConfig
  numero_titulo: string
  data_emissao: string
  data_vencimento: string
  valor: number
  nosso_numero: string
  cliente: string
  cnpj_sacado: string
  chave_nfe: string
  linha_digitavel: string
  codigo_barras: string
}

/** Dados completos do boleto para o PDF, a partir do registro persistido. */
export function toBoletoPdfData(b: DaycovalBoleto, config: DaycovalConfig): BoletoPdfData {
  return {
    config,
    numero_titulo: b.numero_titulo,
    data_emissao: b.data_emissao,
    data_vencimento: b.data_vencimento,
    valor: Number(b.valor) || 0,
    nosso_numero: b.nosso_numero,
    cliente: b.cliente,
    cnpj_sacado: b.cnpj_sacado,
    chave_nfe: b.chave_nfe || '',
    linha_digitavel: b.linha_digitavel,
    codigo_barras: b.codigo_barras,
  }
}

function fmt(n: number): string {
  return (Math.round(n * 1000) / 1000).toString()
}

/** Acumulador de operadores do content stream de UMA página A4. */
class Page {
  ops = '0.4 w\n'
  /** Seleciona fonte (F1=Helvetica, F2=Courier-Bold) e corpo em pt. */
  font(id: string, size: number): void {
    this.ops += `BT /${id} ${fmt(size)} Tf ET\n`
  }
  gray(v: number): void {
    this.ops += `${fmt(v)} G ${fmt(v)} g\n`
  }
  black(): void {
    this.ops += '0 G 0 g\n'
  }
  setLineWidth(w: number): void {
    this.ops += `${fmt(w)} w\n`
  }
  /** Texto com origem no TOPO-esquerdo (x em mm, y em mm a partir do topo). */
  text(s: string, x: number, yTop: number): void {
    this.ops += `BT ${fmt(x)} ${fmt(PAGE_H - yTop)} Td (${pdfEscape(s)}) Tj ET\n`
  }
  /** Retângulo traçado (borda), yTop = topo. */
  rect(x: number, yTop: number, w: number, h: number): void {
    this.ops += `${fmt(x)} ${fmt(PAGE_H - yTop - h)} ${fmt(w)} ${fmt(h)} re S\n`
  }
  hline(x1: number, yTop: number, x2: number): void {
    this.ops += `${fmt(x1)} ${fmt(PAGE_H - yTop)} m ${fmt(x2)} ${fmt(PAGE_H - yTop)} l S\n`
  }
  /** Código de barras ITF preenchido; yTop = topo da faixa. */
  barcode(runs: ItfRun[], x: number, yTop: number, barH: number, barW: number): void {
    const totalUnits = runs.reduce((acc, r) => acc + r.w, 0)
    if (!totalUnits) return
    const unit = barW / totalUnits
    let px = x
    for (const r of runs) {
      if (r.bar && r.w * unit > 0.05) {
        this.ops += `${fmt(px)} ${fmt(PAGE_H - yTop - barH)} ${fmt(r.w * unit)} ${fmt(barH)} re f\n`
      }
      px += r.w * unit
    }
  }
}

/** Campo rotulado do recibo: label cinza 6.5pt + valor Courier-Bold 9pt. */
function labelValue(p: Page, x: number, y: number, label: string, value: string): void {
  p.gray(0.45)
  p.font('F1', 6.5)
  p.text(label.toUpperCase(), x, y)
  p.black()
  p.font('F2', 9)
  p.text(value || '-', x, y + 4.8)
}

/** Desenha o recibo do sacado (modelo Daycoval) na página corrente. */
function desenharBoleto(p: Page, b: BoletoPdfData): void {
  const { config } = b
  const innerW = PAGE_W - 2 * M
  const barH = 13
  const barW = 105
  const runs = itfRuns(b.codigo_barras)
  const col2 = M + innerW / 2
  const halfW = innerW / 2 - 6
  const colW = (innerW / 2 - 12) / 3
  const bancoBoxW = 40

  p.black()
  // faixa superior: caixa do banco + caixa da linha digitável
  p.rect(M, M, bancoBoxW, 14)
  p.rect(M + bancoBoxW, M, innerW - bancoBoxW, 14)
  p.font('F1', 13)
  p.text('Daycoval', M + bancoBoxW / 2, M + 7)
  p.font('F1', 9)
  p.text(`${DAYCOVAL_BANCO_CODIGO}-7`, M + bancoBoxW / 2, M + 12.5)
  p.font('F2', 10.5)
  p.text(b.linha_digitavel || '-', M + bancoBoxW + 6, M + 9)

  // código de barras + dígitos + valor
  let y = M + 20
  p.font('F2', 7)
  p.text(b.codigo_barras || '', M, y)
  p.barcode(runs, M, y + 3, barH, barW)
  p.gray(0.45)
  p.font('F1', 6.5)
  p.text('VALOR DO DOCUMENTO', PAGE_W - M - 42, y)
  p.black()
  p.font('F1', 12)
  p.text(brl(b.valor), PAGE_W - M - 42, y + 6)

  y = y + 3 + barH + 6
  p.setLineWidth(0.4)
  p.hline(M, y, PAGE_W - M)
  y += 5

  // grade de campos (2 colunas de meia página)
  labelValue(p, M, y, 'Cedente', config.empresa_nome)
  labelValue(p, col2, y, 'CNPJ do cedente', formatCnpj('33516806000196'))
  y += 9
  labelValue(
    p,
    M,
    y,
    'Agência / Conta',
    `${config.agencia}-${config.agencia_dv} / ${config.conta}-${config.conta_dv}`,
  )
  labelValue(p, col2, y, 'Carteira', config.carteira)
  y += 9
  const sacado = `${(b.cliente || '-').slice(0, 42)} - ${formatCnpj(b.cnpj_sacado)}`
  labelValue(p, M, y, 'Sacado', sacado)
  labelValue(p, col2, y, 'Nosso Número', nossoNumeroCompleto(config, b.nosso_numero))
  y += 9
  labelValue(p, M, y, 'N. do documento', b.numero_titulo)
  labelValue(p, M + colW + 4, y, 'Data documento', dateBR(b.data_emissao))
  labelValue(p, M + 2 * (colW + 4), y, 'Vencimento', dateBR(b.data_vencimento))
  labelValue(p, col2, y, 'Espécie', 'R$')
  labelValue(p, col2 + colW + 4, y, 'Operação', config.operacao)
  labelValue(p, col2 + 2 * (colW + 4), y, 'Convênio', config.convenio)
  y += 10

  // instruções + NF-e
  p.gray(0.55)
  p.setLineWidth(0.3)
  p.hline(M, y, PAGE_W - M)
  y += 5
  p.gray(0.45)
  p.font('F1', 6.5)
  p.text('INSTRUÇÕES', M, y)
  p.black()
  p.font('F1', 8)
  const instrucoes = `Após o vencimento cobrar multa de ${config.multa_percentual}%${
    b.chave_nfe ? `. Chave NF-e: ${b.chave_nfe}` : '.'
  }`
  p.text(instrucoes.slice(0, 120), M, y + 4)
  y += 12

  // rodapé
  p.setLineWidth(0.5)
  p.black()
  p.hline(M, y, PAGE_W - M)
  p.gray(0.35)
  p.font('F1', 7)
  p.text(
    `Recibo do Sacado · Banco ${DAYCOVAL_BANCO_CODIGO} · Operação ${config.operacao} · Convênio ${config.convenio}`,
    M,
    y + 4.5,
  )
  p.black()
}

/* ================================================================== */
/* Montagem e download do PDF                                          */
/* ================================================================== */

/** Deflate (zlib) via CompressionStream quando disponível; senão null. */
async function deflate(data: string): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null
  try {
    const cs = new CompressionStream('deflate')
    const body = new TextEncoder().encode(data)
    const buf = await new Response(new Blob([body]).stream().pipeThrough(cs)).arrayBuffer()
    return new Uint8Array(buf)
  } catch {
    return null
  }
}

function latin1Bytes(s: string): Uint8Array {
  const arr = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) arr[i] = s.charCodeAt(i) & 0xff
  return arr
}

interface PdfObj {
  body: string
  /** Stream binário (conteúdo da página comprimido). */
  stream?: Uint8Array
  /** Stream literal (texto do content stream, sem compressão). */
  streamRaw?: string
}

/**
 * Gera o PDF único (um boleto por página A4), dispara o download com o nome
 * BOLETOS_DAY{DDMM}{S}.PDF — mesma data/sequência da remessa — e devolve o nome.
 */
export async function exportarBoletosDiaPdf(
  boletos: DaycovalBoleto[],
  config: DaycovalConfig,
  sequenciaDia: number,
  agora = new Date(),
): Promise<string> {
  if (!boletos.length) throw new Error('Nenhum boleto para exportar.')

  const dd = String(agora.getDate()).padStart(2, '0')
  const mm = String(agora.getMonth() + 1).padStart(2, '0')
  const nome = `BOLETOS_DAY${dd}${mm}${sequenciaDia}.PDF`

  // ---- content streams por página ----
  const pages: Page[] = []
  for (const b of boletos) {
    const p = new Page()
    desenharBoleto(p, toBoletoPdfData(b, config))
    pages.push(p)
  }

  // ---- objetos: 1 Catalog, 2 Pages, 3 F1, 4 F2; por página: Page + Contents ----
  const objs: PdfObj[] = [
    { body: '<< /Type /Catalog /Pages 2 0 R >>' },
    {
      body: `<< /Type /Pages /Kids [${pages
        .map((_, i) => `${5 + i * 2} 0 R`)
        .join(' ')}] /Count ${pages.length} >>`,
    },
    { body: '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>' },
    {
      body: '<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>',
    },
  ]
  for (let i = 0; i < pages.length; i++) {
    const contentId = 6 + i * 2
    objs.push({
      body: `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`,
    })
    const compressed = await deflate(pages[i].ops)
    if (compressed) {
      objs.push({
        body: `<< /Length ${compressed.length} /Filter /FlateDecode >>`,
        stream: compressed,
      })
    } else {
      const rawLen = new TextEncoder().encode(pages[i].ops).length
      objs.push({ body: `<< /Length ${rawLen} >>`, streamRaw: pages[i].ops })
    }
  }

  // ---- serialização (latin-1) ----
  const chunks: Uint8Array[] = []
  let pos = 0
  const push = (s: string) => {
    const b8 = latin1Bytes(s)
    chunks.push(b8)
    pos += b8.length
  }
  const pushBytes = (b8: Uint8Array) => {
    chunks.push(b8)
    pos += b8.length
  }

  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')
  const offsets: number[] = []
  objs.forEach((o, i) => {
    offsets.push(pos)
    push(`${i + 1} 0 obj\n${o.body}\n`)
    if (o.stream) {
      push('stream\n')
      pushBytes(o.stream)
      push('\nendstream\nendobj\n')
    } else if (o.streamRaw !== undefined) {
      push('stream\n')
      pushBytes(latin1Bytes(o.streamRaw))
      push('\nendstream\nendobj\n')
    } else {
      push('endobj\n')
    }
  })

  const xrefPos = pos
  let xref = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`
  for (const off of offsets) xref += `${String(off).padStart(10, '0')} 00000 n \n`
  push(xref)
  push(`trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`)

  const blob = new Blob(chunks as BlobPart[], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return nome
}

export default exportarBoletosDiaPdf
