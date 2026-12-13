import { useCallback, useEffect, useMemo, useState } from 'react'
import pb from '@/lib/pocketbase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { AlertCircle, RefreshCw, Search } from 'lucide-react'
import { mergeTenantFilter } from '@/lib/multitenancy'
import { FlexCharts } from './flex-charts'
import { usePedidoDialog } from './use-pedido-dialog'

// Campos conforme a coleção flex_movements real (migração 0385, autodate
// created/updated pela 0416). A tela antiga usava rca_nome/cliente/produto/
// tipo/valor — campos que não existem na coleção, o que esvaziava colunas e
// filtros. Todos os filtros vão ao servidor (PocketBase filtra no banco);
// os totais e a contagem refletem a consulta inteira (totalItems/páginas).
interface FlexMovementRow {
  id: string
  created: string
  type: string
  valor_flex: number
  charged_value: number
  rca_id: string
  rca_name: string
  empresa_id: string
  cliente_id: string
  cliente_name: string
  pedido_huram: string
  produto_id: string
  produto_descricao: string
  marca: string
  fornecedor: string
}

const EMPTY = '—'

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

// Escapa aspas duplas do valor digitado: sem isso um valor com " quebra a
// expressão de filtro no PocketBase e a consulta volta 400.
const esc = (v: string) => v.replace(/"/g, '\\"')

export function FlexReportScreen() {
  const [rows, setRows] = useState<FlexMovementRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [pageCount, setPageCount] = useState(1)
  const [totalItems, setTotalItems] = useState(0)
  const [rcas, setRcas] = useState<{ id: string; name: string }[]>([])

  // filtros
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [rca, setRca] = useState('todos')
  const [cliente, setCliente] = useState('')
  const [produto, setProduto] = useState('')
  const [marca, setMarca] = useState('')
  const [fornecedor, setFornecedor] = useState('')

  const fetchRows = useCallback(
    async (targetPage: number) => {
      setLoading(true)
      setError('')
      try {
        const filters: string[] = []
        // created/updated autodate adicionados à flex_movements pela migração
        // 0416 — antes disso qualquer filtro por created dava 400 no vivo.
        if (from) filters.push(`created>="${esc(from)} 00:00:00.000Z"`)
        if (to) filters.push(`created<="${esc(to)} 23:59:59.999Z"`)
        if (rca !== 'todos') filters.push(`rca_id="${esc(rca)}"`)
        if (cliente) filters.push(`cliente_name~"${esc(cliente)}"`)
        if (produto) filters.push(`produto_descricao~"${esc(produto)}"`)
        if (marca) filters.push(`marca~"${esc(marca)}"`)
        if (fornecedor) filters.push(`fornecedor~"${esc(fornecedor)}"`)
        const filter = mergeTenantFilter('empresa_id', filters.join(' && '))
        const list = await pb
          .collection('flex_movements')
          .getList<FlexMovementRow>(targetPage, 100, { filter })
        setRows(list.items as unknown as FlexMovementRow[])
        setPage(list.page)
        setPageCount(list.totalPages)
        setTotalItems(list.totalItems)
      } catch {
        setError('Não foi possível carregar os movimentos de FLEX.')
        setRows([])
      } finally {
        setLoading(false)
      }
    },
    [from, to, rca, cliente, produto, marca, fornecedor],
  )

  useEffect(() => {
    void fetchRows(1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from, to, rca, cliente, produto, marca, fornecedor])

  // Opções do select de RCA: cadastro de contas FLEX (id + nome), com
  // isolamento por empresa — o filtro server-side usa rca_id.
  useEffect(() => {
    let ativo = true
    pb.collection('flex_accounts')
      .getFullList<{ rca_id: string; rca_name: string }>({
        filter: mergeTenantFilter('empresa_id'),
        sort: 'rca_name',
      })
      .then((res) => {
        if (!ativo) return
        const vistos = new Map<string, string>()
        for (const a of res as unknown as { rca_id: string; rca_name: string }[]) {
          if (a.rca_id && !vistos.has(a.rca_id)) vistos.set(a.rca_id, a.rca_name || a.rca_id)
        }
        setRcas(Array.from(vistos, ([id, name]) => ({ id, name })))
      })
      .catch(() => {
        if (ativo) setRcas([])
      })
    return () => {
      ativo = false
    }
  }, [])

  const totais = useMemo(() => {
    let criado = 0
    let gasto = 0
    for (const r of rows) {
      const v = Number(r.valor_flex) || 0
      if (v > 0) criado += v
      else gasto += Math.abs(v)
    }
    return { criado, gasto }
  }, [rows])

  const clearFilters = () => {
    setFrom('')
    setTo('')
    setRca('todos')
    setCliente('')
    setProduto('')
    setMarca('')
    setFornecedor('')
  }

  // Coluna "Pedido" clicável na tabela principal: mesmo padrão do detalhe dos
  // gráficos (hook compartilhado use-pedido-dialog) — busca em sales_orders
  // por order_number e abre o DialogVisualizacaoDocumento (Comissão Analítica)
  // como dialog sobre a própria tela, sem troca de rota; ao fechar, filtros,
  // página e rolagem da tabela ficam intactos.
  const { abrirPedido, buscandoPedido, dialogPedido } = usePedidoDialog()

  const pedidoComAcao = (numero: string | undefined): React.ReactNode => {
    const codigo = (numero || '').trim()
    // Sem pedido na linha: "—" como texto puro, sem link e sem erro.
    if (!codigo) return EMPTY
    return (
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
    )
  }

  return (
    <div className="space-y-6 p-6" data-testid="flex-report-screen">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Relatório de FLEX</h1>
          <p className="text-sm text-muted-foreground">
            Movimentos de FLEX por pedido, cliente e produto, com totais do período.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void fetchRows(page)}>
          <RefreshCw className="mr-2 h-4 w-4" /> Atualizar
        </Button>
      </div>

      <Card>
        <CardContent className="grid gap-3 p-4 md:grid-cols-4">
          <div className="space-y-1">
            <span className="text-xs font-medium">Data inicial</span>
            <Input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              aria-label="Data inicial"
            />
          </div>
          <div className="space-y-1">
            <span className="text-xs font-medium">Data final</span>
            <Input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              aria-label="Data final"
            />
          </div>
          <div className="space-y-1">
            <span className="text-xs font-medium">RCA / Vendedor</span>
            <Select value={rca} onValueChange={setRca}>
              <SelectTrigger aria-label="RCA / Vendedor">
                <SelectValue placeholder="Todos" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos</SelectItem>
                {rcas.map((opt) => (
                  <SelectItem key={opt.id} value={opt.id}>
                    {opt.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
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
            <span className="text-xs font-medium">Produto</span>
            <Input
              value={produto}
              onChange={(e) => setProduto(e.target.value)}
              placeholder="Buscar produto"
              aria-label="Produto"
            />
          </div>
          <div className="space-y-1">
            <span className="text-xs font-medium">Marca</span>
            <Input
              value={marca}
              onChange={(e) => setMarca(e.target.value)}
              placeholder="Buscar marca"
              aria-label="Marca"
            />
          </div>
          <div className="space-y-1">
            <span className="text-xs font-medium">Fornecedor</span>
            <Input
              value={fornecedor}
              onChange={(e) => setFornecedor(e.target.value)}
              placeholder="Buscar fornecedor"
              aria-label="Fornecedor"
            />
          </div>
          <div className="flex items-end">
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <Search className="mr-2 h-4 w-4 rotate-90" /> Limpar filtros
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Movimentos no período</p>
            <p className="text-2xl font-semibold">{totalItems}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Flex criado</p>
            <p className="text-2xl font-semibold text-emerald-600">{brl(totais.criado)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Flex gasto</p>
            <p className="text-2xl font-semibold text-red-600">{brl(totais.gasto)}</p>
          </CardContent>
        </Card>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4" /> {error}
        </div>
      )}

      <FlexCharts rows={rows} />

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-8 w-full" />
              ))}
            </div>
          ) : (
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
                {rows.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={9}
                      className="py-8 text-center text-sm text-muted-foreground"
                    >
                      Nenhum movimento de FLEX encontrado para os filtros aplicados.
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell>
                        {r.created ? new Date(r.created).toLocaleDateString('pt-BR') : EMPTY}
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
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {pageCount > 1 && (
        <div className="flex items-center justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => void fetchRows(page - 1)}
          >
            Anterior
          </Button>
          <span className="text-sm text-muted-foreground">
            Página {page} de {pageCount}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= pageCount}
            onClick={() => void fetchRows(page + 1)}
          >
            Próxima
          </Button>
        </div>
      )}

      {/* Mesmo dialog de documento da Comissão Analítica (hook compartilhado
          use-pedido-dialog): abre o pedido sobre a própria tela, sem troca de
          rota — ao fechar, filtros, página e rolagem da tabela ficam intactos. */}
      {dialogPedido}
    </div>
  )
}

export default FlexReportScreen
