import { useState, useEffect, useMemo, useCallback } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import { JetroTable } from '@/components/jetro-table/jetro-table'
import type { JetroColumnDef } from '@/components/jetro-table/types'
import { History, Ban } from 'lucide-react'
import {
  getSantanderConfig,
  getRemessasGeradasSantander,
  type SantanderConfig,
  type SantanderRemessaDraft,
} from '@/services/santander'

function brl(value: string | number): string {
  const n = typeof value === 'string' ? parseFloat(value) : value
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
    Number.isFinite(n) ? n : 0,
  )
}

function formatDateTime(iso: string | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}

const STATUS_LABEL: Record<string, string> = {
  gerada: 'Gerada',
  transmitida: 'Transmitida',
  rascunho: 'Rascunho',
}

export function ScreenSantanderHistorico() {
  const { toast } = useToast()
  const [config, setConfig] = useState<SantanderConfig | null>(null)
  const [remessas, setRemessas] = useState<SantanderRemessaDraft[]>([])
  const [loading, setLoading] = useState(true)
  const [filterArquivo, setFilterArquivo] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [cfg, lista] = await Promise.all([getSantanderConfig(), getRemessasGeradasSantander()])
      setConfig(cfg)
      setRemessas(lista)
    } catch {
      toast({
        title: 'Erro ao carregar',
        description: 'Não foi possível carregar o histórico de remessas geradas.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    load()
  }, [load])

  const filtered = useMemo(() => {
    if (!filterArquivo.trim()) return remessas
    const q = filterArquivo.trim().toLowerCase()
    return remessas.filter(
      (r) =>
        (r.arquivo_nome || '').toLowerCase().includes(q) ||
        String(r.sequencia_dia ?? '').includes(q),
    )
  }, [remessas, filterArquivo])

  const columns = useMemo<JetroColumnDef<SantanderRemessaDraft>[]>(
    () => [
      {
        id: 'gerada_em',
        header: 'Data de geração',
        accessorKey: 'gerada_em',
        dataType: 'date',
        cell: ({ row }) => (
          <span className="text-xs whitespace-nowrap">{formatDateTime(row.gerada_em)}</span>
        ),
      },
      {
        id: 'arquivo_nome',
        header: 'Arquivo',
        accessorKey: 'arquivo_nome',
        dataType: 'text',
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold">{row.arquivo_nome || '—'}</span>
        ),
      },
      {
        id: 'sequencia_dia',
        header: 'Sequência',
        accessorKey: 'sequencia_dia',
        dataType: 'number',
        align: 'center',
        cell: ({ row }) => <span className="text-xs">{row.sequencia_dia ?? '—'}</span>,
      },
      {
        id: 'quantidade',
        header: 'Títulos',
        accessorKey: 'quantidade',
        dataType: 'number',
        align: 'right',
        cell: ({ row }) => <span className="text-xs">{row.quantidade ?? 0}</span>,
      },
      {
        id: 'valor_total',
        header: 'Valor total',
        accessorKey: 'valor_total',
        dataType: 'currency',
        align: 'right',
        cell: ({ row }) => (
          <span className="text-xs font-semibold text-emerald-700">{brl(row.valor_total)}</span>
        ),
      },
      {
        id: 'status',
        header: 'Status',
        accessorKey: 'status',
        dataType: 'badge',
        cell: ({ row }) => (
          <Badge variant="secondary">{STATUS_LABEL[row.status] || row.status}</Badge>
        ),
      },
    ],
    [],
  )

  if (loading) {
    return (
      <div className="space-y-4 p-6">
        <Skeleton className="h-8 w-80" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (!config) {
    return (
      <div className="space-y-4 p-6" data-screen="santander-historico">
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          <History className="h-5 w-5" />
          Histórico de Remessas Santander ({'033'})
        </h1>
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <Ban className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              A empresa ativa <strong>não possui configuração Santander</strong>. O histórico de
              remessas está disponível apenas para a GR INDÚSTRIA DE ALIMENTOS S/A (cedente
              0661363), conforme o ambiente multitenant do ERP.
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-4 p-6" data-screen="santander-historico">
      {/* Cabeçalho */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold">
            <History className="h-5 w-5" />
            Histórico de Remessas Santander ({config.banco_codigo})
          </h1>
          <p className="text-sm text-muted-foreground">
            Remessas de boletos já geradas para a empresa ativa. A geração do arquivo CNAB400
            Santander e o download do TXT entram na Etapa 2 da integração.
          </p>
        </div>
        <Badge variant="outline" className="shrink-0">
          Cedente {config.convenio} · Agência {config.agencia} · Conta {config.conta}
        </Badge>
      </div>

      {/* Filtro */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor="sd-hist-filter">Filtrar por arquivo / sequência</Label>
          <Input
            id="sd-hist-filter"
            value={filterArquivo}
            onChange={(e) => setFilterArquivo(e.target.value)}
            placeholder="Ex.: SAN18111.TXT"
            className="w-72"
          />
        </div>
      </div>

      {/* Tabela de remessas */}
      <JetroTable
        screenId="financeiro.santander.historico"
        columns={columns}
        data={filtered}
        loading={loading}
        emptyMessage="Nenhuma remessa gerada ainda para esta empresa. A geração de remessas Santander será habilitada na Etapa 2 da integração."
      />

      {/* Rodapé com contagem */}
      <div className="rounded-lg border bg-muted/40 p-4 text-xs text-muted-foreground">
        <p>
          {remessas.length} remessa(s) gerada(s) no histórico. Carteira {config.carteira || '—'}{' '}
          (Rápida com Registro)
          {config.carteira_alternativa
            ? ` · alternativa ${config.carteira_alternativa} (Eletrônica)`
            : ''}
          . A transmissão dos arquivos é feita no Internet Banking Santander, com validação via Auto
          Teste no IBPJ.
        </p>
      </div>
    </div>
  )
}

export default ScreenSantanderHistorico
