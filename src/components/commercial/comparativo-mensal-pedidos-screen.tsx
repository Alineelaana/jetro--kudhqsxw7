import { useCallback, useEffect, useMemo, useState } from 'react'
import { parseOrderItems } from '@/services/sales-invoicing-flow'
import pb from '@/lib/pocketbase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { AlertCircle, Download, RefreshCw, X } from 'lucide-react'
import { mergeTenantFilter, isUserSup } from '@/lib/multitenancy'
import { usePedidoDialog } from './use-pedido-dialog'
import { exportComparativoCsv } from './comparativo-mensal-export'
import { STATUS_PEDIDO_OPTIONS, STATUS_TODOS, isStatusValido } from './comparativo-mensal-status'

// Campos reais da coleção sales_orders (conferidos no backend): order_number,
// status, client_name, rca_name, company (isolamento multitenancy), total_value
// (text) e created (autodate). total_value chega como text — conversão via
// Number no agregador. Não existem campos inventados. status (text com índice):
// valores reais conferidos no backend — a esteira grava as strings legíveis de
// SALES_ORDER_STAGES (src/lib/order-sales-rules.ts), ex. "Aguardando
// Aprovação", "Cancelado"; opções em comparativo-mensal-status.ts.
interface SalesOrderRow {
  id: string
  created: string
  order_number: string
  status: string
  client_name: string
  rca_name: string
  total_value: string
  company: string
}

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']

const EMPTY = '—'

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

