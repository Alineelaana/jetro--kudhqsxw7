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
import { AlertCircle, Download, RefreshCw, TrendingDown, TrendingUp, X } from 'lucide-react'
import { mergeTenantFilter, isUserSup } from '@/lib/multitenancy'
import { usePedidoDialog } from './use-pedido-dialog'
import { exportVendasDashboardCsv } from './dashboard-vendas-export'
import { STATUS_PEDIDO_OPTIONS, STATUS_TODOS, isStatusValido } from './comparativo-mensal-status'
import {
  agregaMargem,
  buildMapaCusto,
  margemPedido,
  type MapaCusto,
  type MargemAgregada,
} from './dashboard-vendas-margem'
// Custo unitário dos produtos (products.last_cost → cost_average → cost_price),
// casado pelos campos reais dos itens via product_id/product_code. Produto sem
// custo não entra no mapa — item sem custo não vira margem 0.
const PRODUTOS_FIELDS = 'id,code,sku,last_cost,cost_average,cost_price'
const LOTE_PRODUTOS = 500

// Campos reais da coleção sales_orders (conferidos no backend — mesma fonte do
// Comparativo Mensal): order_number, status (text, índice
// idx_sales_orders_status — valores legíveis de SALES_ORDER_STAGES),
// client_name, rca_name, company (isolamento multitenancy), total_value (text)
// e created (autodate). total_value chega como text — conversão via Number.
// Marca fica no JSON items (não é campo de sales_orders) — casamento em
// memória via parseOrderItems, sem inventar campo no banco.
interface SalesOrderRow {
  id: string
  created: string
  order_number: string
  status: string
  client_name: string
  salesperson_name: string
  rca_name: string
  total_value: string
  company: string
  items?: unknown
  margin_estimated?: string
}

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']

const EMPTY = '—'

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

// Margem % exibida: null (sem custo conhecido) = "—", nunca 0%.
const fmtMargem = (m: MargemAgregada | null) =>
  !m || m.pct === null ? EMPTY : `${m.pct.toFixed(1).replace('.', ',')}%`

// Escapa aspas duplas do valor digitado: sem isso um valor com " quebra a
// expressão de filtro no PocketBase e a consulta volta 400 (pegadinha já
// registrada no projeto).
const esc = (v: string) => v.replace(/"/g, '\\"')

const ANO_ATUAL = new Date().getFullYear()

// Presets de período do filtro: datas calculadas em horário local e formatadas
// como ISO yyyy-mm-dd (mesmo formato consumido pelos inputs date e pelas
// consultas de created). "Personalizado" usa os inputs do usuário, que podem
// ficar vazios (limite aberto; ambos vazios = todo o histórico).
type PresetPeriodo =
  | 'mes-atual'
  | 'mes-anterior'
  | 'trimestre-atual'
  | 'ano-atual'
  | 'ultimos-12'
  | 'personalizado'

const PRESET_PADRAO: PresetPeriodo = 'ultimos-12'

const PRESET_OPTIONS: { value: PresetPeriodo; label: string }[] = [
  { value: 'mes-atual', label: 'Mês atual' },
  { value: 'mes-anterior', label: 'Mês anterior' },
  { value: 'trimestre-atual', label: 'Trimestre atual' },
  { value: 'ano-atual', label: 'Ano atual' },
  { value: 'ultimos-12', label: 'Últimos 12 meses' },
  { value: 'personalizado', label: 'Personalizado' },
]

const isoLocal = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

function calcularPeriodoPreset(p: PresetPeriodo): { dataInicial: string; dataFinal: string } {
  const hoje = new Date()
  switch (p) {
    case 'mes-atual':
      return {
        dataInicial: isoLocal(new Date(hoje.getFullYear(), hoje.getMonth(), 1)),
        dataFinal: isoLocal(hoje),
      }
    case 'mes-anterior':
      return {
        dataInicial: isoLocal(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)),
        dataFinal: isoLocal(new Date(hoje.getFullYear(), hoje.getMonth(), 0)),
      }
    case 'trimestre-atual':
      return {
        dataInicial: isoLocal(new Date(hoje.getFullYear(), Math.floor(hoje.getMonth() / 3) * 3, 1)),
        dataFinal: isoLocal(hoje),
      }
    case 'ano-atual':
      return {
        dataInicial: isoLocal(new Date(hoje.getFullYear(), 0, 1)),
        dataFinal: isoLocal(hoje),
      }
    case 'ultimos-12':
      return {
        dataInicial: isoLocal(new Date(hoje.getFullYear(), hoje.getMonth() - 11, 1)),
        dataFinal: isoLocal(hoje),
      }
    default:
      return { dataInicial: '', dataFinal: '' }
  }
}

