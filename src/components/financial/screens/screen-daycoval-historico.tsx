import { useState, useEffect, useMemo, useCallback } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import { JetroTable } from '@/components/jetro-table/jetro-table'
import type { JetroColumnDef } from '@/components/jetro-table/types'
import {
  Landmark,
  Loader2,
  FileDown,
  History,
  Ban,
  ChevronDown,
  ChevronUp,
  FileText,
} from 'lucide-react'
import {
  getDaycovalConfig,
  getRemessasGeradas,
  type DaycovalConfig,
  type DaycovalRemessaDraft,
  type DaycovalBoleto,
} from '@/services/daycoval'
import { exportarBoletosDiaPdf, sequenciaFromArquivoNome } from '@/lib/cnab/boleto-daycoval-pdf'
import { getBoletosGerados } from '@/services/daycoval'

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

export function ScreenDaycovalHistorico() {
  const { toast } = useToast()
  const [config, setConfig] = useState<DaycovalConfig | null>(null)
  const [remessas, setRemessas] = useState<DaycovalRemessaDraft[]>([])
  const [boletos, setBoletos] = useState<DaycovalBoleto[]>([])
  const [loading, setLoading] = useState(true)
  const [filterArquivo, setFilterArquivo] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [exportandoId, setExportandoId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [cfg, lista, listaBoletos] = await Promise.all([
        getDaycovalConfig(),
        getRemessasGeradas(),
        getBoletosGerados(),
      ])
      setConfig(cfg)
      setRemessas(lista)
      setBoletos(listaBoletos)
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

  /** Baixa novamente o arquivo TXT salvo na remessa (conteúdo persistido em conteudo_arquivo). */
  const handleBaixarTxt = async (remessa: DaycovalRemessaDraft) => {
    const conteudo = remessa.conteudo_arquivo
    if (!conteudo) {
      toast({
        title: 'Conteúdo indisponível',
        description:
          'Esta remessa não tem o conteúdo do arquivo gravado. Gere-a novamente pela tela de Remessa Daycoval.',
        variant: 'destructive',
      })
      return
    }
    setDownloadingId(remessa.id)
    try {
      const blob = new Blob([conteudo], { type: 'text/plain;charset=ISO-8859-1' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = remessa.arquivo_nome || 'remessa-daycoval.TXT'
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      toast({
        title: 'Arquivo baixado',
        description: `${remessa.arquivo_nome} — ${remessa.quantidade} título(s).`,
      })
    } finally {
      setDownloadingId(null)
    }
  }

  /** Exporta o PDF único dos boletos desta remessa (BOLETOS_DAY{DDMM}{S}.PDF). */
  const handleExportarPdf = async (remessa: DaycovalRemessaDraft) => {
    if (!config) return
    const boletosRemessa = boletos.filter(
      (b) => b.remessa_id === remessa.id || b.arquivo_nome === remessa.arquivo_nome,
    )
    if (boletosRemessa.length === 0) {
      toast({
        title: 'Nenhum boleto para exportar',
        description: 'Não há boletos persistidos para esta remessa.',
        variant: 'destructive',
      })
      return
    }
    setExportandoId(remessa.id)
    try {
      const seq = remessa.sequencia_dia || sequenciaFromArquivoNome(remessa.arquivo_nome)
      const nome = await exportarBoletosDiaPdf(boletosRemessa, config, seq)
      toast({
        title: 'PDF exportado',
        description: `${nome} — ${boletosRemessa.length} boleto(s), um por página.`,
      })
    } catch (err) {
      toast({
        title: 'Erro ao exportar PDF',
        description: err instanceof Error ? err.message : 'Falha inesperada na exportação.',
        variant: 'destructive',
      })
    } finally {
      setExportandoId(null)
    }
  }

  const columns = useMemo<JetroColumnDef<DaycovalRemessaDraft>[]>(
    () => [
      {
        id: 'expander',
        header: '',
        sortable: false,
        draggable: false,
        align: 'center',
        defaultWidth: 40,
        cell: ({ row }) => (
          <button
            type="button"
            onClick={() => setExpandedId((prev) => (prev === row.id ? null : row.id))}
            aria-label={
              expandedId === row.id
                ? `Ocultar títulos da remessa ${row.arquivo_nome}`
                : `Ver títulos da remessa ${row.arquivo_nome}`
            }
            className="p-1 hover:text-[var(--brand-primary,#063D30)]"
          >
            {expandedId === row.id ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
        ),
      },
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
      {
        id: 'acoes',
        header: 'Ações',
        sortable: false,
        draggable: false,
        align: 'center',
        cell: ({ row }) => (
          <div className="flex items-center justify-center gap-1">
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleBaixarTxt(row)}
              disabled={downloadingId === row.id || !row.conteudo_arquivo}
              aria-label={`Baixar novamente o arquivo TXT ${row.arquivo_nome}`}
            >
              {downloadingId === row.id ? (
                <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileDown className="mr-1 h-3.5 w-3.5" />
              )}
              TXT
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleExportarPdf(row)}
              disabled={exportandoId === row.id}
              aria-label={`Exportar o PDF único dos boletos da remessa ${row.arquivo_nome}`}
            >
              {exportandoId === row.id ? (
                <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileText className="mr-1 h-3.5 w-3.5" />
              )}
              PDF
            </Button>
          </div>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [expandedId, downloadingId, exportandoId, boletos, config],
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
      <div className="space-y-4 p-6" data-screen="daycoval-historico">
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          <History className="h-5 w-5" />
          Histórico de Remessas Daycoval ({'707'})
        </h1>
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <Ban className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              A empresa ativa <strong>não possui configuração Daycoval</strong>. O histórico de
              remessas está disponível apenas para a GR INDÚSTRIA DE ALIMENTOS S/A (código de
              cedente 9104321), conforme o ambiente multitenant do ERP.
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-4 p-6" data-screen="daycoval-historico">
      {/* Cabeçalho */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold">
            <History className="h-5 w-5" />
            Histórico de Remessas Daycoval ({config.banco_codigo})
          </h1>
          <p className="text-sm text-muted-foreground">
            Remessas de boletos já geradas para a empresa ativa. Baixe novamente o arquivo TXT,
            exporte o PDF único dos boletos ou veja os títulos incluídos.
          </p>
        </div>
        <Badge variant="outline" className="shrink-0">
          Cedente {config.codigo_cedente} · Convênio {config.convenio}
        </Badge>
      </div>

      {/* Filtro */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor="dv-hist-filter">Filtrar por arquivo / sequência</Label>
          <Input
            id="dv-hist-filter"
            value={filterArquivo}
            onChange={(e) => setFilterArquivo(e.target.value)}
            placeholder="Ex.: DAY18111.TXT"
            className="w-72"
          />
        </div>
      </div>

      {/* Tabela de remessas */}
      <JetroTable
        screenId="financeiro.daycoval.historico"
        columns={columns}
        data={filtered}
        loading={loading}
        emptyMessage="Nenhuma remessa gerada ainda para esta empresa. Gere a primeira na tela Remessa Daycoval."
      />

      {/* Linha de títulos (expansão) */}
      {expandedId &&
        (() => {
          const remessa = remessas.find((r) => r.id === expandedId)
          if (!remessa) return null
          const titulos = remessa.titulos || []
          return (
            <Card>
              <CardContent className="py-4">
                <p className="mb-2 text-sm font-semibold">
                  Títulos da remessa <span className="font-mono">{remessa.arquivo_nome}</span>
                  {remessa.nosso_numero_inicial_usado && remessa.nosso_numero_final_usado && (
                    <span className="ml-2 font-normal text-muted-foreground">
                      · Nosso Número {remessa.nosso_numero_inicial_usado}–
                      {remessa.nosso_numero_final_usado}
                    </span>
                  )}
                </p>
                {titulos.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Detalhe dos títulos não disponível nesta remessa.
                  </p>
                ) : (
                  <ul className="space-y-1">
                    {titulos.map((t) => (
                      <li key={t.id} className="text-xs">
                        <span className="font-mono font-semibold">{t.numero_titulo}</span> ·{' '}
                        {t.cliente || '—'} · Venc.{' '}
                        {(t.data_vencimento || '').slice(0, 10).split('-').reverse().join('/')} ·{' '}
                        {brl(t.valor_atualizado || t.valor_original)}
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          )
        })()}

      {/* Rodapé com contagem */}
      <div className="rounded-lg border bg-muted/40 p-4 text-xs text-muted-foreground">
        <p>
          {remessas.length} remessa(s) gerada(s) no histórico. O TXT é baixado do conteúdo gravado
          no banco (<code className="font-mono">conteudo_arquivo</code>) e o PDF é regerado a partir
          dos boletos persistidos (<code className="font-mono">financial_daycoval_boletos</code>),
          no nome{' '}
          <code className="font-mono">
            BOLETOS_DAY{'{DDMM}'}
            {'{S}'}.PDF
          </code>
          .
        </p>
      </div>
    </div>
  )
}

export default ScreenDaycovalHistorico
