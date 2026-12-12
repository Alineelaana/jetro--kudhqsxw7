/**
 * GERADOR CNAB400 DE BAIXA — BANCO SANTANDER (033) — GR INDÚSTRIA
 *
 * Arquivo de REMESSA com código de ocorrência 02 (BAIXA DE TÍTULO), usado para
 * comandar ao banco a baixa dos boletos de uma remessa CANCELADA que já foi
 * TRANSMITIDA (os boletos existem na carteira do banco e precisam ser baixados).
 *
 * Baseado no layout oficial de COBRANÇA CNAB 400 do Santander (layout-de-arquivos,
 * H7800 CNAB 400 posições): o arquivo de baixa usa o MESMO layout da remessa de
 * entrada — header tipo 0, registro de movimento tipo 1 e trailer tipo 9 — com o
 * código de movimento remessa (posições 109–110, "Código da Ocorrência") = '02'
 * em vez de '01'. Consulta ao layout oficial (fev/2026, v2.37) confirmou:
 * - No registro tipo 1, para baixa (ocorrência 02) os campos essenciais são a
 *   identificação do boleto no banco (Nosso Número, 063–070) e os de identificação
 *   do cedente/agência/conta; os campos de emissão/valor/instruções seguem o
 *   MESMO layout da entrada (tamanho fixo de 400 posições não muda) e vão com os
 *   dados gravados do boleto (valor, vencimento, número de controle) — o banco
 *   ignora instruções de emissão em movimentos de baixa.
 * - Identificação do boleto na empresa (038–062) é OPCIONAL (nota 19 do layout):
 *   levamos o número de controle/número do título para rastro.
 * - Registro tipo 4 (NF-e) só existe para ocorrência 01 (entrada) — NÃO é gerado
 *   na baixa.
 * - Trailer tipo 9 contabiliza quantidade e valor (mesma posição da remessa).
 * - Linhas de 400 posições, terminador \r\n, encoding ISO-8859-1.
 *
 * Os dados vêm dos boletos GRAVADOS em financial_santander_boletos (Nosso Número,
 * DV, valor, vencimento) — nunca recalculados.
 */

import type { SantanderConfig } from '@/services/santander'
import { padLeftZeros, padRightSpaces } from './formatters'

/**
 * Boleto cancelado apto ao arquivo de baixa: só precisa do Nosso Número gravado
 * e dos dados de referência (valor, vencimento, número de controle).
 */
export interface SantanderBoletoBaixa {
  nosso_numero: string
  nosso_numero_dv?: string
  numero_titulo: string
  data_vencimento: string
  valor: string | number
}

export interface SantanderBaixaArquivoResult {
  content: string
  /** SAN{DDMM}{S}-BAIXA.TXT */
  filename: string
  quantidadeBoletos: number
  valorTotal: number
}

function toCents(value: string | number): number {
  const num = typeof value === 'number' ? value : parseFloat(String(value || '0').replace(',', '.'))
  return Math.round((Number.isFinite(num) ? num : 0) * 100)
}

/** Converte data ISO (yyyy-mm-dd) em DDMMAA (6 posições CNAB400). */
function ddmmaa(iso: string): string {
  const p = (iso || '').slice(0, 10).split('-')
  if (p.length !== 3) return '000000'
  return `${p[2]}${p[1]}${p[0].slice(-2)}`
}

/** Remove acentos e mantém apenas caracteres aceitos no CNAB. */
function sane(text: string): string {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 ,.\-/&]/g, '')
    .toUpperCase()
}

function zeros(n: number): string {
  return '0'.repeat(n)
}

function spaces(n: number): string {
  return ' '.repeat(n)
}

function digitsOnly(value: string | undefined, fallback = ''): string {
  const d = String(value || '').replace(/\D/g, '')
  return d || fallback
}

/**
 * Gera o arquivo CNAB400 de BAIXA (ocorrência 02) dos boletos cancelados de uma
 * remessa Santander que já foi transmitida ao banco.
 *
 * - header tipo 0 idêntico ao da remessa de entrada (código de transmissão,
 *   complemento 11, data de gravação do dia);
 * - registro tipo 1 por boleto cancelado com ocorrência '02' e o Nosso Número
 *   GRAVADO no boleto (não recalculado), valor, vencimento e nº de controle;
 * - trailer tipo 9 com a contagem e o valor total.
 *
 * `sequenciaDoDia` é a sequência de ARQUIVOS DE BAIXA gerados hoje (independente
 * da numeração das remessas de entrada). Lança erro se não houver boleto.
 */
