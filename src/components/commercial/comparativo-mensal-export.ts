// Exportação CSV do Comparativo Mensal de Pedidos — mesmo padrão simples das
// telas de relatório do Comercial (semicolon + BOM para o Excel brasileiro).
import type { MesAgg } from './comparativo-mensal-pedidos-screen'
import { STATUS_LABELS, STATUS_TODOS } from './comparativo-mensal-status'

export function exportComparativoCsv(
  agg: MesAgg[],
  ano: number,
  filtros: { cliente: string; rca: string; marca: string; produto?: string; status?: string },
) {
  const rotuloStatus = (s: string | undefined) =>
    !s || s === STATUS_TODOS ? 'Todos' : (STATUS_LABELS[s] ?? s)
  const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
  const brl = (v: number) => v.toFixed(2).replace('.', ',')
  const variacao = (atual: number, anterior: number) => {
    if (anterior === 0) return ''
    const v = ((atual - anterior) / anterior) * 100
    return v.toFixed(1).replace('.', ',')
  }
  const lines: string[] = []
  lines.push(`Comparativo Mensal de Pedidos;Ano ${ano} vs ${ano - 1}`)
  if (filtros.cliente) lines.push(`Cliente;${filtros.cliente}`)
  if (filtros.rca && filtros.rca !== 'todos') lines.push(`RCA;${filtros.rca}`)
  lines.push(`Status;${rotuloStatus(filtros.status)}`)
  if (filtros.marca) lines.push(`Marca;${filtros.marca}`)
  if (filtros.produto) lines.push(`Produto aplicado;${filtros.produto}`)
  lines.push('')
  lines.push(`Mês;Pedidos ${ano};Valor ${ano};Pedidos ${ano - 1};Valor ${ano - 1};Variação % valor`)
  agg.forEach((m, i) => {
    lines.push(
      `${MESES[i]};${m.qtdAtual};${brl(m.valorAtual)};${m.qtdAnterior};${brl(m.valorAnterior)};${variacao(m.valorAtual, m.valorAnterior)}`,
    )
  })
  const csv = '\uFEFF' + lines.join('\r\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `comparativo-mensal-pedidos-${ano}.csv`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
