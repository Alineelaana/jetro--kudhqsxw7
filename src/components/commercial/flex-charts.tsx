import { useMemo } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { BarChart3, TrendingUp } from 'lucide-react'

// Gráficos do Relatório de FLEX — mesmo padrão do Dashboard de Boletos
// (screen-dashboard-boletos.tsx): barras em CSS puro, sem biblioteca de
// gráficos. Calculados a partir dos MESMOS registros já carregados pela tela
// (página atual, já filtrada no servidor por período/RCA/cliente/produto/
// marca/fornecedor e isolada por empresa) — nenhuma segunda consulta.

/** Campos que os gráficos precisam (subconjunto de FlexMovementRow). */
export interface FlexChartRow {
  created: string
  valor_flex: number
  marca: string
}

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const SEM_MARCA = '(sem marca)'
const TOP_MARCAS = 8
const MAX_MESES = 12

interface MarcaAgg {
  marca: string
  criado: number
  gasto: number
  total: number
}

interface MesAgg {
  chave: string
  label: string
  criado: number
  gasto: number
}

function agregacoes(rows: FlexChartRow[]): { marcas: MarcaAgg[]; meses: MesAgg[] } {
  const porMarca = new Map<string, MarcaAgg>()
  const porMes = new Map<string, MesAgg>()
  for (const r of rows) {
    const v = Number(r.valor_flex) || 0
    const chaveMarca = (r.marca || '').trim() || SEM_MARCA
    const m = porMarca.get(chaveMarca) ?? {
      marca: chaveMarca,
      criado: 0,
      gasto: 0,
      total: 0,
    }
    if (v > 0) m.criado += v
    else m.gasto += Math.abs(v)
    m.total += v
    porMarca.set(chaveMarca, m)

    // created (autodate, UTC) → chave YYYY-MM do mês do movimento
    const d = new Date(r.created)
    if (!Number.isNaN(d.getTime())) {
      const chave = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
      const mes =
        porMes.get(chave) ??
        ({
          chave,
          label: d
            .toLocaleDateString('pt-BR', { month: 'short', year: '2-digit', timeZone: 'UTC' })
            .replace('.', ''),
          criado: 0,
          gasto: 0,
        } as MesAgg)
      if (v > 0) mes.criado += v
      else mes.gasto += Math.abs(v)
      porMes.set(chave, mes)
    }
  }
  const marcas = Array.from(porMarca.values())
    .sort((a, b) => Math.abs(b.total) - Math.abs(a.total))
    .slice(0, TOP_MARCAS)
  const meses = Array.from(porMes.values())
    .sort((a, b) => a.chave.localeCompare(b.chave))
    .slice(-MAX_MESES)
  return { marcas, meses }
}

export function FlexCharts({ rows }: { rows: FlexChartRow[] }) {
  const { marcas, meses } = useMemo(() => agregacoes(rows), [rows])

  const maxAbsMarca = Math.max(1, ...marcas.map((m) => Math.abs(m.total)))
  const maxAbsMes = Math.max(1, ...meses.flatMap((m) => [m.criado, m.gasto]))
  const vazio = rows.length === 0 || (marcas.length === 0 && meses.length === 0)

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Gráfico 1 — barras horizontais por marca (FLEX líquido, top 8) */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
            FLEX por marca {marcas.length > 0 && `(top ${marcas.length})`}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {marcas.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Nenhum movimento para os filtros aplicados — os dados da tabela alimentam este
              gráfico.
            </p>
          ) : (
            marcas.map((m) => (
              <div key={m.marca} className="flex items-center gap-2 text-xs">
                <span
                  className="w-32 shrink-0 truncate text-muted-foreground"
                  title={m.marca}
                  aria-hidden="true"
                >
                  {m.marca}
                </span>
                <div
                  className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
                  role="img"
                  aria-label={`${m.marca}: FLEX líquido de ${brl(m.total)} (criado ${brl(
                    m.criado,
                  )}, gasto ${brl(m.gasto)})`}
                >
                  <div
                    className={`h-full rounded-full ${m.total >= 0 ? 'bg-primary' : 'bg-red-500'}`}
                    style={{
                      width: `${Math.max(2, Math.round((Math.abs(m.total) / maxAbsMarca) * 100))}%`,
                    }}
                  />
                </div>
                <span className="w-28 shrink-0 text-right tabular-nums text-muted-foreground">
                  {brl(m.total)}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Gráfico 2 — evolução por mês do período (criado x gasto) */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
            Evolução no período
          </CardTitle>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-500" /> Criado
            </span>
            <span className="flex items-center gap-1">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-red-500" /> Gasto
            </span>
          </div>
        </CardHeader>
        <CardContent>
          {meses.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Nenhum movimento para os filtros aplicados — os dados da tabela alimentam este
              gráfico.
            </p>
          ) : (
            <div
              className="flex h-44 items-end gap-3 overflow-x-auto pb-1"
              role="img"
              aria-label={`Evolução mensal de FLEX: ${meses
                .map((m) => `${m.label} criado ${brl(m.criado)}, gasto ${brl(m.gasto)}`)
                .join('; ')}`}
            >
              {meses.map((m) => (
                <div
                  key={m.chave}
                  className="flex h-full min-w-14 flex-1 flex-col items-center justify-end gap-1"
                >
                  <div className="flex h-full w-full items-end justify-center gap-1">
                    <div
                      className="w-3 rounded-t bg-emerald-500 motion-reduce:transition-none"
                      style={{
                        height: `${m.criado > 0 ? Math.max(2, Math.round((m.criado / maxAbsMes) * 100)) : 0}%`,
                      }}
                      title={`Criado: ${brl(m.criado)}`}
                    />
                    <div
                      className="w-3 rounded-t bg-red-500 motion-reduce:transition-none"
                      style={{
                        height: `${m.gasto > 0 ? Math.max(2, Math.round((m.gasto / maxAbsMes) * 100)) : 0}%`,
                      }}
                      title={`Gasto: ${brl(m.gasto)}`}
                    />
                  </div>
                  <span className="whitespace-nowrap text-[10px] text-muted-foreground">
                    {m.label}
                  </span>
                </div>
              ))}
            </div>
          )}
          {!vazio && (
            <p className="mt-2 text-xs text-muted-foreground">
              Valores líquidos por marca e totais mensais calculados dos movimentos exibidos na
              tabela (página atual, já filtrada).
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export default FlexCharts
