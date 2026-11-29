/**
 * bonificacao-rules.ts
 * Regra de bonificação (v0.0.797): todo pedido de bonificação precisa estar
 * atrelado a um pedido de venda válido para o mesmo cliente ou um cliente da
 * mesma rede (matriz/filial), digitado no MESMO DIA.
 *
 * Vínculo de rede: usa rede_clientes_id quando houver; sem rede, agrupa por
 * CNPJ raiz (8 primeiros dígitos do CNPJ).
 */

import type { SalesOrderRecord } from '@/lib/sales-types'

export interface BonificacaoLinkCheck {
  valid: boolean
  message: string
  linkedOrder?: SalesOrderRecord
}

export function onlyDigits(s: string | undefined | null): string {
  return String(s || '').replace(/\D/g, '')
}

/** CNPJ raiz (8 primeiros dígitos) — agrupa matriz e filiais. */
export function cnpjRoot(doc: string | undefined | null): string {
  const digits = onlyDigits(doc)
  return digits.length >= 8 ? digits.slice(0, 8) : digits
}

/** Cliente pertence à mesma rede (mesma rede_clientes_id ou mesmo CNPJ raiz)? */
export function sameNetwork(
  a: { rede_clientes_id?: unknown; customer_cnpj?: unknown },
  b: { rede_clientes_id?: unknown; customer_cnpj?: unknown },
): boolean {
  const redeA = String(a.rede_clientes_id || '').trim()
  const redeB = String(b.rede_clientes_id || '').trim()
  if (redeA && redeB && redeA === redeB) return true
  const rootA = cnpjRoot(a.customer_cnpj as string)
  const rootB = cnpjRoot(b.customer_cnpj as string)
  return rootA.length >= 8 && rootA === rootB
}

/** Mesmo dia (comparação de YYYY-MM-DD local). */
export function sameDay(dateA: string | Date, dateB: string | Date): boolean {
  const toKey = (d: string | Date) => {
    const dt = d instanceof Date ? d : new Date(d.length <= 10 ? `${d}T00:00:00` : d)
    if (isNaN(dt.getTime())) return ''
    const y = dt.getFullYear()
    const m = String(dt.getMonth() + 1).padStart(2, '0')
    const day = String(dt.getDate()).padStart(2, '0')
    return `${y}-${m}-${day}`
  }
  const keyA = toKey(dateA)
  const keyB = toKey(dateB)
  return keyA !== '' && keyA === keyB
}

function orderDateKey(o: SalesOrderRecord): string {
  const candidates = [
    (o as { order_date?: string }).order_date,
    o.created,
    (o as { created_at?: string }).created_at,
    (o as { date?: string }).date,
  ]
  for (const c of candidates) {
    if (c && String(c).trim()) return String(c)
  }
  return ''
}

/**
 * Valida o vínculo de um pedido de bonificação com o pedido de venda informado.
 */
export function checkBonificacaoLink(params: {
  bonifClientCnpj: string
  bonifClientRede?: string
  /** Todos os pedidos de venda (o chamador já deve ter filtrado por empresa). */
  salesOrders: SalesOrderRecord[]
  /** Número do pedido de venda informado pelo usuário. */
  linkedOrderNumber: string
  /** Data de emissão da bonificação (default: hoje). */
  bonifDate?: string | Date
}): BonificacaoLinkCheck {
  const numero = String(params.linkedOrderNumber || '').trim()
  if (!numero) {
    return {
      valid: false,
      message:
        'Informe o número do pedido de venda vinculado para continuar digitando a bonificação.',
    }
  }

  const hoje = params.bonifDate ?? new Date()
  const alvo = params.salesOrders.find(
    (o) =>
      String(o.order_number || '').trim() === numero &&
      String(o.status || '').toLowerCase() !== 'cancelado',
  )

  if (!alvo) {
    return {
      valid: false,
      message: `Pedido de venda nº ${numero} não localizado ou cancelado. A bonificação não pode continuar sem um pedido de venda válido.`,
    }
  }

  if (!sameDay(orderDateKey(alvo), hoje)) {
    return {
      valid: false,
      message: `Pedido de venda nº ${numero} não foi digitado no mesmo dia da bonificação. Regra: a venda deve ter sido emitida hoje.`,
      linkedOrder: alvo,
    }
  }

  const bonifRef = {
    rede_clientes_id: params.bonifClientRede || '',
    customer_cnpj: params.bonifClientCnpj,
  }
  const vendaRef = {
    rede_clientes_id: (alvo as { rede_clientes_id?: string }).rede_clientes_id || '',
    customer_cnpj: alvo.customer_cnpj,
  }

  if (!sameNetwork(bonifRef, vendaRef)) {
    return {
      valid: false,
      message: `Pedido de venda nº ${numero} pertence a outro cliente/rede. A bonificação exige venda para o mesmo cliente ou cliente da mesma rede (matriz/filial).`,
      linkedOrder: alvo,
    }
  }

  return {
    valid: true,
    message: `Bonificação atrelada ao pedido de venda nº ${numero} (mesmo dia, mesma rede). Enviada para análise comercial.`,
    linkedOrder: alvo,
  }
}
