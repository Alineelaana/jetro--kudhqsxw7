/**
 * Parser do arquivo de RETORNO CNAB400 do Banco Santander (código 033).
 * Espelho 1:1 do parser Daycoval (daycoval-retorno.ts) — mesmos helpers,
 * mesmo contrato de retorno, adaptação ao layout Santander (retorno v2.37):
 * header tipo 0, detalhes tipo 1 (um por título/ocorrência), trailer tipo 9.
 *
 * Posições usadas no registro detalhe tipo 1 (layout oficial Santander):
 *  - tipo de registro: pos 1
 *  - agência: 25-29 | conta: 31-39 | nosso número: 63-70 (sem DV)
 *  - código de ocorrência: 109-110
 *  - data da ocorrência: 111-116 (DDMMAA)
 *  - códigos de erro/rejeição (10×2 posições): 137-145
 *  - valor do título (nominal): 153-165
 *  - valor total recebido/creditado: 254-266
 *  - data do crédito: 296-301 (DDMMAA)
 * Header: tipo 0, banco em 77-79, cód. transmissão 25-46, data de gravação 95-100.
 * Trailer: tipo 9, sequencial 395-400.
 */
import type { SantanderOcorrenciaCodigo } from './santander-retorno-codigos'
import { CODIGOS_OCORRENCIA_033, classificarOcorrenciaSantander } from './santander-retorno-codigos'
import { ddmmaaToIso, valorCompacto } from './daycoval-retorno'

/** Data do header (95-100): tenta DDMMAA e cai para AAMMDD quando inválido. */
function dataHeaderToIso(s: string): string {
  const d = (s || '').replace(/\D/g, '')
  if (d.length !== 6) return ''
  const dd = Number(d.slice(0, 2))
  const mm = Number(d.slice(2, 4))
  const aa = Number(d.slice(4, 6))
  if (dd >= 1 && dd <= 31 && mm >= 1 && mm <= 12) {
    const yy = aa <= 49 ? 2000 + aa : 1900 + aa
    return `${yy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`
  }
  // Formato AAMMDD (data de gravação do Santander)
  const yy2 = dd <= 49 ? 2000 + dd : 1900 + dd
  return `${yy2}-${String(mm).padStart(2, '0')}-${String(aa).padStart(2, '0')}`
}

/** Decodifica a lista de códigos de erro (137–145, pares de 2) em textos. */
function decodificarErros(campo: string): string[] {
  const brutos = (campo || '').match(/.{1,2}/g) || []
  const erros: string[] = []
  for (const b of brutos) {
    const cod = b.trim()
    if (!cod || cod === '00') continue
    const info = CODIGOS_OCORRENCIA_033[cod]
    erros.push(info ? info.motivo : `Erro ${cod} informado pelo banco`)
  }
  return erros
}

/** Linha processada do retorno Santander. */
export interface SantanderRetornoDetalhe {
  linha: number
  tipoRegistro: string
  nossoNumero: string
  numeroDocumento: string
  codigoOcorrencia: SantanderOcorrenciaCodigo
  codigoOcorrenciaBruto: string
  dataOcorrencia: string // ISO yyyy-mm-dd (ou '' quando ilegível)
  valorTitulo: number
  valorPago: number
  dataCredito: string // ISO yyyy-mm-dd (ou '')
  classificacao: 'liquidado' | 'baixado' | 'rejeicao' | 'informativo'
  motivo: string
  /** Textos dos códigos de erro (137–145) quando o banco informa. */
  erros: string[]
}

export interface SantanderRetornoParseResult {
  arquivoNome: string
  hash: string
  totalLinhas: number
  totalRegistros: number // linhas de detalhe (tipo 1)
  headerOk: boolean
  bancoDetectado: string // '033' quando reconhecido
  codigoTransmissaoHeader: string // posições 25–46 do header, só dígitos
  dataGeracao: string // ISO do header
  sequencialTrailer: number
  detalhes: SantanderRetornoDetalhe[]
  erro?: string
}

/** Hash SHA-256 do conteúdo do arquivo (idempotência de importação). */
export async function hashArquivoRetornoSantander(conteudo: string): Promise<string> {
  const data = new TextEncoder().encode(conteudo)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

/**
 * Faz o parse completo do arquivo de retorno CNAB400 Santander (033).
 * Nunca lança: em arquivo inválido devolve `erro` preenchido.
 */
export function parseSantanderRetorno(
  conteudo: string,
  arquivoNome: string,
  hash: string,
): SantanderRetornoParseResult {
  const linhas = conteudo
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+$/, ''))
    .filter((l) => l.length > 0)

  const base: SantanderRetornoParseResult = {
    arquivoNome,
    hash,
    totalLinhas: linhas.length,
    totalRegistros: 0,
    headerOk: false,
    bancoDetectado: '',
    codigoTransmissaoHeader: '',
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
  base.codigoTransmissaoHeader = (header.slice(24, 46) || '').replace(/\D/g, '')
  base.dataGeracao = dataHeaderToIso(header.slice(94, 100) || '')

  for (let i = 0; i < linhas.length; i++) {
    const linha = linhas[i]
    const tipo = linha[0]
    if (tipo === '1') {
      const codigoBruto = linha.slice(108, 110).trim()
      const nossoNumero = (linha.slice(62, 70) || '').replace(/\D/g, '')
      if (!nossoNumero && !codigoBruto) continue
      const erros = decodificarErros(linha.slice(136, 145) || '')
      const info = CODIGOS_OCORRENCIA_033[codigoBruto] ?? null
      const motivoBase = info
        ? info.motivo
        : `Código de ocorrência desconhecido (${codigoBruto || 'vazio'})`
      const detalhe: SantanderRetornoDetalhe = {
        linha: i + 1,
        tipoRegistro: '1',
        nossoNumero,
        numeroDocumento: (linha.slice(116, 126) || '').trim(),
        codigoOcorrencia: codigoBruto as SantanderOcorrenciaCodigo,
        codigoOcorrenciaBruto: codigoBruto,
        dataOcorrencia: ddmmaaToIso(linha.slice(110, 116)),
        valorTitulo: valorCompacto(linha.slice(152, 165)),
        valorPago: valorCompacto(linha.slice(253, 266)) || valorCompacto(linha.slice(152, 165)),
        dataCredito: ddmmaaToIso(linha.slice(295, 301)),
        classificacao: classificarOcorrenciaSantander(codigoBruto),
        motivo: erros.length > 0 ? `${motivoBase} — ${erros.join('; ')}` : motivoBase,
        erros,
      }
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