export function generateSantanderCnab400Baixa(
  config: SantanderConfig,
  boletos: SantanderBoletoBaixa[],
  sequenciaDoDia: number,
  agora = new Date(),
): SantanderBaixaArquivoResult {
  if (boletos.length === 0) {
    throw new Error('Nenhum boleto cancelado para gerar o arquivo de baixa.')
  }

  const lines: string[] = []
  const cnpjCedente = digitsOnly(String(config.cnpj_cedente ?? ''), '33516806000196').padStart(
    14,
    '0',
  )
  const codigoTransmissao = digitsOnly(config.codigo_transmissao, '30360066136301300701').padStart(
    13,
    '0',
  )
  const complemento = digitsOnly(config.complemento, '11').padStart(2, '0')
  const convenio = digitsOnly(config.convenio, '0661363').padStart(7, '0')
  const nomeCedente = sane(config.empresa_nome || 'GR INDUSTRIA ES - FILIAL 11')
  const carteira = digitsOnly(config.carteira, '5').slice(0, 3)
  const sigla = `${config.sigla_arquivo || 'SAN'}B`

  const dd = String(agora.getDate()).padStart(2, '0')
  const mm = String(agora.getMonth() + 1).padStart(2, '0')
  const aa = String(agora.getFullYear()).slice(-2)

  // ---------------------------------------------------------------
  // REGISTRO TIPO 0 — HEADER (posições 1–400, igual à remessa de entrada)
  // ---------------------------------------------------------------
  let h = ''
  h += '0' // 001: tipo do registro
  h += '1' // 002: identificação do arquivo remessa
  h += 'REMESSA' // 003–009
  h += '01' // 010–011: código do serviço (cobrança)
  h += padRightSpaces('COBRANCA', 15) // 012–026: literal serviço
  h += codigoTransmissao // 027–040: código de transmissão (13 posições)
  h += padRightSpaces(nomeCedente, 30) // 041–070: nome do cedente
  h += '033' // 071–073: número do banco na compensação
  h += padRightSpaces('SANTANDER', 15) // 074–088: nome do banco
  h += `${dd}${mm}${aa}` // 089–094: data de gravação DDMMAA
  h += '0' // 095: densidade de gravação (0)
  h += spaces(10) // 096–105: branco
  h += padLeftZeros(1, 7) // 106–112: nº do aviso bancário
  h += spaces(62) // 113–174: branco
  h += padRightSpaces(complemento, 50) // 175–224: complemento 400 posições (11)
  h += spaces(165) // 225–389: branco
  h += '000001' // 390–395: branco/seq
  h += padLeftZeros(1, 5) // 396–400: sequencial do registro
  lines.push(h)

  // ---------------------------------------------------------------
  // REGISTROS TIPO 1 — DETALHE DE BAIXA (ocorrência 02, um por boleto)
  // ---------------------------------------------------------------
  let seq = 2
  let valorTotalCents = 0

  for (const b of boletos) {
    const nossoNumero = digitsOnly(b.nosso_numero).padStart(8, '0')
    if (!nossoNumero.replace(/0/g, '')) {
      throw new Error(
        `Boleto do título ${b.numero_titulo || '?'} está sem Nosso Número gravado — não é possível incluí-lo no arquivo de baixa.`,
      )
    }
    const dvNosso = digitsOnly(b.nosso_numero_dv) // DV gravado no boleto (não recalculado)
    const valorCents = toCents(b.valor)
    valorTotalCents += valorCents

    let d = ''
    d += '1' // 001: tipo do registro
    d += '02' // 002–003: tipo de inscrição do cedente (02 = CNPJ)
    d += cnpjCedente // 004–017: CNPJ do cedente
    d += padRightSpaces(sane(b.numero_titulo), 25) // 018–042: identificação do título na empresa (nº de controle — opcional, nota 19)
    d += spaces(20) // 043–062: branco
    d += nossoNumero // 063–070: Nosso Número GRAVADO no boleto
    d += dvNosso || '0' // 071: DV do Nosso Número (gravado; sem DV gravado, zeros)
    d += '0' // 072: DV do campo livre (não usado — zero)
    d += ' ' // 073: branco
    d += '0' // 074 (Santander): multa/aviso — sem multa na baixa
    d += carteira // 075–077: carteira (mesma da entrada)
    d += '02' // 078–079: código de movimento remessa — 02 = BAIXA DE TÍTULO
    d += padRightSpaces(sane(b.numero_titulo), 10) // 080–089: nº do documento (seu número)
    d += ddmmaa(b.data_vencimento) // 090–095: vencimento DDMMAA
    d += padLeftZeros(valorCents, 13) // 096–108: valor do título
    d += '0' // 109: código do banco cobrador (000 = Santander)
    d += '00' // 110–111: agência cobradora (000 = própria)
    d += '01' // 112–113: espécie do título (01 = duplicata mercantil)
    d += 'N' // 114: aceite ("N" = não aceito)
    d += '000000' // 115–120: data de emissão (irrelevante na baixa)
    d += '0' // 121: código de juros de mora (0 = isento)
    d += zeros(12) // 122–133: juros de mora ZERADOS
    d += '0' // 134: código de desconto (0 = sem)
    d += '000000' // 135–140: data do desconto (000000)
    d += zeros(13) // 141–153: valor do desconto ZERADO
    d += '0' // 154: código do IOF (0 = isento)
    d += zeros(13) // 155–167: valor do IOF ZERADO
    d += '0' // 168: código de abatimento (0 = sem)
    d += zeros(13) // 169–181: valor do abatimento ZERADO
    d += '00' // 182–183: tipo de inscrição do sacado (zeros — irrelevante na baixa)
    d += zeros(14) // 184–197: inscrição do sacado (zeros)
    d += spaces(40) // 198–237: nome do sacado (branco)
    d += spaces(40) // 238–277: endereço (branco)
    d += spaces(12) // 278–289: bairro (branco)
    d += spaces(8) // 290–297: CEP (branco)
    d += spaces(15) // 298–312: cidade (branco)
    d += spaces(2) // 313–314: UF (branco)
    d += spaces(30) // 315–344: branco (mensagens)
    d += '00' // 345–346: código do protesto (00 = não protestar)
    d += padLeftZeros(0, 2) // 347–348: dias de protesto ZERADO
    d += ' ' // 349: branco
    d += zeros(13) // 350–362: valor do título em outra moeda
    d += ' ' // 363: branco
    d += padLeftZeros(convenio, 7) // 364–370: nº do convênio do cedente
    d += spaces(23) // 371–393: branco
    d += padLeftZeros(seq++, 6) // 394–400: sequencial do registro
    lines.push(d)
  }

  // ---------------------------------------------------------------
  // REGISTRO TIPO 9 — TRAILER (igual à remessa de entrada)
  // ---------------------------------------------------------------
  let tr = ''
  tr += '9' // 001: tipo do registro
  tr += '1' // 002: identificação do registro trailer
  tr += '01' // 003–004: código do serviço
  tr += padLeftZeros(boletos.length, 8) // 005–012: quantidade de títulos
  tr += padLeftZeros(valorTotalCents, 15) // 013–027: valor total
  tr += zeros(8) // 028–035: cobrança rápida — quantidade
  tr += zeros(15) // 036–050: cobrança rápida — valor
  tr += zeros(8) // 051–058: caucionada — quantidade
  tr += zeros(15) // 059–073: caucionada — valor
  tr += zeros(8) // 074–081: descontada — quantidade
  tr += zeros(15) // 082–096: descontada — valor
  tr += zeros(5) // 097–101: aviso bancário
  tr += spaces(10) // 102–111: branco
  tr += zeros(8) // 112–119: quantidade de registros tipo 2
  tr += zeros(5) // 120–124: valor dos registros tipo 2
  tr += padLeftZeros(0, 8) // 125–132: quantidade de registros tipo 4 (NÃO gerado na baixa)
  tr += spaces(262) // 133–394: branco
  tr += padLeftZeros(seq, 6) // 395–400: sequencial
  lines.push(tr)

  const valorTotal = valorTotalCents / 100

  return {
    content: lines.join('\r\n') + '\r\n',
    filename: `${sigla}${dd}${mm}${sequenciaDoDia}-BAIXA.TXT`,
    quantidadeBoletos: boletos.length,
    valorTotal,
  }
}
