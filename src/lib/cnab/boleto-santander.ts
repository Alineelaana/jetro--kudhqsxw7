/**
 * BOLETO BANCÁRIO — BANCO SANTANDER (033), carteira 101 (Cobrança Rápida
 * COM Registro)
 *
 * Monta o código de barras (44 posições, FEBRABAN) e a representação numérica
 * (linha digitável, 47 posições) a partir da configuração do convênio
 * (src/services/santander.ts) e do Nosso Número atribuído pelo gerador CNAB400
 * (src/lib/cnab/santander400.ts). Layout oficial do Santander
 * ("Código de Barras — Cobrança", v36):
 *
 *  01–03  Banco          033
 *  04     Moeda          9 (Real)
 *  05     DV geral       módulo 11 (pesos 2–9, da esquerda p/ direita sobre as
 *                        43 posições restantes; resto 0, 10 ou 1 → DV = 1)
 *  06–09  Fator venc.    dias corridos desde 03/07/2000
 *  10–19  Valor          em centavos (10 posições)
 *  20–44  Campo livre (25 posições) — padrão Santander:
 *         fixo "9"(1) + código do cedente/convênio(7) + Nosso Número(12)
 *         + DV do NN módulo 11 (>9 → 0)(1) + IOS "0"(1) + carteira "101"(3)
 */

import type { SantanderConfig } from '@/services/santander'
import { SANTANDER_BANCO_CODIGO } from '@/services/santander'
import { modulo10 } from './santander400'

/**
 * DV módulo 11 no padrão SANTANDER do código de barras: pesos 2–9 da ESQUERDA
 * para a direita sobre as 43 posições (excluída a posição do DV); resto 0, 10
 * ou 1 → DV = 1.
 */
export function modulo11SantanderBarras(num43: string): number {
  const digits = num43.replace(/\D/g, '')
  let soma = 0
  let peso = 2
  for (let i = 0; i < digits.length; i++) {
    soma += parseInt(digits[i], 10) * peso
    peso = peso >= 9 ? 2 : peso + 1
  }
  const resto = soma % 11
  const dv = 11 - resto
  return resto === 0 || resto === 10 || resto === 1 ? 1 : dv
}

/** DV módulo 11 do Nosso Número (pesos 2–9 da direita p/ esquerda; >9 → 0). */
export function dvNossoNumeroSantander(nossoNumero12: string): number {
  const digits = (nossoNumero12 || '').replace(/\D/g, '').padStart(12, '0').slice(-12)
  let soma = 0
  let peso = 2
  for (let i = digits.length - 1; i >= 0; i--) {
    soma += parseInt(digits[i], 10) * peso
    peso = peso >= 9 ? 2 : peso + 1
  }
  const resto = soma % 11
  const dv = 11 - resto
  return dv > 9 ? 0 : dv
}

/** Fator de vencimento numérico (dias desde 03/07/2000) — base 1000. */
export function fatorVencimentoNumberSantander(dataVencimento: string): number {
  const base = new Date(2000, 6, 3)
  const iso = (dataVencimento || '').slice(0, 10)
  const d = new Date(`${iso}T12:00:00`)
  if (Number.isNaN(d.getTime())) return 1000
  const diffDays = Math.round((d.getTime() - base.getTime()) / 86400000)
  return diffDays > 0 ? 1000 + diffDays : 1000
}

export interface BoletoSantanderInput {
  config: SantanderConfig
  numero_titulo: string
  data_vencimento: string
  valor: string | number
  nosso_numero: string // 8 dígitos já atribuído pelo gerador CNAB400
  sacado_nome: string
  sacado_cnpj?: string
  chave_nfe?: string
}

export interface BoletoSantander {
  codigo_barras: string // 44 dígitos
  linha_digitavel: string // XXXXX.DDDDD DDDDD.DDDDDD DDDDD.DDDDDD D DDDDDDDDDDDDD
  nosso_numero_completo: string // NN(12) + DV
  fator_vencimento: string
  valor: number
}

/**
 * Nosso Número completo no padrão Santander: 12 posições (8 do gerador CNAB400
 * completadas com zeros à esquerda) + DV módulo 11.
 */
export function nossoNumeroCompletoSantander(nossoNumero: string): string {
  const nn12 = (nossoNumero || '').replace(/\D/g, '').padStart(12, '0').slice(-12)
  return `${nn12}-${dvNossoNumeroSantander(nn12)}`
}

