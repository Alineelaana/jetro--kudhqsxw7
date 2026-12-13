import { useCallback, useMemo, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { BarChart3, TrendingUp } from 'lucide-react'
import pb from '@/lib/pocketbase/client'
import {
  DialogVisualizacaoDocumento,
  type DocumentoConsulta,
} from '@/components/comissao/comissao-analitica-dialogs'

// Gráficos do Relatório de FLEX — mesmo padrão do Dashboard de Boletos
// (screen-dashboard-boletos.tsx): barras em CSS puro, sem biblioteca de
// gráficos. Calculados a partir dos MESMOS registros já carregados pela tela
// (página atual, já filtrada no servidor por período/RCA/cliente/produto/
// marca/fornecedor e isolada por empresa) — nenhuma segunda consulta.
// Cada barra é clicável: abre um Dialog shadcn com os movimentos que formam
// aquela barra (mesma apresentação da tabela da tela), também sem consulta.

/** Campos que os gráficos e o detalhe precisam (subconjunto de FlexMovementRow). */
export interface FlexChartRow {
  id: string
  created: string
  type: string
  valor_flex: number
  pedido_huram: string
  cliente_name: string
  rca_name: string
  produto_descricao: string
  marca: string
  fornecedor: string
}

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const SEM_MARCA = '(Sem marca)'
const SEM_DATA = '(Sem data)'
const EMPTY = '—'
const TOP_MARCAS = 8
const MAX_MESES = 12

type TipoDetalhe =
  | { kind: 'marca'; chave: string; titulo: string }
  | {
      kind: 'mes'
      chave: string
      titulo: string
      tipo: 'criado' | 'gasto' | 'ambos'
    }
  | null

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

function chaveMes(r: FlexChartRow): string | null {
  const d = new Date(r.created)
  if (Number.isNaN(d.getTime())) return null
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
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
    const chave = chaveMes(r)
    if (chave) {
      const d = new Date(r.created)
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

function labelMes(chave: string): string {
  const [ano, mes] = chave.split('-')
  const d = new Date(Date.UTC(Number(ano), Number(mes) - 1, 1))
  return d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
}

export function FlexCharts({ rows }: { rows: FlexChartRow[] }) {
  const { marcas, meses } = useMemo(() => agregacoes(rows), [rows])
  const [detalhe, setDetalhe] = useState<TipoDetalhe>(null)
  // Consulta do pedido para o DialogVisualizacaoDocumento (mesmo padrão da
  // Comissão Analítica): busca sales_orders por order_number e abre o mesmo
  // dialog de documento usado lá — a tela de origem permanece montada, então
  // filtros, página, seleção e rolagem do relatório ficam preservados.
  const [documento, setDocumento] = useState<DocumentoConsulta | null>(null)
  const [dialogPedidoAberto, setDialogPedidoAberto] = useState(false)
  const [buscandoPedido, setBuscandoPedido] = useState<string | null>(null)

  const abrirPedido = useCallback(async (numeroPedido: string) => {
    const codigo = numeroPedido.trim()
    if (!codigo) return
    setBuscandoPedido(codigo)
    let dados: Record<string, unknown> | null = null
    try {
      dados = (await pb
        .collection('sales_orders')
        .getFirstListItem(`order_number = "${codigo.replace(/"/g, '\\"')}"`)) as Record<
        string,
        unknown
      >
    } catch {
      // Pedido não encontrado: abre o dialog com as informações disponíveis
    }
    setDocumento({ tipo: 'pedido', codigo, dados })
    setDialogPedidoAberto(true)
    setBuscandoPedido(null)
  }, [])

  const maxAbsMarca = Math.max(1, ...marcas.map((m) => Math.abs(m.total)))
  const maxAbsMes = Math.max(1, ...meses.flatMap((m) => [m.criado, m.gasto]))
  const vazio = rows.length === 0 || (marcas.length === 0 && meses.length === 0)

  const movimentosDetalhe = useMemo(() => {
    if (!detalhe) return []
    if (detalhe.kind === 'marca') {
      return rows.filter((r) => ((r.marca || '').trim() || SEM_MARCA) === detalhe.chave)
    }
    if (detalhe.tipo === 'ambos') {
      return rows.filter((r) => chaveMes(r) === detalhe.chave)
    }
    return rows.filter((r) => {
      if (chaveMes(r) !== detalhe.chave) return false
      const v = Number(r.valor_flex) || 0
      return detalhe.tipo === 'criado' ? v > 0 : v <= 0
    })
  }, [detalhe, rows])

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
              <button
                key={m.marca}
                type="button"
                onClick={() => setDetalhe({ kind: 'marca', chave: m.marca, titulo: m.marca })}
                className="flex w-full cursor-pointer items-center gap-2 rounded px-1 py-1 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={`Ver movimentos da marca ${m.marca}: FLEX líquido de ${brl(m.total)}`}
              >
                <span className="w-32 shrink-0 truncate text-muted-foreground" title={m.marca}>
                  {m.marca}
                </span>
                <span
                  className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
                  aria-hidden="true"
                >
                  <span
                    className={`block h-full rounded-full ${m.total >= 0 ? 'bg-primary' : 'bg-red-500'}`}
                    style={{
                      width: `${Math.max(2, Math.round((Math.abs(m.total) / maxAbsMarca) * 100))}%`,
                    }}
                  />
                </span>
                <span className="w-28 shrink-0 text-right tabular-nums text-muted-foreground">
                  {brl(m.total)}
                </span>
              </button>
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
            <div className="flex h-44 items-end gap-3 overflow-x-auto pb-1">
              {meses.map((m) => (
                <div
                  key={m.chave}
                  className="flex h-full min-w-14 flex-1 flex-col items-center justify-end gap-1"
                >
                  <div className="flex h-full w-full items-end justify-center gap-1">
                    {m.criado > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setDetalhe({
                            kind: 'mes',
                            chave: m.chave,
                            titulo: `${m.label} — criado`,
                            tipo: 'criado',
                          })
                        }
                        className="w-3 cursor-pointer rounded-t bg-emerald-500 outline-none motion-safe:transition-all focus-visible:ring-2 focus-visible:ring-ring"
                        style={{
                          height: `${Math.max(4, Math.round((m.criado / maxAbsMes) * 100))}%`,
                        }}
                        title={`Criado: ${brl(m.criado)} — clique para ver os movimentos`}
                        aria-label={`Ver movimentos de FLEX criado em ${m.label}: ${brl(m.criado)}`}
                      />
                    )}
                    {m.gasto > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setDetalhe({
                            kind: 'mes',
                            chave: m.chave,
                            titulo: `${m.label} — gasto`,
                            tipo: 'gasto',
                          })
                        }
                        className="w-3 cursor-pointer rounded-t bg-red-500 outline-none motion-safe:transition-all focus-visible:ring-2 focus-visible:ring-ring"
                        style={{
                          height: `${Math.max(4, Math.round((m.gasto / maxAbsMes) * 100))}%`,
                        }}
                        title={`Gasto: ${brl(m.gasto)} — clique para ver os movimentos`}
                        aria-label={`Ver movimentos de FLEX gasto em ${m.label}: ${brl(m.gasto)}`}
                      />
                    )}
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
              tabela (página atual, já filtrada). Clique numa barra para ver os movimentos.
            </p>
          )}
        </CardContent>
      </Card>

      <FlexDetailDialog
        detalhe={detalhe}
        movimentos={movimentosDetalhe}
        buscandoPedido={buscandoPedido}
        onAbrirPedido={(numero) => void abrirPedido(numero)}
        onClose={() => setDetalhe(null)}
      />

      {/* Mesmo dialog de documento da Comissão Analítica: consulta o pedido em
          sales_orders e exibe os dados — a tela de origem fica montada, então
          filtros, página e rolagem do relatório permanecem preservados. */}
      <DialogVisualizacaoDocumento
        documento={documento}
        open={dialogPedidoAberto}
        onOpenChange={setDialogPedidoAberto}
      />
    </div>
  )
}

