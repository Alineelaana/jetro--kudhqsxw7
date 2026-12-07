/**
 * Parser do arquivo de RETORNO CNAB400 do Banco Daycoval (código 707).
 * Layout: header tipo 0, detalhes tipo 1 (uma linha por ocorrência do título),
 * registros tipo 4 (NF-e, informativo) e trailer tipo 9.
 *
 * Posições usadas (conforme layout Daycoval 707):
 *  - tipo de registro: pos 1 (1 caractere)
 *  - agência/conta/carteira: pos 25-29 / 31-36
 *  - nosso número: pos 63-70 (8 dígitos, sem DV)
 *  - código de ocorrência: pos 109-110
 *  - data da ocorrência: pos 111-116 (DDMMAA)
 *  - valor do título: pos 153-165 (11 inteiros + 2 decimais => 13 dígitos)
 *  - valor pago (ou valor do título liquidado): pos 254-266
 *  - data do crédito: pos 296-301 (DDMMAA)
 *  - seq. do registro no arquivo: pos 395-400
 */
import type { DaycovalOcorrenciaCodigo } from './daycoval-retorno-codigos'
import { CODIGOS_OCORRENCIA_707, classificarOcorrencia } from './daycoval-retorno-codigos'

/** Linha processada do retorno. */
export interface DaycovalRetornoDetalhe {
  linha: number
  tipoRegistro: string
  nossoNumero: string
  numeroDocumento: string
  codigoOcorrencia: DaycovalOcorrenciaCodigo
  codigoOcorrenciaBruto: string
  dataOcorrencia: string // ISO yyyy-mm-dd (ou '' quando ilegível)
  valorTitulo: number
  valorPago: number
  dataCredito: string // ISO yyyy-mm-dd (ou '')
  classificacao: 'liquidado' | 'baixado' | 'rejeicao' | 'informativo'
  motivo: string
}

export interface DaycovalRetornoParseResult {
  arquivoNome: string
  hash: string
  totalLinhas: number
  totalRegistros: number // linhas de detalhe (tipo 1)
  headerOk: boolean
  bancoDetectado: string // '707' quando reconhecido
  dataGeracao: string // ISO do header (AAMMDD)
  sequencialTrailer: number
  detalhes: DaycovalRetornoDetalhe[]
  erro?: string
}

/** Converte DDMMAA em ISO yyyy-mm-dd (ano 2 dígitos: 00-49 => 2000+aa, 50-99 => 1900+aa). */
export function ddmmaaToIso(s: string): string {
  const d = (s || '').replace(/\D/g, '')
  if (d.length !== 6) return ''
  const dd = Number(d.slice(0, 2))
  const mm = Number(d.slice(2, 4))
  const aa = Number(d.slice(4, 6))
  if (dd < 1 || dd > 31 || mm < 1 || mm > 12) return ''
  const yy = aa <= 49 ? 2000 + aa : 1900 + aa
  return `${yy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`
}

/** Valor numérico de um campo compacto (sem separador, 2 casas implícitas). */
export function valorCompacto(s: string): number {
  const d = (s || '').replace(/\D/g, '')
  if (!d) return 0
  return Number(d.slice(0, -2) || '0') + Number(d.slice(-2)) / 100
}

/** Hash SHA-256 do conteúdo do arquivo (idempotência de importação). */
export async function hashArquivoRetorno(conteudo: string): Promise<string> {
  const data = new TextEncoder().encode(conteudo)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

/**
 * Faz o parse completo do arquivo de retorno CNAB400 Daycoval (707).
 * Nunca lança: em arquivo inválido devolve `erro` preenchido.
 */
export function parseDaycovalRetorno(
  conteudo: string,
  arquivoNome: string,
  hash: string,
): DaycovalRetornoParseResult {
  const linhas = conteudo
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+$/, ''))
    .filter((l) => l.length > 0)

  const base: DaycovalRetornoParseResult = {
    arquivoNome,
    hash,
    totalLinhas: linhas.length,
    totalRegistros: 0,
    headerOk: false,
    bancoDetectado: '',
    dataGeracao: '',
    sequencialTrailer: 0,
    detalhes: [],
  }

  if (linhas.length < 2) {
    return { ...base, erro: 'Arquivo vazio ou sem registros de detalhe.' }
  }

  const header = linhas[0]
  if (header[0] !== '0') {
    return { ...base, erro: 'Header inválido: primeira linha não começa com registro tipo 0.' }
  }
  base.headerOk = true
  base.bancoDetectado = (header.slice(76, 79) || '').trim()
  base.dataGeracao = ddmmaaToIso(header.slice(94, 100) || '')

  for (let i = 0; i < linhas.length; i++) {
    const linha = linhas[i]
    const tipo = linha[0]
    if (tipo === '1') {
      const codigoBruto = linha.slice(108, 110).trim()
      const detalhe: DaycovalRetornoDetalhe = {
        linha: i + 1,
        tipoRegistro: '1',
        nossoNumero: (linha.slice(62, 70) || '').replace(/\D/g, ''),
        numeroDocumento: (linha.slice(116, 126) || '').trim(),
        codigoOcorrencia: codigoBruto as DaycovalOcorrenciaCodigo,
        codigoOcorrenciaBruto: codigoBruto,
        dataOcorrencia: ddmmaaToIso(linha.slice(110, 116)),
        valorTitulo: valorCompacto(linha.slice(152, 165)),
        valorPago: valorCompacto(linha.slice(253, 266)) || valorCompacto(linha.slice(152, 165)),
        dataCredito: ddmmaaToIso(linha.slice(295, 301)),
        classificacao: 'informativo',
        motivo: '',
      }
      if (!detalhe.nossoNumero && !codigoBruto) continue
      const info = CODIGOS_OCORRENCIA_707[codigoBruto] ?? null
      detalhe.motivo = info ? info.motivo : `Código de ocorrência desconhecido (${codigoBruto})`
      detalhe.classificacao = classificarOcorrencia(codigoBruto)
      base.detalhes.push(detalhe)
      base.totalRegistros++
    } else if (tipo === '9') {
      base.sequencialTrailer = Number(linha.slice(394, 400).replace(/\D/g, '') || '0')
    }
  }

  if (base.totalRegistros === 0) {
    return { ...base, erro: 'Nenhum registro de detalhe (tipo 1) encontrado no arquivo.' }
  }
  return base
}
