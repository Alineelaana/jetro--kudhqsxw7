/**
 * GERADOR CNAB400 — BANCO SANTANDER (033) — GR INDÚSTRIA
 *
 * Layout oficial de COBRANÇA CNAB 400 do Santander (layout-de-arquivos):
 * - Header (tipo 0): posições 1–400; código de transmissão nas posições
 *   27–40 (13 posições, ex.: 30360066136301300701), nº da versão do layout
 *   41–44 (= '0011' para CNAB 400 do Santander), complemento 400 posições
 *   175–224 (11 = cobrança com boleto impresso pelo cedente).
 * - Detalhe (tipo 1): identificação do título na empresa posições 18–37,
 *   Nosso Número posições 63–70, DV módulo 10 na 71, carteira nas posições
 *   74–76 ("5" = Rápida com Registro), ocorrência 101–102 ("01" = remessa),
 *   código de multa 147 e juros de mora a partir da 161.
 * - Registro tipo 4 de NF-e: obrigatório quando o título tem chave de acesso
 *   (mesma regra do Daycoval — um por detalhe).
 * - Trailer (tipo 9): totalizador de quantidade/valor dos títulos.
 * - Linhas de 400 posições, terminador \r\n, encoding ISO-8859-1.
 */

import type { SantanderConfig } from '@/services/santander'
import { padLeftZeros, padRightSpaces } from './formatters'

/**
 * Título com os dados adicionais exigidos pelo layout de cobrança Santander
 * (preenchidos a partir do cadastro do cliente/sacado e da NF-e vinculada).
 */
export interface SantanderTituloArquivo {
  id: string
  numero_titulo: string
  data_vencimento: string
  /** Valor do título em reais (usa valor_atualizado quando houver). */
  valor: string | number
  cliente: string
  cnpj_sacado?: string
  sacado?: string
  endereco?: string
  bairro?: string
  cep?: string
  cidade?: string
  uf?: string
  /** Espécie do título (posições 82–83; 01 = duplicata mercantil). */
  especie?: string
  /** Chave de acesso da NF-e (registro tipo 4 — obrigatório quando houver). */
  chave_nfe?: string
  data_emissao?: string
}

/** DV módulo 10 (pesos 2,1 alternados da direita para a esquerda). */
export function modulo10(num: string): number {
  const digits = num.replace(/\D/g, '')
  let soma = 0
  let peso = 2
  for (let i = digits.length - 1; i >= 0; i--) {
    let prod = parseInt(digits[i], 10) * peso
    if (prod > 9) prod -= 9
    soma += prod
    peso = peso === 2 ? 1 : 2
  }
  const resto = soma % 10
  return resto === 0 ? 0 : 10 - resto
}

