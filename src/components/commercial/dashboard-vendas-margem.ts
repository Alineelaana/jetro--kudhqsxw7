// Margem de lucro do Dashboard de Vendas — cálculo a partir dos dados reais.
//
// Fonte de custo escolhida (conferida no banco ao vivo: nenhum ambiente tem
// sales_orders.margin_estimated populado e products/pricing_config estão sem
// custo em massa): custo unitário do PRODUTO — products.last_cost, com
// fallback cost_average → cost_price (campos text; vírgula decimal aceita).
// O casamento item→produto usa product_id ou product_code do item do pedido.
// Quando o pedido tem margin_estimated populado (%), ele é usado como margem
// do pedido (fonte primária). Pedido sem nenhuma fonte de custo tem margem
// INDETERMINADA (null → "—" na tela), NUNCA 0 — zero é margem real; ausência
// de custo é dado ausente.
import { parseOrderItems } from '@/services/sales-invoicing-flow'

export type MapaCusto = Map<string, number>

export interface ProdutoCustoRow {
  id?: unknown
  code?: unknown
  sku?: unknown
  last_cost?: unknown
  cost_average?: unknown
  cost_price?: unknown
  [key: string]: unknown
}

export interface PedidoMargemInput {
  created?: string
  total_value?: unknown
  margin_estimated?: unknown
  items?: unknown
}

export interface MargemAgregada {
  // Margem % do conjunto (lucro / faturamento dos pedidos com custo conhecido)
  // — null quando NENHUM pedido tem custo conhecido.
  pct: number | null
  // Lucro somado (R$) dos pedidos com margem conhecida.
  lucro: number
  // Faturamento (R$) só dos pedidos com margem conhecida (base do %).
  receitaBase: number
  pedidosComMargem: number
}

const chave = (v: unknown) =>
  String(v ?? '')
    .trim()
    .toLowerCase()

// Converte text numérico em number (aceita vírgula decimal); vazio/inválido = null.
export function parseNum(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  const s = String(v).trim()
  if (!s) return null
  const n = s.includes(',') ? parseFloat(s.replace(/\./g, '').replace(',', '.')) : parseFloat(s)
  return Number.isFinite(n) ? n : null
}

// Índice de custo unitário por produto: id E código → custo
// (last_cost → cost_average → cost_price). Produto sem nenhum custo não entra.
export function buildMapaCusto(produtos: ProdutoCustoRow[]): MapaCusto {
  const mapa: MapaCusto = new Map()
  for (const p of produtos || []) {
    const custo = parseNum(p.last_cost) ?? parseNum(p.cost_average) ?? parseNum(p.cost_price)
    if (custo === null) continue
    for (const k of [chave(p.id), chave(p.code), chave(p.sku)]) {
      if (k && !mapa.has(k)) mapa.set(k, custo)
    }
  }
  return mapa
}

export function custoNoMapa(mapa: MapaCusto, ...cands: unknown[]): number | null {
  for (const c of cands) {
    const k = chave(c)
    if (!k) continue
    const custo = mapa.get(k)
    if (custo !== undefined) return custo
  }
  return null
}

// Lucro (R$) de um pedido: 1º margin_estimated gravado no pedido (%, sobre o
// total_value); sem ele, receita − custo dos itens pelo custo do produto.
// Itens sem custo são ignorados (não viram 0); se NENHUM item tem custo,
// a margem do pedido é indeterminada (null).
export function lucroPedido(o: PedidoMargemInput, mapa: MapaCusto): number | null {
  const receita = parseNum(o.total_value) ?? 0
  const pct = parseNum(o.margin_estimated)
  if (pct !== null) return (pct / 100) * receita
  const itens = parseOrderItems(o.items)
  if (itens.length === 0) return null
  let custoTotal = 0
  let algumCusto = false
  for (const it of itens) {
    const rec = { ...(it as object) } as Record<string, unknown>
    const custoUnit = custoNoMapa(mapa, rec?.product_id, rec?.product_code)
    if (custoUnit === null) continue
    algumCusto = true
    custoTotal += (parseNum(rec?.quantity) ?? 0) * custoUnit
  }
  if (!algumCusto) return null
  return receita - custoTotal
}

// Margem % de UM pedido (lucro / total_value) — null quando a margem do
// pedido é indeterminada (sem custo conhecido) ou o pedido não tem valor.
export function margemPedido(o: PedidoMargemInput, mapa: MapaCusto): number | null {
  const receita = parseNum(o.total_value)
  if (receita === null || receita <= 0) return null
  const l = lucroPedido(o, mapa)
  if (l === null) return null
  return (l / receita) * 100
}

// Margem agregada do conjunto: % = lucro / faturamento, calculada SOMENTE
// sobre os pedidos com margem conhecida — custo ausente não vira 0 e não
// dilui a base. Sem nenhum pedido com custo → pct null ("—" na tela).
export function agregaMargem(orders: PedidoMargemInput[], mapa: MapaCusto): MargemAgregada {
  let lucro = 0
  let receitaBase = 0
  let pedidosComMargem = 0
  for (const o of orders) {
    const l = lucroPedido(o, mapa)
    if (l === null) continue
    lucro += l
    receitaBase += parseNum(o.total_value) ?? 0
    pedidosComMargem += 1
  }
  return {
    pct: receitaBase > 0 ? (lucro / receitaBase) * 100 : null,
    lucro,
    receitaBase,
    pedidosComMargem,
  }
}
