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

// Campos conforme a coleção flex_movements real (migração 0385).
// A tela antiga usava rca_nome/cliente/produto/tipo/valor — campos que não
// existem na coleção, o que esvaziava colunas e filtros. Tipo e valor vêm
// mapeados para type/valor_flex; marca/fornecedor existem desde a 0385 e os
// seus filtros ficam NO CLIENTE (só página de 100 por vez é carregada).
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

export function FlexReportScreen() {
  const [rows, setRows] = useState<FlexMovementRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [pageCount, setPageCount] = useState(1)

  // filtros
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [rca, setRca] = useState('todos')
  const [supervisor, setSupervisor] = useState('todos')
  const [coordenador, setCoordenador] = useState('todos')
  const [gerente, setGerente] = useState('todos')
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
        if (from) filters.push(`created>="${from} 00:00:00"`)
        if (to) filters.push(`created<="${to} 23:59:59"`)
        if (rca !== 'todos') filters.push(`rca_id="${rca}"`)
        const filter = mergeTenantFilter('empresa', filters.join(' && '))
        const list = await pb
          .collection('flex_movements')
          .getList<FlexMovementRow>(targetPage, 100, {
            filter,
            sort: '-created',
          })
        setRows(list.items as unknown as FlexMovementRow[])
        setPage(list.page)
        setPageCount(list.totalPages)
      } catch {
        setError('Não foi possível carregar os movimentos de FLEX.')
        setRows([])
      } finally {
        setLoading(false)
      }
    },
    [from, to, rca],
  )

  useEffect(() => {
    void fetchRows(1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from, to, rca])

  const clientes = useMemo(
    () => Array.from(new Set(rows.map((r) => r.cliente).filter(Boolean))).sort(),
    [rows],
  )
  const rcas = useMemo(
    () => Array.from(new Set(rows.map((r) => r.rca_nome).filter(Boolean))).sort(),
    [rows],
  )

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (rca !== 'todos' && r.rca_nome !== rca) return false
      if (supervisor !== 'todos' && r.rca_nome !== supervisor) return false
      if (coordenador !== 'todos' && r.rca_nome !== coordenador) return false
      if (gerente !== 'todos' && r.rca_nome !== gerente) return false
      if (cliente && !(r.cliente || '').toLowerCase().includes(cliente.toLowerCase())) return false
      if (produto && !(r.produto || '').toLowerCase().includes(produto.toLowerCase())) return false
      if (marca && !(r.marca || '').toLowerCase().includes(marca.toLowerCase())) return false
      if (fornecedor && !(r.fornecedor || '').toLowerCase().includes(fornecedor.toLowerCase()))
        return false
      return true
    })
  }, [rows, rca, supervisor, coordenador, gerente, cliente, produto, marca, fornecedor])

  const totais = useMemo(() => {
    let criado = 0
    let gasto = 0
    for (const r of filtered) {
      const v = Number(r.valor) || 0
      if (v > 0) criado += v
      else gasto += Math.abs(v)
    }
    return { criado, gasto }
  }, [filtered])

  const clearFilters = () => {
    setFrom('')
    setTo('')
    setRca('todos')
    setSupervisor('todos')
    setCoordenador('todos')
    setGerente('todos')
    setCliente('')
    setProduto('')
    setMarca('')
    setFornecedor('')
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
                {rcas.map((n) => (
                  <SelectItem key={n} value={n}>
                    {n}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <span className="text-xs font-medium">Supervisor</span>
            <Select value={supervisor} onValueChange={setSupervisor}>
              <SelectTrigger aria-label="Supervisor">
                <SelectValue placeholder="Todos" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos</SelectItem>
                {rcas.map((n) => (
                  <SelectItem key={n} value={n}>
                    {n}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <span className="text-xs font-medium">Coordenador</span>
            <Select value={coordenador} onValueChange={setCoordenador}>
              <SelectTrigger aria-label="Coordenador">
                <SelectValue placeholder="Todos" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos</SelectItem>
                {rcas.map((n) => (
                  <SelectItem key={n} value={n}>
                    {n}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <span className="text-xs font-medium">Gerente</span>
            <Select value={gerente} onValueChange={setGerente}>
              <SelectTrigger aria-label="Gerente">
                <SelectValue placeholder="Todos" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos</SelectItem>
                {rcas.map((n) => (
                  <SelectItem key={n} value={n}>
                    {n}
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
            <p className="text-2xl font-semibold">{filtered.length}</p>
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
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={9}
                      className="py-8 text-center text-sm text-muted-foreground"
                    >
                      Nenhum movimento de FLEX encontrado para os filtros aplicados.
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell>
                        {r.created ? new Date(r.created).toLocaleDateString('pt-BR') : EMPTY}
                      </TableCell>
                      <TableCell>{r.order_id || EMPTY}</TableCell>
                      <TableCell>{r.cliente || EMPTY}</TableCell>
                      <TableCell>{r.rca_nome || EMPTY}</TableCell>
                      <TableCell>{r.produto || EMPTY}</TableCell>
                      <TableCell>{r.marca || EMPTY}</TableCell>
                      <TableCell>{r.fornecedor || EMPTY}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{r.tipo || EMPTY}</Badge>
                      </TableCell>
                      <TableCell
                        className={
                          Number(r.valor) > 0
                            ? 'text-right font-medium text-emerald-600'
                            : 'text-right font-medium text-red-600'
                        }
                      >
                        {brl(Number(r.valor) || 0)}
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
    </div>
  )
}

export default FlexReportScreen