function agregaMes(orders: SalesOrderRow[]): number[] {
  const qtd = new Array(12).fill(0)
  const valor = new Array(12).fill(0)
  for (const o of orders) {
    const d = new Date(o.created)
    if (Number.isNaN(d.getTime())) continue
    qtd[d.getMonth()]++
    valor[d.getMonth()] += Number(o.total_value) || 0
  }
  return valor
}

function agregaQtd(orders: SalesOrderRow[]): number {
  return orders.filter((o) => {
    const d = new Date(o.created)
    return !Number.isNaN(d.getTime())
  }).length
}

function agregaValor(orders: SalesOrderRow[]): number {
  return orders.reduce((s, o) => s + (Number(o.total_value) || 0), 0)
}

function variacaoPct(atual: number, anterior: number): number | null {
  if (anterior === 0) return null
  return ((atual - anterior) / anterior) * 100
}

const corVariacao = (v: number | null) =>
  v === null ? 'text-muted-foreground' : v >= 0 ? 'text-emerald-600' : 'text-red-600'

const fmtVariacao = (v: number | null) =>
  v === null ? '—' : `${v >= 0 ? '+' : ''}${v.toFixed(1).replace('.', ',')}%`

// Variação da margem em PONTOS PERCENTUAIS (p.p.) — % sobre % não faz sentido
// gerencial. Mesma cor (verde/vermelho), formato com "p.p.".
const fmtVariacaoPp = (v: number | null) =>
  v === null ? '—' : `${v >= 0 ? '+' : ''}${v.toFixed(1).replace('.', ',')} p.p.`
const corVariacaoPp = corVariacao

interface AggNome {
  nome: string
  valor: number
  qtd: number
  margem: MargemAgregada | null
}

function topPorNome(
  orders: SalesOrderRow[],
  key: (o: SalesOrderRow) => string,
  top = 10,
): AggNome[] {
  const map = new Map<string, AggNome>()
  for (const o of orders) {
    const nome = key(o)
    if (!nome) continue
    const atual = map.get(nome) || { nome, valor: 0, qtd: 0, margem: null }
    atual.valor += Number(o.total_value) || 0
    atual.qtd += 1
    map.set(nome, atual)
  }
  return [...map.values()].sort((a, b) => b.valor - a.valor).slice(0, top)
}

// Agrupa por nome somando valor/qtd E a margem agregada do grupo (mesma
// regra: só os pedidos com custo conhecido entram na % do grupo).
function topPorNomeComMargem(
  orders: SalesOrderRow[],
  key: (o: SalesOrderRow) => string,
  mapaCusto: MapaCusto,
  top = 10,
): AggNome[] {
  const map = new Map<string, AggNome>()
  const grupos = new Map<string, SalesOrderRow[]>()
  for (const o of orders) {
    const nome = key(o)
    if (!nome) continue
    const atual = map.get(nome) || { nome, valor: 0, qtd: 0, margem: null }
    atual.valor += Number(o.total_value) || 0
    atual.qtd += 1
    map.set(nome, atual)
    const g = grupos.get(nome) || []
    g.push(o)
    grupos.set(nome, g)
  }
  const lista = [...map.values()].sort((a, b) => b.valor - a.valor).slice(0, top)
  for (const item of lista) {
    item.margem = agregaMargem(grupos.get(item.nome) || [], mapaCusto)
  }
  return lista
}

