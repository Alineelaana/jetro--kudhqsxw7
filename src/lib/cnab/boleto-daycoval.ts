/**
 * BOLETO BANCÁRIO — BANCO DAYCOVAL (707), carteira 121
 *
 * Monta o código de barras (44 posições, FEBRABAN), a representação numérica
 * (linha digitável, 47 posições) e o SVG do código de barras em ITF
 * (Interleaved 2 of 5) a partir da configuração do convênio
 * (src/services/daycoval.ts) e do Nosso Número atribuído pelo gerador CNAB400
 * (src/lib/cnab/daycoval400.ts).
 *
 * Estrutura do código de barras (44 posições FEBRABAN):
 *  01–03  Banco          707
 *  04     Moeda          9 (Real)
 *  05     DV geral       módulo 11 (pesos 2..9) sobre as 43 posições restantes
 *  06–09  Fator venc.    dias corridos desde 03/07/2000
 *  10–19  Valor          em centavos (10 posições)
 *  20–44  Campo livre (25 posições) — padrão Daycoval (manual 707):
 *         carteira(3) + Nosso Número(8) + DV mod10(1) + agência(4) + conta(7)
 *         + conta DV(1) + operação(1ª posição do nº de operação 2149404)
 */

import type { DaycovalConfig } from '@/services/daycoval'
import { modulo10 } from './daycoval400'

/** DV módulo 11 (pesos 2..9, da direita para a esquerda) — FEBRABAN. */
export function modulo11Febraban(num43: string): number {
  const digits = num43.replace(/\D/g, '')
  let soma = 0
  let peso = 2
  for (let i = digits.length - 1; i >= 0; i--) {
    soma += parseInt(digits[i], 10) * peso
    peso = peso >= 9 ? 2 : peso + 1
  }
  const resto = soma % 11
  const dv = 11 - resto
  // 0, 10 e 11 geram DV 1 no código de barras FEBRABAN
  return dv === 0 || dv === 10 || dv === 11 ? 1 : dv
}

/** Fator de vencimento numérico (dias desde 03/07/2000) — base 1000. */
export function fatorVencimentoNumber(dataVencimento: string): number {
  const base = new Date(2000, 6, 3)
  const iso = (dataVencimento || '').slice(0, 10)
  const d = new Date(`${iso}T12:00:00`)
  if (Number.isNaN(d.getTime())) return 1000
  const diffDays = Math.round((d.getTime() - base.getTime()) / 86400000)
  return diffDays > 0 ? 1000 + diffDays : 1000
}

export interface BoletoDaycovalInput {
  config: DaycovalConfig
  numero_titulo: string
  data_vencimento: string
  valor: string | number
  nosso_numero: string // 8 dígitos já atribuído pelo gerador CNAB400
  sacado_nome: string
  sacado_cnpj?: string
  sacado_endereco?: string
  sacado_cep?: string
  sacado_cidade?: string
  sacado_uf?: string
}

export interface BoletoDaycoval {
  codigo_barras: string // 44 dígitos
  linha_digitavel: string // XXXXX.XXXXX XXXXX.XXXXXX XXXXX.XXXXXX X XXXXXXXXXXXXXX
  nosso_numero_completo: string // NN + DV
  fator_vencimento: string
  valor: number
}

/**
 * Monta código de barras + linha digitável de um boleto Daycoval.
 */
export function buildBoletoDaycoval(input: BoletoDaycovalInput): BoletoDaycoval {
  const { config } = input
  const banco = '707'
  const moeda = '9'
  const fator = String(fatorVencimentoNumber(input.data_vencimento))
  const valorCents = Math.round(
    (typeof input.valor === 'number'
      ? input.valor
      : parseFloat(String(input.valor || '0').replace(',', '.')) || 0) * 100,
  )
  const valor10 = String(valorCents).padStart(10, '0')

  const nn8 = (input.nosso_numero || '').replace(/\D/g, '').padStart(8, '0').slice(-8)
  const dvNN = modulo10(`${(config.carteira || '121').padStart(3, '0')}${nn8}`)
  const carteira = (config.carteira || '121').padStart(3, '0')
  const agencia = (config.agencia || '0001').replace(/\D/g, '').padStart(4, '0')
  const conta = (config.conta || '1520982').replace(/\D/g, '').padStart(7, '0')
  const contaDv = (config.conta_dv || '4').replace(/\D/g, '').slice(0, 1) || '0'
  const operacao = (config.operacao || '2149404').replace(/\D/g, '')

  // Campo livre (25 posições), padrão Daycoval:
  // carteira(3)+NN(8)+DV(1)+agência(4)+conta(7)+contaDV(1)+1ª pos. operação(1)
  const campoLivre =
    `${carteira}${nn8}${dvNN}${agencia}${conta}${contaDv}${operacao.slice(0, 1)}`.slice(0, 25)

  // DV geral (pos. 5) sobre as 43 posições SEM o DV: banco+moeda+fator+valor+campoLivre
  const dv = modulo11Febraban(`${banco}${moeda}${fator}${valor10}${campoLivre}`)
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
    nosso_numero_completo: `${nn8}-${dvNN}`,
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
export function itfSvg(codigoBarras: string, height = 50): string {
  const d = (codigoBarras || '').replace(/\D/g, '')
  if (d.length === 0) return ''
  const data = d.length % 2 === 0 ? d : `0${d}`
  const START = '0000' // quiet zone inicial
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

export default buildBoletoDaycoval
