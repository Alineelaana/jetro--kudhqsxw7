/**
 * GERADOR CNAB400 — BANCO DAYCOVAL (707) — GR INDÚSTRIA DE ALIMENTOS S/A
 *
 * Regras fiéis às instruções do banco (e-mail/manual 707):
 * - Convênio/código da empresa 190600910432100: header posições 27–46 e
 *   detalhes posições 18–37, com brancos à direita (20 posições).
 * - Nosso Número posições 63–70 do detalhe: sequencial da faixa de testes
 *   00001001–00001050 (faixa definitiva virá do banco).
 * - Posição 108 do detalhe: código de emissão de boleto = "6".
 * - Agência/DV 0001-9, Carteira 121, Conta 1520982-4, Operação 2149404
 *   (a operação também entra no código de barras do boleto).
 * - Multa 2% (código 2, percentual 0200); juros de mora posições 161–173
 *   ZERADOS (cadastrados fixos pelo gerente); protesto 392–393 ZERADO
 *   (fixado pelo gerente).
 * - Posições 02–03 do detalhe: "02" emissão via Matriz, "04" via Filiais;
 *   posições 04–17 = CNPJ do emissor da nota; posições 352–381 = razão
 *   social do sacador/avalista.
 * - Arquivo: header tipo 0 + detalhes tipo 1 + registro tipo 4 de NF-e
 *   (obrigatório, chave de acesso) + trailer tipo 9; nome DAYDDMMS.TXT.
 * - DV do Nosso Número: módulo 10 sobre carteira(121)+Nosso Número.
 * - Linhas com 400 posições, terminador \r\n, encoding ISO-8859-1.
 */

import type { DaycovalConfig } from '@/services/daycoval'
import { padLeftZeros, padRightSpaces } from './formatters'

/**
 * Título com os dados adicionais exigidos pelo layout Daycoval (preenchidos a
 * partir do cadastro do cliente/sacado e da NF-e vinculada ao título).
 */