export function DashboardVendasScreen() {
  const [preset, setPreset] = useState<PresetPeriodo>(PRESET_PADRAO)
  const inicialPadrao = calcularPeriodoPreset(PRESET_PADRAO)
  const [dataInicial, setDataInicial] = useState(inicialPadrao.dataInicial)
  const [dataFinal, setDataFinal] = useState(inicialPadrao.dataFinal)
  const [cliente, setCliente] = useState('')
  const [rca, setRca] = useState('todos')
  const [status, setStatus] = useState(STATUS_TODOS)
  const [marca, setMarca] = useState('')
  const [empresa, setEmpresa] = useState('todas')
  const [vendedor, setVendedor] = useState('todos')
  const [empresas, setEmpresas] = useState<{ id: string; nome: string }[]>([])
  const [rcas, setRcas] = useState<{ id: string; name: string }[]>([])
  const [vendedores, setVendedores] = useState<{ id: string; name: string }[]>([])
  const [ordersAtual, setOrdersAtual] = useState<SalesOrderRow[]>([])
  const [ordersAnterior, setOrdersAnterior] = useState<SalesOrderRow[]>([])
  const [mapaCusto, setMapaCusto] = useState<MapaCusto>(() => new Map())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Detalhe por recorte: dados já em memória (mesmo padrão do Comparativo
  // Mensal / flex-charts.tsx — sem nova consulta ao PocketBase).
  const [detalhe, setDetalhe] = useState<{
    titulo: string
    pedidos: SalesOrderRow[]
  } | null>(null)

  const { abrirPedido, buscandoPedido, dialogPedido } = usePedidoDialog()

  const sup = useMemo(() => isUserSup(), [])

  const periodoAnterior = useMemo(() => {
    if (!dataInicial || !dataFinal) return null
    const ini = new Date(`${dataInicial}T00:00:00.000Z`)
    const fim = new Date(`${dataFinal}T23:59:59.999Z`)
    if (Number.isNaN(ini.getTime()) || Number.isNaN(fim.getTime())) return null
    const dias = Math.max(1, Math.round((fim.getTime() - ini.getTime()) / 86400000) + 1)
    const antFim = new Date(ini.getTime() - 86400000)
    const antIni = new Date(antFim.getTime() - (dias - 1) * 86400000)
    const iso = (d: Date) => d.toISOString().slice(0, 10)
    return { ini: iso(antIni), fim: iso(antFim), dias }
  }, [dataInicial, dataFinal])

  const periodoLabel = useMemo(() => {
    const fmt = (iso: string) => {
      const d = new Date(`${iso}T00:00:00.000Z`)
      return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('pt-BR')
    }
    if (dataInicial && dataFinal) return `${fmt(dataInicial)} a ${fmt(dataFinal)}`
    if (dataInicial) return `a partir de ${fmt(dataInicial)}`
    if (dataFinal) return `até ${fmt(dataFinal)}`
    return 'Todo o histórico'
  }, [dataInicial, dataFinal])

  const filtrosAtivos = [
    preset !== PRESET_PADRAO,
    cliente,
    marca,
    rca !== 'todos',
    vendedor !== 'todos',
    status !== STATUS_TODOS,
    empresa !== 'todas',
  ].some(Boolean)

  // Troca de preset: preenche as datas do período e refaz a consulta (as datas
  // entram na expressão via fetchOrders). "Personalizado" apenas libera os
  // inputs — o usuário escolhe as datas; enquanto não escolher, o período
  // anterior continua valendo (o que evita consulta vazia por acidente).
  const handlePresetChange = (p: string) => {
    const valor = p as PresetPeriodo
    setPreset(valor)
    if (valor !== 'personalizado') {
      const p2 = calcularPeriodoPreset(valor)
      setDataInicial(p2.dataInicial)
      setDataFinal(p2.dataFinal)
    }
  }

  // Consulta em paralelo: período filtrado (ou todo o histórico) e o período
  // anterior equivalente para o comparativo dos cards. Filtros server-side
  // (cliente/RCA/status/empresa — aspas escapadas) + isolamento por empresa
  // (campo company de sales_orders, conforme TENANT_COLLECTIONS).
  const fetchOrders = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const filters: string[] = []
      if (cliente) filters.push(`client_name~"${esc(cliente)}"`)
      if (rca !== 'todos') filters.push(`rca_name="${esc(rca)}"`)
      // Vendedor é distinto de RCA: campo salesperson_name de sales_orders,
      // casamento exato igual ao padrão rca_name (mesmas aspas escapadas).
      if (vendedor !== 'todos') filters.push(`salesperson_name="${esc(vendedor)}"`)
      if (status !== STATUS_TODOS && isStatusValido(status)) filters.push(`status="${esc(status)}"`)
      if (empresa !== 'todas') filters.push(`company="${esc(empresa)}"`)
      const base = filters.join(' && ')

      const loadPeriodo = async (de: string | null, ate: string | null) => {
        const parts = [...(base ? [base] : [])]
        if (de) parts.push(`created>="${de} 00:00:00.000Z"`)
        if (ate) parts.push(`created<="${ate} 23:59:59.999Z"`)
        const filter = mergeTenantFilter('company', parts.join(' && '))
        return pb
          .collection('sales_orders')
          .getFullList<SalesOrderRow>({ filter, batch: 500, sort: '-created' })
      }

      const [atual, anterior] = await Promise.all([
        loadPeriodo(dataInicial || null, dataFinal || null),
        periodoAnterior
          ? loadPeriodo(periodoAnterior.ini, periodoAnterior.fim)
          : Promise.resolve([]),
      ])
      setOrdersAtual((atual || []) as unknown as SalesOrderRow[])
      setOrdersAnterior((anterior || []) as unknown as SalesOrderRow[])
    } catch {
      setError('Não foi possível carregar os pedidos do período.')
      setOrdersAtual([])
      setOrdersAnterior([])
    } finally {
      setLoading(false)
    }
  }, [cliente, rca, vendedor, status, empresa, dataInicial, dataFinal, periodoAnterior])

  useEffect(() => {
    void fetchOrders()
  }, [fetchOrders])

  // Custo unitário por produto (products.last_cost → cost_average → cost_price),
  // índice por id/code/sku. Carregado UMA vez em lote de 500; falha só deixa o
  // mapa vazio — a margem fica "—" (dado ausente), sem derrubar a tela.
  useEffect(() => {
    let ativo = true
    pb.collection('products')
      .getFullList<Record<string, unknown>>({
        fields: PRODUTOS_FIELDS,
        batch: LOTE_PRODUTOS,
      })
      .then((res) => {
        if (!ativo) return
        setMapaCusto(buildMapaCusto(res || []))
      })
      .catch(() => {
        if (ativo) setMapaCusto(new Map())
      })
    return () => {
      ativo = false
    }
  }, [])

  // Opções de RCA: cadastro de representantes (mesma fonte do Comparativo
  // Mensal, que filtra por rca_name). Falha só esvazia as opções.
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

  // Opções de Vendedor: cadastro de vendedores (coleção vendedores, active =
  // true — MESMA fonte do editor de pedidos, que grava salesperson_name no
  // sales_orders). Falha só esvazia as opções.
  useEffect(() => {
    let ativo = true
    pb.collection('vendedores')
      .getFullList<{ id: string; name: string }>({
        filter: 'active = true',
        sort: 'name',
        batch: 500,
      })
      .then((res) => {
        if (!ativo) return
        setVendedores(
          (res || []).filter((r) => r.name).map((r) => ({ id: r.id, name: String(r.name) })),
        )
      })
      .catch(() => {
        if (ativo) setVendedores([])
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

  // Marca não é campo direto de sales_orders (fica no JSON items): filtro
  // aplicado em memória sobre os pedidos carregados, sem inventar campo no
  // banco. Casa o item.marca (o que existir no item); pedido sem items, com
  // JSON malformado ou item sem marca NÃO derruba a tela (parseOrderItems
  // devolve [] e o pedido simplesmente não casa com o termo digitado).
  const marcaMatch = useCallback(
    (o: SalesOrderRow) => {
      const termo = marca.trim().toLowerCase()
      if (!termo) return true
      const items = parseOrderItems((o as unknown as { items?: unknown }).items)
      return items.some((it) => {
        const rec = it as unknown as Record<string, unknown>
        const v = rec?.marca
        return v !== undefined && v !== null && String(v).toLowerCase().includes(termo)
      })
    },
    [marca],
  )

  const rowsAtualFiltradas = useMemo(
    () => ordersAtual.filter((o) => marcaMatch(o)),
    [ordersAtual, marcaMatch],
  )
  const rowsAnteriorFiltradas = useMemo(
    () => ordersAnterior.filter((o) => marcaMatch(o)),
    [ordersAnterior, marcaMatch],
  )

  const faturamento = useMemo(() => agregaValor(rowsAtualFiltradas), [rowsAtualFiltradas])
  const pedidosQtd = useMemo(() => agregaQtd(rowsAtualFiltradas), [rowsAtualFiltradas])
  const ticketMedio = pedidosQtd > 0 ? faturamento / pedidosQtd : 0
  const faturamentoAnterior = useMemo(
    () => agregaValor(rowsAnteriorFiltradas),
    [rowsAnteriorFiltradas],
  )
  const pedidosAnteriorQtd = useMemo(
    () => agregaQtd(rowsAnteriorFiltradas),
    [rowsAnteriorFiltradas],
  )
  const varFaturamento = variacaoPct(faturamento, faturamentoAnterior)
  const varPedidos = variacaoPct(pedidosQtd, pedidosAnteriorQtd)

  // Margem de lucro: lucro (R$) e % = lucro / faturamento base, SOMENTE sobre
  // os pedidos com custo conhecido (custo ausente = indeterminado, nunca 0).
  // Reage aos mesmos filtros (rows já filtradas por marca incluída).
  const margemAtual = useMemo(
    () => agregaMargem(rowsAtualFiltradas, mapaCusto),
    [rowsAtualFiltradas, mapaCusto],
  )
  const margemAnterior = useMemo(
    () => agregaMargem(rowsAnteriorFiltradas, mapaCusto),
    [rowsAnteriorFiltradas, mapaCusto],
  )
  // Variação da margem em PONTOS PERCENTUAIS (p.p.) — % sobre % não faz
  // sentido gerencial; anterior indeterminado = "—".
  const varMargemPp =
    margemAtual.pct !== null && margemAnterior.pct !== null
      ? margemAtual.pct - margemAnterior.pct
      : null

  // Margem por mês (para o gráfico de evolução e o CSV).
  const margemMensal = useMemo(() => {
    const grupos: SalesOrderRow[][] = Array.from({ length: 12 }, () => [])
    for (const o of rowsAtualFiltradas) {
      const d = new Date(o.created)
      if (Number.isNaN(d.getTime())) continue
      grupos[d.getMonth()].push(o)
    }
    return grupos.map((g) => agregaMargem(g, mapaCusto).pct)
  }, [rowsAtualFiltradas, mapaCusto])

  const valorMensal = useMemo(() => agregaMes(rowsAtualFiltradas), [rowsAtualFiltradas])
  const maxMensal = Math.max(1, ...valorMensal)

  const topClientes = useMemo(
    () => topPorNomeComMargem(rowsAtualFiltradas, (o) => (o.client_name || '').trim(), mapaCusto),
    [rowsAtualFiltradas, mapaCusto],
  )
  const maxCliente = Math.max(1, ...topClientes.map((c) => c.valor))

  // Top marcas: casado em memória sobre os itens (igual Comparativo Mensal).
  const topMarcas = useMemo(() => {
    const map = new Map<
      string,
      { nome: string; valor: number; qtd: number; pedidos: SalesOrderRow[] }
    >()
    for (const o of rowsAtualFiltradas) {
      const items = parseOrderItems((o as unknown as { items?: unknown }).items)
      const vistas = new Set<string>()
      for (const it of items) {
        const marcaItem = String((it as unknown as Record<string, unknown>)?.marca ?? '').trim()
        if (!marcaItem || vistas.has(marcaItem.toLowerCase())) continue
        vistas.add(marcaItem.toLowerCase())
        const atual = map.get(marcaItem) || {
          nome: marcaItem,
          valor: 0,
          qtd: 0,
          pedidos: [] as SalesOrderRow[],
        }
        atual.valor += Number(o.total_value) || 0
        atual.qtd += 1
        if (!atual.pedidos.some((p) => p.id === o.id)) atual.pedidos.push(o)
        map.set(marcaItem, atual)
      }
    }
    return [...map.values()]
      .sort((a, b) => b.valor - a.valor)
      .slice(0, 10)
      .map((m) => ({
        nome: m.nome,
        valor: m.valor,
        qtd: m.qtd,
        margem: agregaMargem(m.pedidos, mapaCusto),
      }))
  }, [rowsAtualFiltradas, mapaCusto])
  const maxMarca = Math.max(1, ...topMarcas.map((c) => c.valor))

  const porStatus = useMemo(
    () => topPorNome(rowsAtualFiltradas, (o) => (o.status || '(Sem status)').trim(), 20),
    [rowsAtualFiltradas],
  )
  const maxStatus = Math.max(1, ...porStatus.map((s) => s.qtd))

  const semPedidos = !loading && !error && pedidosQtd === 0

  // Resumo de margem do detalhe aberto (recorte em memória): % agregada com a
  // mesma regra (agregaMargem — só pedidos com custo conhecido) e contagem
  // "X de Y pedidos com custo conhecido" exibida no topo do dialog.
  const margemDetalhe = useMemo(
    () => (detalhe ? agregaMargem(detalhe.pedidos, mapaCusto) : null),
    [detalhe, mapaCusto],
  )

  const clearFilters = () => {
    setPreset(PRESET_PADRAO)
    const padrao = calcularPeriodoPreset(PRESET_PADRAO)
    setDataInicial(padrao.dataInicial)
    setDataFinal(padrao.dataFinal)
    setCliente('')
    setRca('todos')
    setVendedor('todos')
    setStatus(STATUS_TODOS)
    setMarca('')
    setEmpresa('todas')
  }

  const handleExportCsv = () => {
    const f: string[] = []
    f.push(`Período;${periodoLabel}`)
    if (cliente) f.push(`Cliente;${cliente}`)
    if (rca !== 'todos') f.push(`RCA;${rca}`)
    if (vendedor !== 'todos') f.push(`Vendedor;${vendedor}`)
    if (status !== STATUS_TODOS) f.push(`Status;${status}`)
    if (marca) f.push(`Marca;${marca}`)
    if (empresa !== 'todas') f.push('Empresa;selecionada')
    exportVendasDashboardCsv(
      {
        faturamento,
        pedidos: pedidosQtd,
        ticketMedio,
        faturamentoAnterior,
        pedidosAnterior: pedidosAnteriorQtd,
        variacaoPct: varFaturamento,
        margemPct: margemAtual.pct,
        margemLucro: margemAtual.lucro,
        margemBase: margemAtual.receitaBase,
        pedidosComMargem: margemAtual.pedidosComMargem,
        margemAnteriorPct: margemAnterior.pct,
        variacaoMargemPct: varMargemPp,
        margemMensal,
      },
      f,
    )
  }

  return (
    <div className="space-y-6 p-6" data-testid="dashboard-vendas-screen">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Dashboard de Vendas</h1>
          <p className="text-sm text-muted-foreground">
            Faturamento, pedidos, ticket médio e comparativo com o período anterior — {periodoLabel}
            .
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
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
            <span className="text-xs font-medium">Período</span>
            <Select value={preset} onValueChange={handlePresetChange}>
              <SelectTrigger aria-label="Período">
                <SelectValue placeholder="Últimos 12 meses" />
              </SelectTrigger>
              <SelectContent>
                {PRESET_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <span className="text-xs font-medium">Data inicial</span>
            <Input
              type="date"
              value={dataInicial}
              onChange={(e) => {
                setDataInicial(e.target.value)
                setPreset('personalizado')
              }}
              aria-label="Data inicial"
            />
          </div>
          <div className="space-y-1">
            <span className="text-xs font-medium">Data final</span>
            <Input
              type="date"
              value={dataFinal}
              onChange={(e) => {
                setDataFinal(e.target.value)
                setPreset('personalizado')
              }}
              aria-label="Data final"
            />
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
            <span className="text-xs font-medium">Vendedor</span>
            <Select value={vendedor} onValueChange={setVendedor}>
              <SelectTrigger aria-label="Vendedor">
                <SelectValue placeholder="Todos" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos</SelectItem>
                {vendedores.map((opt) => (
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
          <div className="flex items-end md:col-span-5">
            <Button
              variant="ghost"
              size="sm"
              onClick={clearFilters}
              disabled={!filtrosAtivos && !dataInicial && !dataFinal}
            >
              <X className="mr-2 h-4 w-4" /> Limpar filtros
            </Button>
          </div>
        </CardContent>
      </Card>

      {error && (
        <div className="flex items-center gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4" /> {error}
        </div>
      )}

      {/* Cards de resumo — reagem aos filtros aplicados; a variação compara
          com o período anterior equivalente (mesma duração, terminando na
          véspera do início). Alta em verde, queda em vermelho. */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Faturamento do período</p>
            <p className="text-2xl font-semibold text-emerald-600">{brl(faturamento)}</p>
            {periodoAnterior && (
              <p
                className={`mt-1 flex items-center gap-1 text-xs font-medium ${corVariacao(varFaturamento)}`}
              >
                {varFaturamento !== null && varFaturamento >= 0 ? (
                  <TrendingUp className="h-3.5 w-3.5" />
                ) : varFaturamento !== null ? (
                  <TrendingDown className="h-3.5 w-3.5" />
                ) : null}
                {fmtVariacao(varFaturamento)} vs. período anterior
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Pedidos do período</p>
            <p className="text-2xl font-semibold">{pedidosQtd}</p>
            {periodoAnterior && (
              <p
                className={`mt-1 flex items-center gap-1 text-xs font-medium ${corVariacao(varPedidos)}`}
              >
                {varPedidos !== null && varPedidos >= 0 ? (
                  <TrendingUp className="h-3.5 w-3.5" />
                ) : varPedidos !== null ? (
                  <TrendingDown className="h-3.5 w-3.5" />
                ) : null}
                {fmtVariacao(varPedidos)} vs. período anterior
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Ticket médio</p>
            <p className="text-2xl font-semibold">{pedidosQtd > 0 ? brl(ticketMedio) : EMPTY}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Período anterior equivalente</p>
            <p className="text-2xl font-semibold text-muted-foreground">
              {periodoAnterior ? brl(faturamentoAnterior) : EMPTY}
            </p>
            {periodoAnterior && (
              <p className="mt-1 text-xs text-muted-foreground">
                {pedidosAnteriorQtd} pedido(s) — define a base da variação.
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Margem de lucro</p>
            <p className="text-2xl font-semibold">{fmtMargem(margemAtual)}</p>
            {margemAtual.pct !== null && (
              <p className="mt-1 text-xs text-muted-foreground">
                {brl(margemAtual.lucro)} de lucro sobre {brl(margemAtual.receitaBase)} com custo
                conhecido ({margemAtual.pedidosComMargem} de {pedidosQtd} pedido(s)).
              </p>
            )}
            {margemAtual.pct === null && !loading && (
              <p className="mt-1 text-xs text-muted-foreground">
                Sem custo cadastrado nos produtos dos pedidos — margem indeterminada.
              </p>
            )}
            {periodoAnterior && (
              <p
                className={`mt-1 flex items-center gap-1 text-xs font-medium ${corVariacaoPp(varMargemPp)}`}
              >
                {varMargemPp !== null && varMargemPp >= 0 ? (
                  <TrendingUp className="h-3.5 w-3.5" />
                ) : varMargemPp !== null ? (
                  <TrendingDown className="h-3.5 w-3.5" />
                ) : null}
                {fmtVariacaoPp(varMargemPp)} vs. período anterior
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Evolução mensal: barras CSS próprias (padrão flex-charts/Dashboard
          de Boletos, sem biblioteca de gráfico). Cada barra é um botão que
          abre o detalhe do mês. */}
      <Card>
        <CardContent className="p-4">
          <h2 className="mb-3 text-sm font-medium">Evolução mensal do faturamento e margem</h2>
          {loading ? (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-8 w-full" />
              ))}
            </div>
          ) : semPedidos ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              Nenhum pedido encontrado
              {status !== STATUS_TODOS ? ` no status "${status}"` : ''} com os filtros aplicados.
            </div>
          ) : (
            <div className="flex items-end gap-1 overflow-x-auto pb-2">
              {MESES.map((mes, i) => (
                <div key={mes} className="flex min-w-[48px] flex-1 flex-col items-center gap-1">
                  <div className="flex h-[130px] items-end">
                    <button
                      type="button"
                      className="w-6 rounded-t-sm bg-emerald-500 transition-colors hover:bg-emerald-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700 disabled:opacity-40 motion-reduce:transition-none"
                      style={{
                        height: Math.max(
                          Math.round((valorMensal[i] / maxMensal) * 120),
                          valorMensal[i] > 0 ? 4 : 1,
                        ),
                      }}
                      disabled={valorMensal[i] === 0}
                      onClick={() =>
                        setDetalhe({
                          titulo: `${mes} (${periodoLabel})`,
                          pedidos: rowsAtualFiltradas.filter((o) => {
                            const d = new Date(o.created)
                            return !Number.isNaN(d.getTime()) && d.getMonth() === i
                          }),
                        })
                      }
                      aria-label={`Detalhe do faturamento de ${mes}`}
                    />
                  </div>
                  <span className="text-[11px] text-muted-foreground">{mes}</span>
                  {/* Margem do mês: só aparece quando o mês tem pedidos com
                      custo conhecido; sem custo = "—" (dado ausente). */}
                  <span
                    className="text-[11px] font-medium text-muted-foreground"
                    title={`Margem de lucro de ${mes}`}
                  >
                    {margemMensal[i] === null
                      ? EMPTY
                      : `${margemMensal[i]!.toFixed(1).replace('.', ',')}%`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Top 10 clientes: barras clicáveis abrem o detalhe do cliente. */}
        <Card>
          <CardContent className="p-4">
            <h2 className="mb-3 text-sm font-medium">Top 10 clientes (faturamento)</h2>
            {loading ? (
              <div className="space-y-2">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-8 w-full" />
                ))}
              </div>
            ) : topClientes.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                Nenhum cliente com pedido no período e filtros aplicados.
              </div>
            ) : (
              <div className="space-y-2">
                {topClientes.map((c) => (
                  <button
                    key={c.nome}
                    type="button"
                    className="group flex w-full items-center gap-2 rounded-md px-1 py-0.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700 motion-reduce:transition-none"
                    onClick={() =>
                      setDetalhe({
                        titulo: `Cliente: ${c.nome}`,
                        pedidos: rowsAtualFiltradas.filter(
                          (o) => (o.client_name || '').trim() === c.nome,
                        ),
                      })
                    }
                    aria-label={`Detalhe dos pedidos do cliente ${c.nome}`}
                  >
                    <span
                      className="w-44 shrink-0 truncate text-xs text-muted-foreground group-hover:text-foreground"
                      title={c.nome}
                    >
                      {c.nome}
                    </span>
                    <span className="h-4 flex-1 overflow-hidden rounded-sm bg-muted">
                      <span
                        className="block h-full rounded-sm bg-emerald-500 transition-colors group-hover:bg-emerald-600 motion-reduce:transition-none"
                        style={{ width: `${Math.max((c.valor / maxCliente) * 100, 2)}%` }}
                      />
                    </span>
                    <span className="w-28 shrink-0 text-right text-xs font-medium">
                      {brl(c.valor)}
                    </span>
                    <span
                      className="w-14 shrink-0 text-right text-[11px] text-muted-foreground"
                      title={`Margem do cliente ${c.nome}: ${fmtMargem(c.margem)}`}
                    >
                      {fmtMargem(c.margem)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Top 10 marcas: casado em memória sobre os itens (igual Comparativo
            Mensal) — sem inventar campo no banco. */}
        <Card>
          <CardContent className="p-4">
            <h2 className="mb-3 text-sm font-medium">Top 10 marcas (faturamento, pelos itens)</h2>
            {loading ? (
              <div className="space-y-2">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-8 w-full" />
                ))}
              </div>
            ) : topMarcas.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                Nenhuma marca identificada nos itens dos pedidos do período.
              </div>
            ) : (
              <div className="space-y-2">
                {topMarcas.map((m) => (
                  <button
                    key={m.nome}
                    type="button"
                    className="group flex w-full items-center gap-2 rounded-md px-1 py-0.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700 motion-reduce:transition-none"
                    onClick={() =>
                      setDetalhe({
                        titulo: `Marca: ${m.nome}`,
                        pedidos: rowsAtualFiltradas.filter((o) => {
                          const items = parseOrderItems((o as unknown as { items?: unknown }).items)
                          return items.some(
                            (it) =>
                              String((it as unknown as Record<string, unknown>)?.marca ?? '')
                                .trim()
                                .toLowerCase() === m.nome.toLowerCase(),
                          )
                        }),
                      })
                    }
                    aria-label={`Detalhe dos pedidos da marca ${m.nome}`}
                  >
                    <span
                      className="w-44 shrink-0 truncate text-xs text-muted-foreground group-hover:text-foreground"
                      title={m.nome}
                    >
                      {m.nome}
                    </span>
                    <span className="h-4 flex-1 overflow-hidden rounded-sm bg-muted">
                      <span
                        className="block h-full rounded-sm bg-sky-600 transition-colors group-hover:bg-sky-700 motion-reduce:transition-none"
                        style={{ width: `${Math.max((m.valor / maxMarca) * 100, 2)}%` }}
                      />
                    </span>
                    <span className="w-28 shrink-0 text-right text-xs font-medium">
                      {brl(m.valor)}
                    </span>
                    <span
                      className="w-14 shrink-0 text-right text-[11px] text-muted-foreground"
                      title={`Margem da marca ${m.nome}: ${fmtMargem(m.margem)}`}
                    >
                      {fmtMargem(m.margem)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Distribuição por status: quantidade de pedidos do período por
          status (clicável, mesmo padrão dos demais recortes). */}
      <Card>
        <CardContent className="p-4">
          <h2 className="mb-3 text-sm font-medium">Pedidos por status</h2>
          {loading ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-8 w-full" />
              ))}
            </div>
          ) : porStatus.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              Nenhum pedido no período e filtros aplicados.
            </div>
          ) : (
            <div className="space-y-2">
              {porStatus.map((s) => (
                <button
                  key={s.nome}
                  type="button"
                  className="group flex w-full items-center gap-2 rounded-md px-1 py-0.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700 motion-reduce:transition-none"
                  onClick={() =>
                    setDetalhe({
                      titulo: `Status: ${s.nome}`,
                      pedidos: rowsAtualFiltradas.filter(
                        (o) => (o.status || '(Sem status)').trim() === s.nome,
                      ),
                    })
                  }
                  aria-label={`Detalhe dos pedidos com status ${s.nome}`}
                >
                  <span
                    className="w-44 shrink-0 truncate text-xs text-muted-foreground group-hover:text-foreground"
                    title={s.nome}
                  >
                    {s.nome}
                  </span>
                  <span className="h-4 flex-1 overflow-hidden rounded-sm bg-muted">
                    <span
                      className="block h-full rounded-sm bg-slate-500 transition-colors group-hover:bg-slate-600 motion-reduce:transition-none"
                      style={{ width: `${Math.max((s.qtd / maxStatus) * 100, 2)}%` }}
                    />
                  </span>
                  <span className="w-28 shrink-0 text-right text-xs font-medium">
                    {s.qtd} pedido(s)
                  </span>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Detalhe do recorte: Dialog sobre a própria tela (mesmo padrão do
          Comparativo Mensal / flex-charts), dados em memória; a coluna
          "Pedido" abre o DialogVisualizacaoDocumento via hook compartilhado
          use-pedido-dialog — ao fechar, filtros e rolagem ficam intactos. */}
      <Dialog
        open={detalhe !== null}
        onOpenChange={(open) => {
          if (!open) setDetalhe(null)
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{detalhe?.titulo || 'Detalhe'}</DialogTitle>
            <DialogDescription>
              {detalhe?.pedidos.length ?? 0} pedido(s) neste recorte, com os filtros aplicados.
            </DialogDescription>
          </DialogHeader>
          {/* Resumo de margem do recorte: % agregada (agregaMargem, mesma regra
              dos cards/gráficos) e quantos pedidos têm custo conhecido. Sem
              custo em nenhum pedido, a % fica "—" (nunca 0%). */}
          {detalhe && (
            <div className="flex flex-wrap items-center gap-x-8 gap-y-2 rounded-md border bg-muted/40 p-3">
              <div>
                <p className="text-xs text-muted-foreground">Margem agregada do recorte</p>
                <p className="text-lg font-semibold">{fmtMargem(margemDetalhe)}</p>
              </div>
              {margemDetalhe && margemDetalhe.pct !== null && (
                <div>
                  <p className="text-xs text-muted-foreground">Lucro sobre faturamento com custo</p>
                  <p className="text-sm font-medium">
                    {brl(margemDetalhe.lucro)} de {brl(margemDetalhe.receitaBase)}
                  </p>
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                {margemDetalhe?.pedidosComMargem ?? 0} de {detalhe.pedidos.length} pedido(s) com
                custo conhecido.
              </p>
            </div>
          )}
          {(detalhe?.pedidos.length ?? 0) === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              Nenhum pedido encontrado neste recorte para os filtros aplicados.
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
                  <TableHead className="text-right">Margem</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(detalhe?.pedidos ?? []).map((o) => {
                  const codigo = (o.order_number || '').trim()
                  const margemLinha = margemPedido(o, mapaCusto)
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
                      <TableCell className="text-right text-xs">
                        {margemLinha === null
                          ? EMPTY
                          : `${margemLinha.toFixed(1).replace('.', ',')}%`}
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
          rota — ao fechar, filtros e rolagem ficam intactos. */}
      {dialogPedido}
    </div>
  )
}

export default DashboardVendasScreen
