// Exportação CSV do Dashboard de Vendas — mesmo padrão simples das telas de
// relatório do Comercial (semicolon + BOM para o Excel brasileiro).

export interface VendasResumoExport {
  faturamento: number
  pedidos: number
  ticketMedio: number
  faturamentoAnterior: number
  pedidosAnterior: number
  variacaoPct: number | null
}

export function exportVendasDashboardCsv(resumo: VendasResumoExport, filtros: string[]) {
  const brl = (v: number) => v.toFixed(2).replace('.', ',')
  const pct = (v: number | null) =>
    v === null ? '' : `${v >= 0 ? '+' : ''}${v.toFixed(1).replace('.', ',')}%`
  const lines: string[] = []
  lines.push('Dashboard de Vendas')
  filtros.filter(Boolean).forEach((f) => lines.push(f))
  lines.push('')
  lines.push('Indicador;Valor')
  lines.push(`Faturamento do período;${brl(resumo.faturamento)}`)
  lines.push(`Pedidos do período;${resumo.pedidos}`)
  lines.push(`Ticket médio;${brl(resumo.ticketMedio)}`)
  lines.push(`Faturamento do período anterior;${brl(resumo.faturamentoAnterior)}`)
  lines.push(`Pedidos do período anterior;${resumo.pedidosAnterior}`)
  lines.push(`Variação % de faturamento;${pct(resumo.variacaoPct)}`)
  const csv = '\uFEFF' + lines.join('\r\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'dashboard-vendas.csv'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