/** Dialog de detalhe: movimentos que formam a barra clicada — sem consulta. */
function FlexDetailDialog({
  detalhe,
  movimentos,
  buscandoPedido,
  onAbrirPedido,
  onClose,
}: {
  detalhe: TipoDetalhe
  movimentos: FlexChartRow[]
  /** Número do pedido em consulta (loading) — desabilita o botão da linha. */
  buscandoPedido: string | null
  /** Abre o pedido da linha com o mesmo dialog de documento da Comissão Analítica. */
  onAbrirPedido: (numeroPedido: string) => void
  onClose: () => void
}) {
  const pedidoComAcao = (numero: string | undefined): React.ReactNode => {
    const codigo = (numero || '').trim()
    // Sem pedido na linha: sem ação (célula muda, mas nada clicável nem quebra).
    if (!codigo) return EMPTY
    return (
      <Button
        type="button"
        variant="link"
        size="sm"
        className="h-auto px-0 py-0 text-xs underline-offset-2"
        disabled={buscandoPedido === codigo}
        onClick={() => onAbrirPedido(codigo)}
        aria-label={`Abrir pedido ${codigo}`}
      >
        {buscandoPedido === codigo ? 'Abrindo…' : codigo}
      </Button>
    )
  }
  const totais = useMemo(() => {
    let criado = 0
    let gasto = 0
    for (const r of movimentos) {
      const v = Number(r.valor_flex) || 0
      if (v > 0) criado += v
      else gasto += Math.abs(v)
    }
    return { criado, gasto }
  }, [movimentos])

  const subtitulo =
    detalhe?.kind === 'mes'
      ? detalhe.tipo === 'ambos'
        ? `Movimentos de ${labelMes(detalhe.chave)}`
        : `Movimentos de FLEX ${detalhe.tipo} em ${labelMes(detalhe.chave)}`
      : 'Movimentos no período filtrado'

  return (
    <Dialog open={detalhe !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85dvh] max-w-3xl overflow-hidden sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="text-left">{detalhe?.titulo ?? ''}</DialogTitle>
          <DialogDescription className="text-left">
            {subtitulo} — {movimentos.length} movimento(s), criado {brl(totais.criado)}, gasto{' '}
            {brl(totais.gasto)}. Dados da página exibida (não refaz a consulta).
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-[60dvh] overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Pedido</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>RCA</TableHead>
                <TableHead>Produto</TableHead>
                <TableHead>Marca</TableHead>
                <TableHead>Fornecedor</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead className="text-right">Valor</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {movimentos.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="whitespace-nowrap">
                    {r.created ? new Date(r.created).toLocaleDateString('pt-BR') : SEM_DATA}
                  </TableCell>
                  <TableCell>{pedidoComAcao(r.pedido_huram)}</TableCell>
                  <TableCell>{r.cliente_name || EMPTY}</TableCell>
                  <TableCell>{r.rca_name || EMPTY}</TableCell>
                  <TableCell>{r.produto_descricao || EMPTY}</TableCell>
                  <TableCell>{r.marca || EMPTY}</TableCell>
                  <TableCell>{r.fornecedor || EMPTY}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{r.type || EMPTY}</Badge>
                  </TableCell>
                  <TableCell
                    className={
                      Number(r.valor_flex) > 0
                        ? 'text-right font-medium text-emerald-600'
                        : 'text-right font-medium text-red-600'
                    }
                  >
                    {brl(Number(r.valor_flex) || 0)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default FlexCharts