export interface SantanderArquivoResult {
  content: string
  filename: string
  quantidadeTitulos: number
  valorTotal: number
  primeiroNossoNumero: string
  ultimoNossoNumero: string
  /** Lista dos títulos com o Nosso Número efetivamente atribuído (para persistir). */
  titulosComNossoNumero: Array<{ id: string; nosso_numero: string; dv: string }>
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
 * Gera o arquivo CNAB400 completo do Santander a partir dos títulos selecionados.
 * Cada título consome um Nosso Número sequencial da faixa configurada
 * (config.nosso_numero_atual → config.nosso_numero_final). Lança erro quando a
 * faixa esgota ou quando um título está sem a chave de acesso da NF-e
 * (registro tipo 4 é obrigatório pelo banco quando o título tem NF).
 */
export function generateSantanderCnab400(
  config: SantanderConfig,
  titulos: SantanderTituloArquivo[],
  sequenciaDoDia: number,
  agora = new Date(),
): SantanderArquivoResult {
  if (titulos.length === 0) {
    throw new Error('Nenhum título selecionado para gerar a remessa.')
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
  const agencia = digitsOnly(config.agencia, '3036').padStart(4, '0')
  const agenciaDv = digitsOnly(config.agencia_dv, '0').slice(0, 1)
  const conta = digitsOnly(config.conta, '130070111').padStart(9, '0')
  const contaDv = digitsOnly(config.conta_dv, '0').slice(0, 1)

  const dd = String(agora.getDate()).padStart(2, '0')
  const mm = String(agora.getMonth() + 1).padStart(2, '0')
  const aa = String(agora.getFullYear()).slice(-2)

  // ---------------------------------------------------------------
  // REGISTRO TIPO 0 — HEADER (posições 1–400)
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
  // REGISTROS TIPO 1 — DETALHE (um por título) + TIPO 4 (NF-e)
  // ---------------------------------------------------------------
  let seq = 2
  let nnAtual = parseInt(
    (config.nosso_numero_atual || config.nosso_numero_inicial || '1001').replace(/\D/g, ''),
    10,
  )
  if (!Number.isFinite(nnAtual)) nnAtual = 1001
  const nnFinal = parseInt((config.nosso_numero_final || '00001050').replace(/\D/g, ''), 10)

  let valorTotal = 0
  const titulosComNossoNumero: SantanderArquivoResult['titulosComNossoNumero'] = []

  for (const t of titulos) {
    if (nnAtual > nnFinal) {
      throw new Error(
        `Faixa de Nosso Número esgotada (${config.nosso_numero_inicial} a ${config.nosso_numero_final}). Solicite nova faixa ao Banco Santander.`,
      )
    }
    const nossoNumero = padLeftZeros(nnAtual, 8) // 063–070
    const dvNosso = modulo10(`${agencia}${conta}${nossoNumero}`)
    nnAtual += 1

    const valorCents = toCents(t.valor)
    valorTotal += valorCents / 100

    let d = ''
    d += '1' // 001: tipo do registro
    d += '02' // 002–003: tipo de inscrição do cedente (02 = CNPJ)
    d += cnpjCedente // 004–017: CNPJ do cedente
    d += padRightSpaces(sane(t.numero_titulo), 25) // 018–042: identificação do título na empresa
    d += spaces(20) // 043–062: branco
    d += nossoNumero // 063–070: Nosso Número (faixa do banco)
    d += String(dvNosso) // 071: DV módulo 10 do Nosso Número
    d += '0' // 072: DV do campo livre (não usado — zero)
    d += ' ' // 073: branco
    d += '0' // 073 (Santander): multa/aviso — "0" (sem)
    d += carteira // 074–076: carteira (5 = Rápida com Registro)
    d += '01' // 077–078: identificação da ocorrência (01 = remessa)
    d += padRightSpaces(sane(t.numero_titulo), 10) // 079–088: nº do documento
    d += ddmmaa(t.data_vencimento) // 089–094: vencimento DDMMAA
    d += padLeftZeros(valorCents, 13) // 095–107: valor do título
    d += '0' // 108: código do banco cobrador (000 = Santander)
    d += '00' // 109–110: agência cobradora (000 = própria)
    d += '01' // 111–112: espécie do título (01 = duplicata mercantil)
    d += 'N' // 113: aceite ("N" = não aceito)
    d += ddmmaa(t.data_emissao || '') // 114–119: data de emissão DDMMAA
    d += '0' // 120: código de juros de mora (0 = isento)
    d += zeros(12) // 121–132: juros de mora ZERADOS (fixados pelo gerente)
    d += '0' // 133: código de desconto (0 = sem)
    d += '000000' // 134–139: data do desconto (000000)
    d += zeros(13) // 140–152: valor do desconto ZERADO
    d += '0' // 153: código do IOF (0 = isento)
    d += zeros(13) // 154–166: valor do IOF ZERADO
    d += '0' // 167: código de abatimento (0 = sem)
    d += zeros(13) // 168–180: valor do abatimento ZERADO
    d += '02' // 181–182: tipo de inscrição do sacado (02 = CNPJ)
    d += digitsOnly(t.cnpj_sacado).padStart(14, '0') // 183–196: CNPJ do sacado
    d += padRightSpaces(sane(t.sacado || t.cliente), 40) // 197–236: nome do sacado
    d += padRightSpaces(sane(t.endereco), 40) // 237–276: endereço
    d += padRightSpaces(sane(t.bairro), 12) // 277–288: bairro
    d += padRightSpaces(sane(t.cep), 8) // 289–296: CEP
    d += padRightSpaces(sane(t.cidade), 15) // 297–311: cidade
    d += padRightSpaces(sane(t.uf), 2) // 312–313: UF
    d += spaces(30) // 314–343: branco (mensagens)
    d += '02' // 344–345: código do protesto (02 = protestar) — não protestar quando 0
    d += padLeftZeros(0, 2) // 346–347: dias de protesto ZERADO (fixado pelo gerente)
    d += ' ' // 348: branco
    d += zeros(13) // 349–361: valor do título em outra moeda
    d += ' ' // 362: branco
    d += padLeftZeros(convenio, 7) // 363–369: nº do convênio do cedente (0661363)
    d += spaces(24) // 370–393: branco
    d += padLeftZeros(seq++, 6) // 394–400: sequencial do registro
    lines.push(d)

    // -------------------------------------------------------------
    // REGISTRO TIPO 4 — NF-e (OBRIGATÓRIO, 1 por detalhe)
    // -------------------------------------------------------------
    const chave = String(t.chave_nfe || '').replace(/\D/g, '')
    if (chave.length !== 44) {
      throw new Error(
        `Título ${t.numero_titulo}: chave de acesso da NF-e ausente ou inválida (registro tipo 4 é obrigatório pelo Banco Santander).`,
      )
    }
    let q = ''
    q += '4' // 001: tipo do registro
    q += chave // 002–045: chave de acesso da NF-e (44 posições)
    q += spaces(348) // 046–393: branco
    q += ' ' // 394: branco
    q += padLeftZeros(seq++, 6) // 395–400: sequencial do registro
    lines.push(q)

    titulosComNossoNumero.push({ id: t.id, nosso_numero: nossoNumero, dv: String(dvNosso) })
  }

  // ---------------------------------------------------------------
  // REGISTRO TIPO 9 — TRAILER
  // ---------------------------------------------------------------
  let tr = ''
  tr += '9' // 001: tipo do registro
  tr += '1' // 002: identificação do registro trailer
  tr += '01' // 003–004: código do serviço
  tr += padLeftZeros(titulos.length, 8) // 005–012: quantidade de títulos
  tr += padLeftZeros(Math.round(valorTotal * 100), 15) // 013–027: valor total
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
  tr += padLeftZeros(titulos.length, 8) // 125–132: quantidade de registros tipo 4 (NF-e)
  tr += spaces(262) // 133–394: branco
  tr += padLeftZeros(seq, 6) // 395–400: sequencial
  lines.push(tr)

  const primeiro = titulosComNossoNumero[0]?.nosso_numero || ''
  const ultimo = titulosComNossoNumero[titulosComNossoNumero.length - 1]?.nosso_numero || ''

  return {
    content: lines.join('\r\n') + '\r\n',
    filename: `${config.sigla_arquivo || 'SAN'}${dd}${mm}${sequenciaDoDia}.TXT`,
    quantidadeTitulos: titulos.length,
    valorTotal,
    primeiroNossoNumero: primeiro,
    ultimoNossoNumero: ultimo,
    titulosComNossoNumero,
  }
}

/** Próximo Nosso Número após a faixa consumida (para atualizar o config). */
export function proximoNossoNumeroSantander(ultimoUsado: string): string {
  const n = parseInt((ultimoUsado || '0').replace(/\D/g, ''), 10)
  return padLeftZeros((Number.isFinite(n) ? n : 0) + 1, 8)
}
