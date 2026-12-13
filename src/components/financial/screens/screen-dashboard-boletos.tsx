import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import pb from '@/lib/pocketbase/client'
import { mergeTenantFilter } from '@/lib/multitenancy'
import { LayoutDashboard, Landmark, ArrowRight, RefreshCw, Ban } from 'lucide-react'

type ColecaoBoletos = 'financial_santander_boletos' | 'financial_daycoval_boletos'

interface BoletoAgg {
  empresa: string
  empresa_nome: string
  valor: number
  status: string
  data_emissao: string
  data_vencimento: string
  valor_pago: number
}

interface BancoDef {
  key: string
  nome: string
  codigo: string
  colecao: ColecaoBoletos
  /** Rota do histórico de remessas do banco (destino ao clicar no card). */
  rotaHistorico: string
}

/** Bancos com cobrança/boletos no ERP — apenas leitura das coleções existentes. */
const BANCOS: BancoDef[] = [
  {
    key: 'daycoval',
    nome: 'Banco Daycoval',
    codigo: '707',
    colecao: 'financial_daycoval_boletos',
    rotaHistorico: '/admin/financeiro/daycoval-historico',
  },
  {
    key: 'santander',
    nome: 'Banco Santander',
    codigo: '033',
    colecao: 'financial_santander_boletos',
    rotaHistorico: '/admin/financeiro/santander-historico',
  },
  // BTG: quando o convênio existir, adicionar aqui — o painel agrega por banco
  // a partir desta lista, sem mudanças estruturais.
]

interface StatusDef {
  key: string
  label: string
  curto: string
  badge: 'default' | 'secondary' | 'destructive' | 'outline'
  /** Faz parte do valor em aberto (ainda não liquidado/baixado/cancelado). */
  emAberto: boolean
}

const STATUS_FILTRO_TODOS = 'todos'

const STATUS_ORDER: StatusDef[] = [
  {
    key: 'gerado',
    label: 'Gerados / pendentes',
    curto: 'Gerados',
    badge: 'outline',
    emAberto: true,
  },
  { key: 'liquidado', label: 'Liquidados', curto: 'Liquidad.', badge: 'default', emAberto: false },
  { key: 'baixado', label: 'Baixados', curto: 'Baixados', badge: 'secondary', emAberto: false },
  { key: 'rejeitado', label: 'Rejeitados', curto: 'Rejeit.', badge: 'destructive', emAberto: true },
  { key: 'cancelado', label: 'Cancelados', curto: 'Cancel.', badge: 'secondary', emAberto: false },
  { key: 'outros', label: 'Outros status', curto: 'Outros', badge: 'outline', emAberto: true },
]

/** Opções do filtro de Status — mesmos grupos da agregação por status. */
const OPCOES_STATUS_FILTRO = STATUS_ORDER.map((s) => ({ value: s.key, label: s.label }))

function brl(value: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
    Number.isFinite(value) ? value : 0,
  )
}

function normalizaData(valor: unknown): string {
  return String(valor || '').slice(0, 10)
}

/** Agrupa um status bruto (variação entre bancos) nos grupos do STATUS_ORDER. */
function grupoDeStatus(status: string): string {
  const s = String(status || '')
    .trim()
    .toLowerCase()
  if (STATUS_ORDER.some((x) => x.key === s)) return s
  if (['emitido', 'pendente', 'gerada', 'rascunho', 'em_aberto', 'aberto'].includes(s)) {
    return 'gerado'
  }
  if (['pago', 'recebido', 'liquidacao', 'liquidação'].includes(s)) return 'liquidado'
  if (['desistencia', 'desistência', 'devolvido'].includes(s)) return 'baixado'
  if (['rejeicao', 'rejeição'].includes(s)) return 'rejeitado'
  return 'outros'
}

interface Totais {
  porStatus: Record<string, { quantidade: number; valor: number }>
  valorEmAberto: number
  valorLiquidado: number
  quantidadeTotal: number
}