/**
 * Monta código de barras + linha digitável de um boleto Santander
 * (carteira 101 — Cobrança Rápida COM Registro).
 */
export function buildBoletoSantander(input: BoletoSantanderInput): BoletoSantander {
  const banco = SANTANDER_BANCO_CODIGO
  const moeda = '9'
  const fator = String(fatorVencimentoNumberSantander(input.data_vencimento))
  const valorCents = Math.round(
    (typeof input.valor === 'number'
      ? input.valor
      : parseFloat(String(input.valor || '0').replace(',', '.')) || 0) * 100,
  )
  const valor10 = String(valorCents).padStart(10, '0')

  const cedente = String(input.config.codigo_cedente || input.config.convenio || '0661363')
    .replace(/\D/g, '')
    .padStart(7, '0')
    .slice(-7)
  const nn8 = (input.nosso_numero || '').replace(/\D/g, '').padStart(8, '0').slice(-8)
  const nn12 = nn8.padStart(12, '0')
  const dvNN = dvNossoNumeroSantander(nn12)
  const ios = '0'
  const carteira = '101'

  // Campo livre (25 posições), padrão Santander:
  // fixo 9(1) + cedente(7) + NN(12) + DV NN(1) + IOS(1) + carteira(3)
  const campoLivre = `${'9'}${cedente}${nn12}${dvNN}${ios}${carteira}`.slice(0, 25)

  // DV geral (pos. 5) sobre as 43 posições SEM o DV: banco+moeda+fator+valor+campoLivre
  const dv = modulo11SantanderBarras(`${banco}${moeda}${fator}${valor10}${campoLivre}`)
  const codigoBarras = `${banco}${moeda}${dv}${fator}${valor10}${campoLivre}`

  // ---- Linha digitável (47 posições a partir do código de barras) ----
  // Bloco 1: banco+moeda+5 primeiras do campo livre + DV mod10
  const b1 = `${banco}${moeda}${campoLivre.slice(0, 5)}`
  const b1dv = modulo10(b1)
  // Bloco 2: próximas 10 do campo livre + DV mod10
  const b2 = campoLivre.slice(5, 15)
  const b2dv = modulo10(b2)
  // Bloco 3: próximas 10 do campo livre + DV mod10
  const b3 = campoLivre.slice(15, 25)
  const b3dv = modulo10(b3)
  // Bloco 4: DV geral · Bloco 5: fator(4) + valor(10)
  const linhaDigitavel = `${b1.slice(0, 5)}.${b1.slice(5)}${b1dv} ${b2}${b2dv} ${b3}${b3dv} ${dv} ${fator}${valor10}`

  return {
    codigo_barras: codigoBarras,
    linha_digitavel: linhaDigitavel,
    nosso_numero_completo: `${nn12}-${dvNN}`,
    fator_vencimento: fator,
    valor: valorCents / 100,
  }
}

/* ------------------------------------------------------------------ */
/* ITF (Interleaved 2 of 5) — geração do SVG do código de barras       */
/* ------------------------------------------------------------------ */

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

/**
 * Gera o SVG do código de barras em ITF para o boleto impresso.
 * A string de 44 dígitos do FEBRABAN tem comprimento par, sem padding.
 * Barra fina = 1 unidade; largura total 103 unidades (padrão FEBRABAN).
 */
export function itfSvgSantander(codigoBarras: string, height = 50): string {
  const d = (codigoBarras || '').replace(/\D/g, '')
  if (d.length === 0) return ''
  const data = d.length % 2 === 0 ? d : `0${d}`
  const runs: Array<{ w: number; bar: boolean }> = [{ w: 4, bar: false }]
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
  push(true, 3) // barra final larga (stop)
  push(false, 4) // quiet zone final

  const unit = 2 // px por unidade
  const totalW = runs.reduce((acc, r) => acc + r.w, 0) * unit
  let x = 0
  let rects = ''
  for (const r of runs) {
    if (r.bar) {
      rects += `<rect x="${x}" y="0" width="${r.w * unit}" height="${height}" fill="#000"/>`
    }
    x += r.w * unit
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${height}" viewBox="0 0 ${totalW} ${height}" role="img" aria-label="Código de barras do boleto">${rects}</svg>`
}

export default buildBoletoSantander
