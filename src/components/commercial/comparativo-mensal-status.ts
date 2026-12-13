// Valores do campo status de sales_orders, conferidos no backend (text com
// índice idx_sales_orders_status): a esteira grava as strings legíveis de
// SALES_ORDER_STAGES (src/lib/order-sales-rules.ts) — "Aguardando Aprovação"
// (use-menu-badges) e "Cancelado" (sales-order-standard-editor) confirmam o
// padrão. Nomes amigáveis já são os próprios valores; mapa só normaliza.
export const STATUS_TODOS = 'todos'

export const STATUS_PEDIDO_OPTIONS: { value: string; label: string }[] = [
  { value: 'Rascunho', label: 'Rascunho' },
  { value: 'Validado', label: 'Validado' },
  { value: 'Aguardando Aprovação', label: 'Aguardando Aprovação' },
  { value: 'Confirmado', label: 'Confirmado' },
  { value: 'Separação/Expedição', label: 'Separação/Expedição' },
  { value: 'Faturado Parcialmente', label: 'Faturado Parcialmente' },
  { value: 'Faturado Totalmente', label: 'Faturado Totalmente' },
  { value: 'Concluído', label: 'Concluído' },
  { value: 'Cancelado', label: 'Cancelado' },
  { value: 'Bloqueado', label: 'Bloqueado' },
]

export const STATUS_LABELS: Record<string, string> = Object.fromEntries(
  STATUS_PEDIDO_OPTIONS.map((s) => [s.value, s.label]),
)

// Valida a entrada antes de ir ao filtro: valor desconhecido/legado não
// quebra a consulta — cai fora (nenhum pedido casa) em vez de gerar 400.
export const isStatusValido = (v: string) =>
  v === STATUS_TODOS || STATUS_PEDIDO_OPTIONS.some((s) => s.value === v)