export interface DaycovalTituloArquivo {
  id: string
  numero_titulo: string
  data_vencimento: string
  /** Valor do título em reais (usa valor_atualizado quando houver). */
  valor: string | number
  cliente: string
  /** CNPJ do emissor da nota (posições 04–17 quando tipo "04"). */
  cnpj_emissor?: string
  /** "02" = emissão via Matriz, "04" = emissão via Filiais (posições 02–03). */
  tipo_emissao?: string
  cnpj_sacado?: string
  sacado?: string
  endereco?: string
  bairro?: string
  cep?: string
  cidade?: string
  uf?: string
  /** Espécie do título (posições 134–135; 01 = duplicata). */
  especie?: string
  /** Chave de acesso da NF-e (registro tipo 4 — obrigatório). */
  chave_nfe?: string
  data_emissao?: string
  /** Razão social do sacador/avalista (posições 352–381). */
  sacador_avalista?: string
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

export interface DaycovalArquivoResult {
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
 * Gera o arquivo CNAB400 completo do Daycoval a partir dos títulos selecionados.
 * Cada título consome um Nosso Número sequencial da faixa configurada
 * (config.nosso_numero_atual → config.nosso_numero_final, faixa de testes
 * 00001001–00001050). Lança erro quando a faixa esgota ou quando um título
 * está sem a chave de acesso da NF-e (registro tipo 4 é obrigatório).
 */
export function generateDaycovalCnab400(
  config: DaycovalConfig,
  titulos: DaycovalTituloArquivo[],
  sequenciaDoDia: number,
  agora = new Date(),
): DaycovalArquivoResult {
  if (titulos.length === 0) {
    throw new Error('Nenhum título selecionado para gerar a remessa.')
  }

  const lines: string[] = []
  const convenio = padRightSpaces(config.convenio || '', 20)
  const cnpjMatriz = digitsOnly(String(config.cnpj_cedente ?? ''), '33516806000196')
  const nomeCedente = sane(config.empresa_nome || 'GR INDUSTRIA DE ALIMENTOS S A')
  const carteira = digitsOnly(config.carteira, '121')
  const agencia = digitsOnly(config.agencia, '0001').padStart(4, '0')
  const agenciaDv = digitsOnly(config.agencia_dv, '9').slice(0, 1)
  const conta = digitsOnly(config.conta, '1520982').padStart(7, '0')
  const contaDv = digitsOnly(config.conta_dv, '4').slice(0, 1)
  const operacao = digitsOnly(config.operacao, '2149404').padStart(7, '0')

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
  h += convenio // 027–046: convênio 190600910432100, brancos à direita
  h += padRightSpaces(nomeCedente, 30) // 047–076: nome do cedente
  h += '707' // 077–079: número do banco na compensação
  h += padRightSpaces('BANCO DAYCOVAL S A', 15) // 080–094: nome do banco
  h += `${dd}${mm}${aa}` // 095–100: data de gravação DDMMAA
  h += padLeftZeros(1, 7) // 101–107: nº do aviso bancário
  h += spaces(7) // 108–114: branco
  h += spaces(29) // 115–143: identificação do título na empresa (branco)
  h += padLeftZeros(sequenciaDoDia, 5) // 144–148: nº sequencial da remessa no dia
  h += spaces(246) // 149–394: branco
  h += '000001' // 395–400: sequencial do registro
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
  const titulosComNossoNumero: DaycovalArquivoResult['titulosComNossoNumero'] = []

  for (const t of titulos) {
    if (nnAtual > nnFinal) {
      throw new Error(
        `Faixa de Nosso Número esgotada (${config.nosso_numero_inicial} a ${config.nosso_numero_final}). Solicite nova faixa ao Banco Daycoval.`,
      )
    }
    const nossoNumero = padLeftZeros(nnAtual, 8) // 063–070
    const dvNosso = modulo10(`${carteira}${nossoNumero}`) // DV módulo 10 (manual 707)
    nnAtual += 1

    const valorCents = toCents(t.valor)
    valorTotal += valorCents / 100

    const tipoEmissao = t.tipo_emissao === '04' ? '04' : '02'
    const cnpjEmissor =
      tipoEmissao === '04' ? digitsOnly(t.cnpj_emissor, cnpjMatriz).padStart(14, '0') : cnpjMatriz

    let d = ''
    d += '1' // 001: tipo do registro
    d += tipoEmissao // 002–003: "02" via Matriz | "04" via Filiais
    d += cnpjEmissor // 004–017: CNPJ do emissor da nota
    d += convenio // 018–037: convênio, brancos à direita
    d += padRightSpaces(sane(t.numero_titulo), 25) // 038–062: nº do documento de cobrança
    d += nossoNumero // 063–070: Nosso Número (faixa do banco)
    d += String(dvNosso) // 071: DV módulo 10 do Nosso Número
    d += String(dvNosso) // 072: dígitos de auto conferência
    d += ' ' // 073: branco
    d += carteira // 074–076: carteira 121
    d += '01' // 077–078: identificação da ocorrência (01 = remessa)
    d += padRightSpaces(sane(t.numero_titulo), 10) // 079–088: nº do documento
    d += ddmmaa(t.data_vencimento) // 089–094: vencimento DDMMAA
    d += padLeftZeros(valorCents, 13) // 095–107: valor do título
    d += '6' // 108: código de emissão de boleto = "6" (instrução do banco)
    d += '07' // 109–110: complemento do banco cobrador (707)
    d += carteira // 111–113: carteira
    d += agencia // 114–117: agência 0001
    d += agenciaDv // 118: DV da agência (9)
    d += conta // 119–125: conta corrente 1520982
    d += contaDv // 126: DV da conta (4)
    d += operacao // 127–133: operação 2149404 (também no código de barras)
    d += padRightSpaces(sane(t.especie || '01'), 2) // 134–135: espécie (01 = duplicata)
    d += 'N' // 136: aceite
    d += ddmmaa(t.data_emissao || '') // 137–142: data de emissão DDMMAA
    d += '2' // 143: código de multa (2 = percentual)
    d += padLeftZeros(Math.round((config.multa_percentual || 2) * 100), 4) // 144–147: 2% = 0200
    d += '0' // 148: código de mora (sem mora — fixada pelo gerente)
    d += zeros(12) // 149–160: valor de mora ZERADO
    d += zeros(13) // 161–173: juros de mora ZERADOS (cadastrados fixos pelo gerente)
    d += zeros(13) // 174–186: valor do desconto (não conceder)
    d += zeros(13) // 187–199: valor do abatimento
    d += '02' // 200–201: tipo de inscrição do sacado (02 = CNPJ)
    d += digitsOnly(t.cnpj_sacado).padStart(14, '0') // 202–215: CNPJ do sacado
    d += padRightSpaces(sane(t.sacado || t.cliente), 40) // 216–255: nome do sacado
    d += padRightSpaces(sane(t.endereco), 40) // 256–295: endereço
    d += padRightSpaces(sane(t.bairro), 15) // 296–310: bairro
    d += padRightSpaces(sane(t.cep), 8) // 311–318: CEP
    d += padRightSpaces(sane(t.cidade), 15) // 319–333: cidade
    d += padRightSpaces(sane(t.uf), 2) // 334–335: UF
    d += spaces(16) // 336–351: branco
    d += padRightSpaces(sane(t.sacador_avalista), 30) // 352–381: razão social sacador/avalista
    d += spaces(10) // 382–391: branco
    d += '00' // 392–393: prazo de protesto ZERADO (fixado pelo gerente)
    d += ' ' // 394: branco
    d += padLeftZeros(seq++, 6) // 395–400: sequencial do registro
    lines.push(d)

    // -------------------------------------------------------------
    // REGISTRO TIPO 4 — NF-e (OBRIGATÓRIO, 1 por detalhe)
    // -------------------------------------------------------------
    const chave = String(t.chave_nfe || '').replace(/\D/g, '')
    if (chave.length !== 44) {
      throw new Error(
        `Título ${t.numero_titulo}: chave de acesso da NF-e ausente ou inválida (registro tipo 4 é obrigatório pelo Banco Daycoval).`,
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
    filename: `${config.sigla_arquivo || 'DAY'}${dd}${mm}${sequenciaDoDia}.TXT`,
    quantidadeTitulos: titulos.length,
    valorTotal,
    primeiroNossoNumero: primeiro,
    ultimoNossoNumero: ultimo,
    titulosComNossoNumero,
  }
}

/** Próximo Nosso Número após a faixa consumida (para atualizar o config). */
export function proximoNossoNumero(ultimoUsado: string): string {
  const n = parseInt((ultimoUsado || '0').replace(/\D/g, ''), 10)
  return padLeftZeros((Number.isFinite(n) ? n : 0) + 1, 8)
}