// Escapa aspas duplas do valor digitado: sem isso um valor com " quebra a
// expressão de filtro no PocketBase e a consulta volta 400 (pegadinha já
// registrada no projeto).
const esc = (v: string) => v.replace(/"/g, '\\"')

const ANO_ATUAL = new Date().getFullYear()
const ANOS = Array.from({ length: 6 }, (_, i) => ANO_ATUAL - i)

export interface MesAgg {
  qtdAtual: number
  valorAtual: number
  qtdAnterior: number
  valorAnterior: number
}

function agregaMes(orders: SalesOrderRow[], ano: number, campo: 'Atual' | 'Anterior'): number[] {
  const qtd = new Array(12).fill(0)
  for (const o of orders) {
    const d = new Date(o.created)
    if (Number.isNaN(d.getTime())) continue
    if (d.getFullYear() === ano) qtd[d.getMonth()]++
  }
  void campo
  return qtd
}

function agregaValor(orders: SalesOrderRow[], ano: number): number[] {
  const valor = new Array(12).fill(0)
  for (const o of orders) {
    const d = new Date(o.created)
    if (Number.isNaN(d.getTime())) continue
    if (d.getFullYear() === ano) valor[d.getMonth()] += Number(o.total_value) || 0
  }
  return valor
}

function variacaoPct(atual: number, anterior: number): number | null {
  if (anterior === 0) return null
  return ((atual - anterior) / anterior) * 100
}

export function ComparativoMensalPedidosScreen() {
  const [ano, setAno] = useState(ANO_ATUAL)
  const [cliente, setCliente] = useState('')
  const [rca, setRca] = useState('todos')
  const [status, setStatus] = useState(STATUS_TODOS)
  const [marca, setMarca] = useState('')
  const [produto, setProduto] = useState('')
  const [empresa, setEmpresa] = useState('todas')
  const [empresas, setEmpresas] = useState<{ id: string; nome: string }[]>([])
  const [rcas, setRcas] = useState<{ id: string; name: string }[]>([])
  const [ordersAtual, setOrdersAtual] = useState<SalesOrderRow[]>([])
  const [ordersAnterior, setOrdersAnterior] = useState<SalesOrderRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Detalhe do mês: dados já em memória (mesmo padrão do flex-charts.tsx —
  // sem nova consulta ao PocketBase).
  const [detalhe, setDetalhe] = useState<{ mes: number; ano: number } | null>(null)

  const { abrirPedido, buscandoPedido, dialogPedido } = usePedidoDialog()

  const sup = useMemo(() => isUserSup(), [])

  // Consulta os dois anos em paralelo (jan a dez do ano selecionado e do
  // anterior), com filtros server-side e isolamento por empresa (campo
  // company da sales_orders, conforme TENANT_COLLECTIONS).
  const fetchOrders = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const filters: string[] = []
      if (cliente) filters.push(`client_name~"${esc(cliente)}"`)
      if (rca !== 'todos') filters.push(`rca_name="${esc(rca)}"`)
      // Status é campo real da coleção (índice idx_sales_orders_status): vai ao
      // servidor nas DUAS consultas, combinado via && com os demais. Valor
      // validado contra as opções conhecidas (isStatusValido) e com aspas
      // escapadas — valor inválido não entra na expressão (evita 400) e apenas
      // não casa com nenhum pedido (estado vazio amigável).
      if (status !== STATUS_TODOS && isStatusValido(status)) filters.push(`status="${esc(status)}"`)
      if (empresa !== 'todas') filters.push(`company="${esc(empresa)}"`)
      const base = filters.join(' && ')

      const loadAno = async (y: number) => {
        const periodo = `created>="${y}-01-01 00:00:00.000Z" && created<="${y}-12-31 23:59:59.999Z"`
        const filter = mergeTenantFilter('company', [periodo, base].filter(Boolean).join(' && '))
        return pb
          .collection('sales_orders')
          .getFullList<SalesOrderRow>({ filter, batch: 500, sort: '-created' })
      }

      const [atual, anterior] = await Promise.all([loadAno(ano), loadAno(ano - 1)])
      setOrdersAtual((atual || []) as unknown as SalesOrderRow[])
      setOrdersAnterior((anterior || []) as unknown as SalesOrderRow[])
    } catch {
      setError('Não foi possível carregar os pedidos do período.')
      setOrdersAtual([])
      setOrdersAnterior([])
    } finally {
      setLoading(false)
    }
  }, [ano, cliente, rca, empresa, status])

  useEffect(() => {
    void fetchOrders()
  }, [fetchOrders])

  // Opções de RCA: cadastro de representantes (mesma fonte da Consulta de
  // Pedidos, que filtra por rca_name). Falha só esvazia as opções.
  useEffect(() => {
    let ativo = true
    pb.collection('representantes')
      .getFullList<{ id: string; name: string }>({ sort: 'name', batch: 500 })
      .then((res) => {
        if (!ativo) return
        setRcas((res || []).filter((r) => r.name).map((r) => ({ id: r.id, name: String(r.name) })))
      })
      .catch(() => {
        if (ativo) setRcas([])
      })
    return () => {
      ativo = false
    }
  }, [])

  // Empresas para o seletor (o SUP pode ver todas; o não-SUP já é isolado
  // pelo mergeTenantFilter independentemente do seletor).
  useEffect(() => {
    if (!sup) return
    let ativo = true
    pb.collection('empresas')
      .getFullList<{ id: string; nome_fantasia?: string; name?: string }>({
        sort: 'nome_fantasia',
        batch: 500,
      })
      .then((res) => {
        if (!ativo) return
        setEmpresas(
          (res || []).map((e) => ({
            id: e.id,
            nome: String(e.nome_fantasia || e.name || e.id),
          })),
        )
      })
      .catch(() => {
        if (ativo) setEmpresas([])
      })
    return () => {
      ativo = false
    }
  }, [sup])

  const qtdAtual = useMemo(() => agregaMes(ordersAtual, ano, 'Atual'), [ordersAtual, ano])
  const qtdAnterior = useMemo(
    () => agregaMes(ordersAnterior, ano - 1, 'Anterior'),
    [ordersAnterior, ano],
  )
  const valorAtual = useMemo(() => agregaValor(ordersAtual, ano), [ordersAtual, ano])
  const valorAnterior = useMemo(() => agregaValor(ordersAnterior, ano - 1), [ordersAnterior, ano])

  // Marca e produto não são campos diretos de sales_orders (ficam no JSON
  // items): filtros aplicados em memória sobre os pedidos carregados, sem
  // inventar campo no banco. Cada filtro casa campos reais dos itens:
  // marca → item.marca; produto → product_id/product_code/product_name/name/
  // description (o que existir no item). Item sem items, com JSON malformado
  // ou campos ausentes NÃO derruba a tela (parseOrderItems devolve [] e o
  // pedido simplesmente não casa com o termo digitado).
  const itemMatch = useCallback((o: SalesOrderRow, termo: string, keys: string[]) => {
    if (!termo) return true
    const items = parseOrderItems((o as unknown as { items?: unknown }).items)
    return items.some((it) => {
      const rec = it as unknown as Record<string, unknown>
      for (const k of keys) {
        const v = rec?.[k]
        if (v !== undefined && v !== null && String(v).toLowerCase().includes(termo)) return true
      }
      return false
    })
  }, [])

  const marcaMatch = useCallback(
    (o: SalesOrderRow) => itemMatch(o, marca.trim().toLowerCase(), ['marca']),
    [itemMatch, marca],
  )

  const produtoMatch = useCallback(
    (o: SalesOrderRow) =>
      itemMatch(o, produto.trim().toLowerCase(), [
        'product_id',
        'product_code',
        'product_name',
        'name',
        'description',
      ]),
    [itemMatch, produto],
  )

  // Pedidos após os filtros de marca/produto (ambos em memória sobre os rows
  // já filtrados no servidor por ano/cliente/RCA/empresa) — usados por cards,
  // gráfico, tabela e detalhe.
  const rowsAtualFiltradas = useMemo(
    () => ordersAtual.filter((o) => marcaMatch(o) && produtoMatch(o)),
    [ordersAtual, marcaMatch, produtoMatch],
  )
  const rowsAnteriorFiltradas = useMemo(
    () => ordersAnterior.filter((o) => marcaMatch(o) && produtoMatch(o)),
    [ordersAnterior, marcaMatch, produtoMatch],
  )

  const qtdAtualF = useMemo(
    () => agregaMes(rowsAtualFiltradas, ano, 'Atual'),
    [rowsAtualFiltradas, ano],
  )
  const qtdAnteriorF = useMemo(
    () => agregaMes(rowsAnteriorFiltradas, ano - 1, 'Anterior'),
    [rowsAnteriorFiltradas, ano],
  )
  const valorAtualF = useMemo(() => agregaValor(rowsAtualFiltradas, ano), [rowsAtualFiltradas, ano])
  const valorAnteriorF = useMemo(
    () => agregaValor(rowsAnteriorFiltradas, ano - 1),
    [rowsAnteriorFiltradas, ano],
  )

  const agg: MesAgg[] = useMemo(
    () =>
      MESES.map((_, i) => ({
        qtdAtual: qtdAtualF[i],
        valorAtual: valorAtualF[i],
        qtdAnterior: qtdAnteriorF[i],
        valorAnterior: valorAnteriorF[i],
      })),
    [qtdAtualF, qtdAnteriorF, valorAtualF, valorAnteriorF],
  )

  const totalAtual = agg.reduce((s, m) => s + m.valorAtual, 0)
  const totalAnterior = agg.reduce((s, m) => s + m.valorAnterior, 0)
  const qtdTotalAtual = agg.reduce((s, m) => s + m.qtdAtual, 0)
  const qtdTotalAnterior = agg.reduce((s, m) => s + m.qtdAnterior, 0)

  const maxValor = Math.max(1, ...valorAtual, ...valorAnterior)

  const pedidosDoMes = useMemo(() => {
    if (!detalhe) return []
    const fonte = detalhe.ano === ano ? rowsAtualFiltradas : rowsAnteriorFiltradas
    return fonte.filter((o) => {
      const d = new Date(o.created)
      return (
        !Number.isNaN(d.getTime()) &&
        d.getFullYear() === detalhe.ano &&
        d.getMonth() === detalhe.mes
      )
    })
  }, [detalhe, rowsAtualFiltradas, rowsAnteriorFiltradas, ano])

  const semPedidos = !loading && !error && qtdTotalAtual === 0 && qtdTotalAnterior === 0

  const clearFilters = () => {
    setCliente('')
    setRca('todos')
    setStatus(STATUS_TODOS)
    setMarca('')
    setProduto('')
    setEmpresa('todas')
  }

  return (
    <div className="space-y-6 p-6" data-testid="comparativo-mensal-pedidos-screen">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Comparativo Mensal de Pedidos</h1>
          <p className="text-sm text-muted-foreground">
            Pedidos por mês: ano {ano} versus ano {ano - 1}, em quantidade e valor.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportComparativoCsv(agg, ano, { cliente, rca, marca, produto, status })}
          >
            <Download className="mr-2 h-4 w-4" /> Exportar CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => void fetchOrders()}>
            <RefreshCw className="mr-2 h-4 w-4" /> Atualizar
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="grid gap-3 p-4 md:grid-cols-5">
          <div className="space-y-1">
            <span className="text-xs font-medium">Ano de referência</span>
            <Select value={String(ano)} onValueChange={(v) => setAno(Number(v))}>
              <SelectTrigger aria-label="Ano de referência">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ANOS.map((a) => (
                  <SelectItem key={a} value={String(a)}>
                    {a} (vs {a - 1})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {sup && (
            <div className="space-y-1">
              <span className="text-xs font-medium">Empresa</span>
              <Select value={empresa} onValueChange={setEmpresa}>
                <SelectTrigger aria-label="Empresa">
                  <SelectValue placeholder="Todas" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todas">Todas</SelectItem>
                  {empresas.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="space-y-1">
            <span className="text-xs font-medium">Cliente</span>
            <Input
              value={cliente}
              onChange={(e) => setCliente(e.target.value)}
              placeholder="Buscar cliente"
              aria-label="Cliente"
            />
          </div>
          <div className="space-y-1">
            <span className="text-xs font-medium">RCA / Representante</span>
            <Select value={rca} onValueChange={setRca}>
              <SelectTrigger aria-label="RCA / Representante">
                <SelectValue placeholder="Todos" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos</SelectItem>
                {rcas.map((opt) => (
                  <SelectItem key={opt.id} value={opt.name}>
                    {opt.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <span className="text-xs font-medium">Status do pedido</span>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger aria-label="Status do pedido">
                <SelectValue placeholder="Todos" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={STATUS_TODOS}>Todos os status</SelectItem>
                {STATUS_PEDIDO_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <span className="text-xs font-medium">Marca</span>
            <Input
              value={marca}
              onChange={(e) => setMarca(e.target.value)}
              placeholder="Buscar marca (itens)"
              aria-label="Marca"
            />
          </div>
          <div className="space-y-1">
            <span className="text-xs font-medium">Produto</span>
            <Input
              value={produto}
              onChange={(e) => setProduto(e.target.value)}
              placeholder="Buscar produto (itens)"
              aria-label="Produto"
            />
          </div>
          <div className="flex items-end md:col-span-5">
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X className="mr-2 h-4 w-4" /> Limpar filtros
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Pedidos {ano}</p>
            <p className="text-2xl font-semibold">{qtdTotalAtual}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Valor {ano}</p>
            <p className="text-2xl font-semibold text-emerald-600">{brl(totalAtual)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Pedidos {ano - 1}</p>
            <p className="text-2xl font-semibold">{qtdTotalAnterior}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Valor {ano - 1}</p>
            <p className="text-2xl font-semibold text-muted-foreground">{brl(totalAnterior)}</p>
          </CardContent>
        </Card>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4" /> {error}
        </div>
      )}

      {/* Gráfico de barras CSS próprio (padrão flex-charts/Dashboard de
          Boletos): dois tons por mês, ano atual vs anterior. Cada barra é um
          botão que abre o detalhe do mês. */}
      <Card>
        <CardContent className="p-4">
          {loading ? (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-8 w-full" />
              ))}
            </div>
          ) : semPedidos ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              Nenhum pedido encontrado para {ano} e {ano - 1}
              {status !== STATUS_TODOS ? ` no status "${status}"` : ''} com os filtros aplicados.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-3 w-3 rounded-sm bg-emerald-500" /> {ano}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-3 w-3 rounded-sm bg-slate-400" /> {ano - 1}
                </span>
              </div>
              <div className="flex items-end gap-1 overflow-x-auto pb-2">
                {MESES.map((mes, i) => {
                  const hAtual = Math.round((valorAtual[i] / maxValor) * 120)
                  const hAnterior = Math.round((valorAnterior[i] / maxValor) * 120)
                  return (
                    <div key={mes} className="flex min-w-[48px] flex-1 flex-col items-center gap-1">
                      <div className="flex h-[130px] items-end gap-0.5">
                        <button
                          type="button"
                          className="w-4 rounded-t-sm bg-emerald-500 transition-colors hover:bg-emerald-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700 disabled:opacity-40 motion-reduce:transition-none"
                          style={{ height: Math.max(hAtual, valorAtual[i] > 0 ? 4 : 1) }}
                          disabled={qtdAtual[i] === 0}
                          onClick={() => setDetalhe({ mes: i, ano })}
                          aria-label={`Detalhe dos pedidos de ${mes} ${ano}`}
                        />
                        <button
                          type="button"
                          className="w-4 rounded-t-sm bg-slate-400 transition-colors hover:bg-slate-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-600 disabled:opacity-40 motion-reduce:transition-none"
                          style={{ height: Math.max(hAnterior, valorAnterior[i] > 0 ? 4 : 1) }}
                          disabled={qtdAnterior[i] === 0}
                          onClick={() => setDetalhe({ mes: i, ano: ano - 1 })}
                          aria-label={`Detalhe dos pedidos de ${mes} ${ano - 1}`}
                        />
                      </div>
                      <span className="text-[11px] text-muted-foreground">{mes}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mês</TableHead>
                <TableHead className="text-right">Pedidos {ano}</TableHead>
                <TableHead className="text-right">Valor {ano}</TableHead>
                <TableHead className="text-right">Pedidos {ano - 1}</TableHead>
                <TableHead className="text-right">Valor {ano - 1}</TableHead>
                <TableHead className="text-right">Variação % (valor)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="p-4">
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ) : semPedidos ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">
                    Nenhum pedido encontrado para o período e filtros aplicados.
                  </TableCell>
                </TableRow>
              ) : (
                agg.map((m, i) => {
                  const varQtd = variacaoPct(m.qtdAtual, m.qtdAnterior)
                  const varValor = variacaoPct(m.valorAtual, m.valorAnterior)
                  const cor = (v: number | null) =>
                    v === null
                      ? 'text-muted-foreground'
                      : v >= 0
                        ? 'text-emerald-600'
                        : 'text-red-600'
                  const fmtVar = (v: number | null) =>
                    v === null ? '—' : `${v >= 0 ? '+' : ''}${v.toFixed(1).replace('.', ',')}%`
                  return (
                    <TableRow key={MESES[i]}>
                      <TableCell>
                        <Button
                          type="button"
                          variant="link"
                          size="sm"
                          className="h-auto px-0 py-0 text-sm"
                          onClick={() => setDetalhe({ mes: i, ano })}
                          aria-label={`Abrir detalhe dos pedidos de ${MESES[i]} ${ano}`}
                        >
                          {MESES[i]}
                        </Button>
                      </TableCell>
                      <TableCell className="text-right">{m.qtdAtual}</TableCell>
                      <TableCell className="text-right">{brl(m.valorAtual)}</TableCell>
                      <TableCell className="text-right">{m.qtdAnterior}</TableCell>
                      <TableCell className="text-right">{brl(m.valorAnterior)}</TableCell>
                      <TableCell className={`text-right font-medium ${cor(varValor)}`}>
                        {fmtVar(varValor)}
                        <span className="ml-1 text-xs font-normal text-muted-foreground">
                          (qtd {fmtVar(varQtd)})
                        </span>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Detalhe do mês: Dialog sobre a própria tela (mesmo padrão do
          flex-charts), dados em memória; a coluna "Pedido" abre o
          DialogVisualizacaoDocumento via hook compartilhado use-pedido-dialog —
          ao fechar, filtros, ano e rolagem ficam intactos. */}
      <Dialog
        open={detalhe !== null}
        onOpenChange={(open) => {
          if (!open) setDetalhe(null)
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              Pedidos de {detalhe ? MESES[detalhe.mes] : ''} {detalhe?.ano}
            </DialogTitle>
            <DialogDescription>
              {pedidosDoMes.length} pedido(s) no mês com os filtros aplicados.
            </DialogDescription>
          </DialogHeader>
          {pedidosDoMes.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              Nenhum pedido encontrado neste mês para os filtros aplicados.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Pedido</TableHead>
                  <TableHead>Data</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead>RCA</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pedidosDoMes.map((o) => {
                  const codigo = (o.order_number || '').trim()
                  return (
                    <TableRow key={o.id}>
                      <TableCell>
                        {codigo ? (
                          <Button
                            type="button"
                            variant="link"
                            size="sm"
                            className="h-auto px-0 py-0 text-xs underline-offset-2"
                            disabled={buscandoPedido === codigo}
                            onClick={() => void abrirPedido(codigo)}
                            aria-label={`Abrir pedido ${codigo}`}
                          >
                            {buscandoPedido === codigo ? 'Abrindo…' : codigo}
                          </Button>
                        ) : (
                          EMPTY
                        )}
                      </TableCell>
                      <TableCell>
                        {o.created ? new Date(o.created).toLocaleDateString('pt-BR') : EMPTY}
                      </TableCell>
                      <TableCell>{o.client_name || EMPTY}</TableCell>
                      <TableCell>{o.rca_name || EMPTY}</TableCell>
                      <TableCell>{o.status || EMPTY}</TableCell>
                      <TableCell className="text-right">
                        {brl(Number(o.total_value) || 0)}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </DialogContent>
      </Dialog>

      {/* Mesmo dialog de documento da Comissão Analítica (hook compartilhado
          use-pedido-dialog): abre o pedido sobre a própria tela, sem troca de
          rota — ao fechar, filtros, ano e rolagem ficam intactos. */}
      {dialogPedido}
    </div>
  )
}

export default ComparativoMensalPedidosScreen