function calcularTotais(boletos: BoletoAgg[]): Totais {
  const porStatus: Totais['porStatus'] = {}
  for (const s of STATUS_ORDER) porStatus[s.key] = { quantidade: 0, valor: 0 }
  let valorEmAberto = 0
  let valorLiquidado = 0
  for (const b of boletos) {
    const grupo = grupoDeStatus(b.status)
    const valor = Number(b.valor) || 0
    porStatus[grupo].quantidade += 1
    porStatus[grupo].valor += valor
    const def = STATUS_ORDER.find((x) => x.key === grupo)
    if (def?.emAberto) valorEmAberto += valor
    if (grupo === 'liquidado') valorLiquidado += Number(b.valor_pago) || valor
  }
  return {
    porStatus,
    valorEmAberto,
    valorLiquidado,
    quantidadeTotal: boletos.length,
  }
}

export function ScreenDashboardBoletos() {
  const [loading, setLoading] = useState(true)
  const [boletosPorBanco, setBoletosPorBanco] = useState<
    { banco: BancoDef; boletos: BoletoAgg[] }[]
  >([])
  const [empresas, setEmpresas] = useState<{ id: string; nome: string }[]>([])
  const [empresaFiltro, setEmpresaFiltro] = useState<string>('todas')
  const [campoPeriodo, setCampoPeriodo] = useState<'data_vencimento' | 'data_emissao'>(
    'data_vencimento',
  )
  const [periodoDe, setPeriodoDe] = useState('')
  const [periodoAte, setPeriodoAte] = useState('')
  // Filtro de status INDEPENDENTE por banco (chave = banco.key; ausente = 'todos').
  const [statusFiltros, setStatusFiltros] = useState<Record<string, string>>({})
  const [erro, setErro] = useState<string | null>(null)

  // Carga: apenas leitura das coleções de boletos existentes, com isolamento
  // multitenant pelo filtro de empresa do usuário (mergeTenantFilter).
  const load = async () => {
    setLoading(true)
    setErro(null)
    try {
      const resultados = await Promise.all(
        BANCOS.map(async (banco) => {
          try {
            const merged = mergeTenantFilter('empresa')
            const list = (await pb
              .collection(banco.colecao)
              .getFullList({ filter: merged || undefined, sort: '-created' })) as unknown as Array<
              Record<string, unknown>
            >
            const boletos: BoletoAgg[] = list.map((b) => ({
              empresa: String(b.empresa || ''),
              empresa_nome: String(b.empresa_nome || b.empresa || ''),
              valor: Number(b.valor) || 0,
              status: String(b.status || ''),
              data_emissao: normalizaData(b.data_emissao),
              data_vencimento: normalizaData(b.data_vencimento),
              valor_pago: Number(b.valor_pago) || 0,
            }))
            return { banco, boletos }
          } catch {
            // Coleção do banco ainda não existe na base → banco sem boletos
            return { banco, boletos: [] as BoletoAgg[] }
          }
        }),
      )

      // Empresas distintas vindas dos próprios boletos (fonte do filtro de empresa)
      const mapaEmpresas = new Map<string, string>()
      for (const r of resultados) {
        for (const b of r.boletos) {
          if (b.empresa && !mapaEmpresas.has(b.empresa)) {
            mapaEmpresas.set(b.empresa, b.empresa_nome || b.empresa)
          }
        }
      }
      setEmpresas(
        [...mapaEmpresas.entries()]
          .map(([id, nome]) => ({ id, nome }))
          .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
      )
      setBoletosPorBanco(resultados)
    } catch {
      setErro('Não foi possível carregar os boletos.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const dentroPeriodo = (b: BoletoAgg) => {
    if (!periodoDe && !periodoAte) return true
    const d = campoPeriodo === 'data_vencimento' ? b.data_vencimento : b.data_emissao
    if (!d) return false
    if (periodoDe && d < periodoDe) return false
    if (periodoAte && d > periodoAte) return false
    return true
  }

  // Empresa + período são GLOBAIS: aplicados a todos os bancos (AND).
  const aplicaEmpresaPeriodo = (b: BoletoAgg) =>
    (empresaFiltro === 'todas' || b.empresa === empresaFiltro) && dentroPeriodo(b)

  // Agregação por banco: empresa e período são globais, mas o filtro de STATUS
  // é INDEPENDENTE por banco — mudar o status de um banco não afeta os demais.
  const totaisPorBanco = useMemo(
    () =>
      boletosPorBanco.map((r) => {
        const statusDoBanco = statusFiltros[r.banco.key] ?? STATUS_FILTRO_TODOS
        return {
          banco: r.banco,
          statusFiltro: statusDoBanco,
          totais: calcularTotais(
            r.boletos.filter(
              (b) =>
                aplicaEmpresaPeriodo(b) &&
                (statusDoBanco === STATUS_FILTRO_TODOS ||
                  grupoDeStatus(b.status) === statusDoBanco),
            ),
          ),
        }
      }),
    [boletosPorBanco, empresaFiltro, campoPeriodo, periodoDe, periodoAte, statusFiltros],
  )

  // Consolidado: visão COMPLETA (todos os status de todos os bancos). Considera
  // empresa e período, mas IGNORA os filtros de status por banco — o filtro é
  // "por banco", cada banco tem o seu.
  const consolidado = useMemo(
    () => calcularTotais(boletosPorBanco.flatMap((r) => r.boletos.filter(aplicaEmpresaPeriodo))),
    [boletosPorBanco, empresaFiltro, campoPeriodo, periodoDe, periodoAte],
  )

  const maxQtdConsolidado = Math.max(
    1,
    ...STATUS_ORDER.map((s) => consolidado.porStatus[s.key].quantidade),
  )

  if (loading) {
    return (
      <div className="space-y-4 p-6" data-screen="dashboard-boletos">
        <Skeleton className="h-8 w-80" />
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    )
  }

  if (erro) {
    return (
      <div className="space-y-4 p-6" data-screen="dashboard-boletos">
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          <LayoutDashboard className="h-5 w-5" />
          Dashboard Boletos
        </h1>
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <Ban className="h-8 w-8 text-destructive" />
            <p className="text-sm text-muted-foreground">{erro}</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-4 p-6" data-screen="dashboard-boletos">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold">
            <LayoutDashboard className="h-5 w-5" />
            Dashboard Boletos
          </h1>
          <p className="text-sm text-muted-foreground">
            Visão consolidada dos boletos de cobrança por banco (leitura das coleções de boletos
            existentes — Daycoval e Santander, preparado para BTG).
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => load()}>
          <RefreshCw className="mr-1 h-4 w-4" />
          Atualizar
        </Button>
      </div>

      {/* Filtros */}
      <Card>
        <CardContent className="grid gap-3 py-4 md:grid-cols-4">
          <div className="grid gap-1.5">
            <Label htmlFor="dash-boletos-empresa">Empresa</Label>
            <Select value={empresaFiltro} onValueChange={setEmpresaFiltro}>
              <SelectTrigger id="dash-boletos-empresa" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas (que tenho acesso)</SelectItem>
                {empresas.map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="dash-boletos-campo">Período por</Label>
            <Select
              value={campoPeriodo}
              onValueChange={(v) => setCampoPeriodo(v as 'data_vencimento' | 'data_emissao')}
            >
              <SelectTrigger id="dash-boletos-campo" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="data_vencimento">Data de vencimento</SelectItem>
                <SelectItem value="data_emissao">Data de emissão</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="dash-boletos-de">De</Label>
            <Input
              id="dash-boletos-de"
              type="date"
              value={periodoDe}
              onChange={(e) => setPeriodoDe(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="dash-boletos-ate">Até</Label>
            <Input
              id="dash-boletos-ate"
              type="date"
              value={periodoAte}
              onChange={(e) => setPeriodoAte(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Cards por banco + consolidado */}
      <div className="grid gap-4 lg:grid-cols-2">
        {totaisPorBanco.map(({ banco, statusFiltro, totais: t }) => {
          const maxQtd = Math.max(1, ...STATUS_ORDER.map((s) => t.porStatus[s.key].quantidade))
          const semBoletos = t.quantidadeTotal === 0
          return (
            <Card key={banco.key} className="h-full transition-shadow hover:shadow-md">
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Landmark className="h-4 w-4 text-muted-foreground" />
                  {banco.nome} ({banco.codigo})
                </CardTitle>
                <Link
                  to={banco.rotaHistorico}
                  className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={`Abrir histórico de remessas do ${banco.nome}`}
                >
                  <Badge variant="outline" className="shrink-0 gap-1">
                    {t.quantidadeTotal} boletos
                    <ArrowRight className="h-3 w-3" />
                  </Badge>
                </Link>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid gap-1.5">
                  <Label htmlFor={`dash-boletos-status-${banco.key}`}>
                    Status — filtro deste banco
                  </Label>
                  <Select
                    value={statusFiltro}
                    onValueChange={(v) => setStatusFiltros((prev) => ({ ...prev, [banco.key]: v }))}
                  >
                    <SelectTrigger id={`dash-boletos-status-${banco.key}`} className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={STATUS_FILTRO_TODOS}>Todos os status</SelectItem>
                      {OPCOES_STATUS_FILTRO.map((s) => (
                        <SelectItem key={s.value} value={s.value}>
                          {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="rounded-md border p-2">
                    <p className="text-xs text-muted-foreground">Valor em aberto</p>
                    <p className="font-semibold">{brl(t.valorEmAberto)}</p>
                  </div>
                  <div className="rounded-md border p-2">
                    <p className="text-xs text-muted-foreground">Valor liquidado</p>
                    <p className="font-semibold">{brl(t.valorLiquidado)}</p>
                  </div>
                </div>
                <div className="space-y-1.5">
                  {STATUS_ORDER.map((s) => {
                    const item = t.porStatus[s.key]
                    if (semBoletos && item.quantidade === 0) return null
                    const cor =
                      s.key === 'liquidado'
                        ? 'bg-emerald-500'
                        : s.key === 'rejeitado'
                          ? 'bg-red-500'
                          : s.key === 'baixado' || s.key === 'cancelado'
                            ? 'bg-amber-500'
                            : 'bg-primary'
                    return (
                      <div key={s.key} className="flex items-center gap-2 text-xs">
                        <Badge variant={s.badge} className="w-20 shrink-0 justify-center">
                          {s.curto}
                        </Badge>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                          <div
                            className={`h-full rounded-full ${cor}`}
                            style={{
                              width: `${Math.round((item.quantidade / maxQtd) * 100)}%`,
                            }}
                          />
                        </div>
                        <span className="w-8 text-right font-medium tabular-nums">
                          {item.quantidade}
                        </span>
                        <span className="w-24 text-right tabular-nums text-muted-foreground">
                          {brl(item.valor)}
                        </span>
                      </div>
                    )
                  })}
                </div>
                {semBoletos && (
                  <p className="text-xs text-muted-foreground">
                    Nenhum boleto neste filtro — ver Remessa e Histórico do banco.
                  </p>
                )}
              </CardContent>
            </Card>
          )
        })}

        {/* Consolidado geral */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <LayoutDashboard className="h-4 w-4 text-muted-foreground" />
              Consolidado — todos os bancos
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-3 gap-2 text-sm">
              <div className="rounded-md border p-2">
                <p className="text-xs text-muted-foreground">Boletos</p>
                <p className="font-semibold tabular-nums">{consolidado.quantidadeTotal}</p>
              </div>
              <div className="rounded-md border p-2">
                <p className="text-xs text-muted-foreground">Valor em aberto</p>
                <p className="font-semibold">{brl(consolidado.valorEmAberto)}</p>
              </div>
              <div className="rounded-md border p-2">
                <p className="text-xs text-muted-foreground">Valor liquidado</p>
                <p className="font-semibold">{brl(consolidado.valorLiquidado)}</p>
              </div>
            </div>
            <div className="space-y-1.5">
              {STATUS_ORDER.map((s) => {
                const item = consolidado.porStatus[s.key]
                return (
                  <div key={s.key} className="flex items-center gap-2 text-xs">
                    <span className="w-36 shrink-0 text-muted-foreground">{s.label}</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{
                          width: `${Math.round((item.quantidade / maxQtdConsolidado) * 100)}%`,
                        }}
                      />
                    </div>
                    <span className="w-8 text-right font-medium tabular-nums">
                      {item.quantidade}
                    </span>
                    <span className="w-24 text-right tabular-nums text-muted-foreground">
                      {brl(item.valor)}
                    </span>
                  </div>
                )
              })}
            </div>
            <p className="text-xs text-muted-foreground">
              "Valor em aberto" soma boletos gerados/pendentes e rejeitados (ainda sem baixa no
              banco). Os filtros de empresa e período restringem todos os números da tela; o filtro
              de status é por banco (cada card tem o seu) e o consolidado ignora esses filtros,
              mostrando sempre a visão completa.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
