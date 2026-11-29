/**
 * flex-rules.ts
 * Regras do FLEX por item — lado front (editor interno de pedidos), espelhando
 * a lógica do backend (POST /pedidos do avatarfv_api.js) e a constante
 * GRAN_ROMANO_EMPRESA_IDS de commercial-discount-config.ts.
 *
 * Regra: |flex| do item <= limite% do valor do item (qtd * preço unitário),
 * valendo pra cima E pra baixo. O limite é lido de
 * empresas.flex_percent_limite (migração 0386) com fallback 10.
 * - |flex| acima do limite: bloqueio impeditivo (pedido não grava).
 * - |flex| dentro do limite com FLEX aplicado: pedido grava como pendente de
 *   análise comercial (restricao_comercial = 'pendente_analise', status
 *   "Aguardando Aprovação").
 */

import { isGranRomanoEmpresa } from './commercial-discount-config'

/** Limite padrão quando a empresa não tem flex_percent_limite configurado. */
export const FLEX_PERCENT_LIMITE_PADRAO = 10

/** Motivo padrão gravado no pedido pendente de análise comercial por FLEX. */
export const FLEX_PENDING_REASON = 'FLEX aplicado nos itens — pendente de análise comercial'

export interface FlexItemInput {
  product: string
  quantity: number
  unit_price: number
  /** Valor do FLEX do item (pode ser negativo — desconto em dobro). */
  flex: number
}

export interface FlexItemCheck {
  item: number
  product: string
  flex: number
  valorItem: number
  limitePermitido: number
  estourado: boolean
}

export interface FlexValidationResult {
  /** Regra FLEX se aplica à empresa do pedido (grupo Gran Romano). */
  applies: boolean
  /** Lista por item com o resultado do comparativo contra o limite. */
  itens: FlexItemCheck[]
  /** Itens com |flex| acima do limite (bloqueio impeditivo). */
  erros: string[]
  /** Total de FLEX consumido dentro do limite (gera pendência comercial). */
  flexGastoTotal: number
  /** true quando há FLEX dentro do limite → pedido nasce pendente de análise. */
  flexAplicado: boolean
}

/**
 * Valida os itens de um pedido contra o limite de FLEX configurado.
 * Retorna `applies: false` quando a empresa não é do grupo Gran Romano
 * (regra idêntica ao backend).
 */
export function validateFlexItems(params: {
  empresaId?: string | null
  limitePercent?: number
  items: FlexItemInput[]
}): FlexValidationResult {
  const applies = isGranRomanoEmpresa(params.empresaId)
  const empty: FlexValidationResult = {
    applies,
    itens: [],
    erros: [],
    flexGastoTotal: 0,
    flexAplicado: false,
  }
  if (!applies) return empty

  const limiteRaw = Number(params.limitePercent)
  const limite = isNaN(limiteRaw) || limiteRaw <= 0 ? FLEX_PERCENT_LIMITE_PADRAO : limiteRaw
  const fator = limite / 100
  const erros: string[] = []
  const itens: FlexItemCheck[] = []
  let flexGastoTotal = 0
  let flexAplicado = false

  params.items.forEach((it, idx) => {
    const flex = Number(it.flex)
    if (isNaN(flex) || flex === 0) return
    const valorItem = (Number(it.quantity) || 0) * (Number(it.unit_price) || 0)
    const limitePermitido = Math.round(valorItem * fator * 100) / 100
    const absFlex = Math.abs(flex)
    const estourado = absFlex > limitePermitido + 0.009
    itens.push({
      item: idx + 1,
      product: it.product,
      flex,
      valorItem: Math.round(valorItem * 100) / 100,
      limitePermitido,
      estourado,
    })
    if (estourado) {
      erros.push(
        `Item ${idx + 1} (${it.product || 'produto'}): FLEX de R$ ${absFlex.toFixed(2)} supera o limite de ${limite}% do valor do item (máx. R$ ${limitePermitido.toFixed(2)}). Ajuste o FLEX antes de salvar.`,
      )
    } else {
      flexGastoTotal += absFlex
      flexAplicado = true
    }
  })

  return { applies, itens, erros, flexGastoTotal, flexAplicado }
}

export type NaturezaPedido = 'venda' | 'bonificacao' | 'consumo_proprio' | 'compra' | 'devolucao'

/**
 * Naturezas autorizadas ao usuário (users.naturezas_autorizadas, migração
 * 0383). "venda" é sempre autorizada a todos, mesmo sem a flag
 * autorizado_digitar_pedidos.
 */
export function isNaturezaAutorizada(params: {
  autorizadoDigitarPedidos?: boolean
  naturezasAutorizadas?: string[] | null
  natureza: string
}): boolean {
  const nat = (params.natureza || '').trim().toLowerCase()
  if (!nat || nat === 'venda' || nat === 'venda padrão' || nat === 'venda_padrao') return true
  if (!params.autorizadoDigitarPedidos) return false
  const list = (params.naturezasAutorizadas || []).map((n) =>
    String(n || '')
      .trim()
      .toLowerCase(),
  )
  return list.includes(nat)
}
