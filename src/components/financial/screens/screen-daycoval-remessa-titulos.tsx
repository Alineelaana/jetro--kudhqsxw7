import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
  CheckSquare,
  Square,
  ArrowRight,
  Loader2,
  FileText,
  Ban,
  FileDown,
} from 'lucide-react'
import {
  getDaycovalConfig,
  getTitulosParaRemessa,
  getDaycovalRemessaRascunho,
  saveDaycovalRemessa,
  type DaycovalConfig,
  type DaycovalRemessaDraft,
  type DaycovalBoleto,
  type TituloRemessa,
  DAYCOVAL_BANCO_CODIGO,
  DAYCOVAL_BANCO_NOME,
} from '@/services/daycoval'
import { DaycovalGerarDialog } from '@/components/financial/daycoval/daycoval-gerar-dialog'
import { DaycovalBoletosImpressao } from '@/components/financial/daycoval/daycoval-boletos-impressao'
import { exportarBoletosDiaPdf, sequenciaFromArquivoNome } from '@/lib/cnab/boleto-daycoval-pdf'

function brl(value: string | number): string {
  const n = typeof value === 'string' ? parseFloat(value) : value
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
    Number.isFinite(n) ? n : 0,
  )
}

function formatDate(iso: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('pt-BR')
}

export function ScreenDaycovalRemessaTitulos() {
  const { toast } = useToast()
  const [config, setConfig] = useState<DaycovalConfig | null>(null)
  const [titulos, setTitulos] = useState<TituloRemessa[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [draftId, setDraftId] = useState<string | null>(null)
  const [filterCliente, setFilterCliente] = useState('')
  const [gerarOpen, setGerarOpen] = useState(false)
  const [boletosParaImprimir, setBoletosParaImprimir] = useState<DaycovalBoleto[] | null>(null)
  const [boletosGerados, setBoletosGerados] = useState<DaycovalBoleto[]>([])
  const [exportando, setExportando] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [cfg, draft] = await Promise.all([getDaycovalConfig(), getDaycovalRemessaRascunho()])
      setConfig(cfg)
      if (draft) {
        setDraftId(draft.id)
        setSelectedIds(new Set((draft.titulos || []).map((t) => t.id)))
        toast({
          title: 'Seleção anterior restaurada',
          description: `Havia ${draft.quantidade} título(s) selecionado(s) no rascunho de ${formatDate(
            draft.updated || draft.created || '',
          )}.`,
        })
      }
      const lista = await getTitulosParaRemessa()
      setTitulos(lista)
    } catch {
      toast({
        title: 'Erro ao carregar',
        description: 'Não foi possível carregar a configuração e os títulos em aberto.',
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
    if (!filterCliente.trim()) return titulos
    const q = filterCliente.trim().toLowerCase()
    return titulos.filter(
      (t) =>
        t.cliente.toLowerCase().includes(q) ||
        t.numero_titulo.toLowerCase().includes(q) ||
        t.documento.toLowerCase().includes(q),
    )
  }, [titulos, filterCliente])

  const selecionados = useMemo(
    () => titulos.filter((t) => selectedIds.has(t.id)),
    [titulos, selectedIds],
  )

  const totalSelecionado = useMemo(
    () => selecionados.reduce((acc, t) => acc + (parseFloat(t.valor_atualizado) || 0), 0),
    [selecionados],
  )

  /** Exporta TODOS os boletos da remessa ativa em um único PDF (um por página A4). */
  const handleExportarPdf = async () => {
    if (!config || boletosGerados.length === 0) return
    setExportando(true)
    try {
      const nome = await exportarBoletosDiaPdf(
        boletosGerados,
        config,
        sequenciaFromArquivoNome(boletosGerados[0]?.arquivo_nome || ''),
      )
      toast({
        title: 'PDF exportado',
        description: `${nome} — ${boletosGerados.length} boleto(s), um por página.`,
      })
    } catch (err) {
      toast({
        title: 'Erro ao exportar PDF',
        description: err instanceof Error ? err.message : 'Falha inesperada na exportação.',
        variant: 'destructive',
      })
    } finally {
      setExportando(false)
    }
  }

  const toggleTitulo = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleAll = () => {
    if (filtered.length > 0 && filtered.every((t) => selectedIds.has(t.id))) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(filtered.map((t) => t.id)))
    }
  }

  /** Salva a seleção como rascunho persistido (geração CNAB400 = Etapa 2). */
  const handleContinuar = async () => {
    if (selecionados.length === 0) {
      toast({
        title: 'Nenhum título selecionado',
        description: 'Marque ao menos um título para continuar.',
        variant: 'destructive',
      })
      return
    }
    setSaving(true)
    try {
      const saved = await saveDaycovalRemessa(
        {
          empresa_nome: config?.empresa_nome || '',
          banco_codigo: DAYCOVAL_BANCO_CODIGO,
          status: 'rascunho',
          titulos: selecionados,
          quantidade: selecionados.length,
          valor_total: totalSelecionado,
          arquivo_nome: '',
          gerada_por: '',
          observacoes:
            'Etapa 1: seleção persistida; geração CNAB400 e boletos na Etapa 2 (Daycoval 707).',
        },
        draftId || undefined,
      )
      setDraftId(saved.id)
      setGerarOpen(true)
      toast({
        title: 'Seleção salva',
        description: `${selecionados.length} título(s) — ${brl(totalSelecionado)} — prontos para gerar o arquivo CNAB400 e os boletos Daycoval.`,
      })
    } catch (err) {
      toast({
        title: 'Erro ao salvar seleção',
        description: err instanceof Error ? err.message : 'Falha inesperada.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const columns: JetroColumnDef<TituloRemessa>[] = [
    {
      id: 'selection',
      header: 'Sel.',
      sortable: false,
      draggable: false,
      align: 'center',
      defaultWidth: 50,
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => toggleTitulo(row.id)}
          aria-label={
            selectedIds.has(row.id)
              ? `Desmarcar ${row.numero_titulo}`
              : `Selecionar ${row.numero_titulo}`
          }
          className="p-1 hover:text-[var(--brand-primary,#063D30)]"
        >
          {selectedIds.has(row.id) ? (
            <CheckSquare className="h-4 w-4 text-emerald-700" />
          ) : (
            <Square className="h-4 w-4 text-slate-400" />
          )}
        </button>
      ),
    },
    {
      id: 'numero_titulo',
      header: 'Título',
      accessorKey: 'numero_titulo',
      dataType: 'text',
      cell: ({ row }) => (
        <span className="font-mono text-xs font-semibold">{row.numero_titulo}</span>
      ),
    },
    {
      id: 'documento',
      header: 'Documento',
      accessorKey: 'documento',
      dataType: 'text',
      cell: ({ row }) => <span className="text-xs">{row.documento || '—'}</span>,
    },
    {
      id: 'cliente',
      header: 'Cliente / Sacado',
      accessorKey: 'cliente',
      dataType: 'text',
      cell: ({ row }) => <span className="text-xs">{row.cliente || '—'}</span>,
    },
    {
      id: 'data_vencimento',
      header: 'Vencimento',
      accessorKey: 'data_vencimento',
      dataType: 'date',
      cell: ({ row }) => <span className="text-xs">{formatDate(row.data_vencimento)}</span>,
    },
    {
      id: 'valor_atualizado',
      header: 'Valor',
      accessorKey: 'valor_atualizado',
      dataType: 'currency',
      align: 'right',
      cell: ({ row }) => (
        <span className="text-xs font-semibold">
          {brl(row.valor_atualizado || row.valor_original)}
        </span>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      accessorKey: 'status',
      dataType: 'badge',
      cell: ({ row }) => <Badge variant="secondary">{row.status}</Badge>,
    },
  ]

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
      <div className="space-y-4 p-6">
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          <Landmark className="h-5 w-5" />
          Remessa de Boletos — Banco Daycoval ({DAYCOVAL_BANCO_CODIGO})
        </h1>
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <Ban className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              A empresa ativa <strong>não possui configuração Daycoval</strong>. Esta remessa está
              configurada apenas para a GR INDÚSTRIA DE ALIMENTOS S/A (código de cedente 9104321),
              conforme o ambiente multitenant do ERP.
            </p>
            <Badge variant="outline">{DAYCOVAL_BANCO_NOME}</Badge>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-4 p-6" data-screen="daycoval-remessa-titulos">
      {/* Cabeçalho */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold">
            <Landmark className="h-5 w-5" />
            Remessa Daycoval ({DAYCOVAL_BANCO_CODIGO}) — Seleção de Títulos
          </h1>
          <p className="text-sm text-muted-foreground">
            Marque os títulos em aberto para incluir na remessa de boletos do Banco Daycoval.
            Cedente {config.codigo_cedente} · Convênio {config.convenio} · Carteira{' '}
            {config.carteira}
          </p>
        </div>
        <Badge variant="outline" className="shrink-0">
          Etapa 1 — seleção (geração CNAB400 na Etapa 2)
        </Badge>
      </div>

      {/* Barra de filtros */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor="dv-filter-cliente">Filtrar por cliente / título / documento</Label>
          <Input
            id="dv-filter-cliente"
            value={filterCliente}
            onChange={(e) => setFilterCliente(e.target.value)}
            placeholder="Ex.: ALEF, PV-000007..."
            className="w-72"
          />
        </div>
        <Button variant="outline" onClick={toggleAll} disabled={filtered.length === 0}>
          {filtered.length > 0 && filtered.every((t) => selectedIds.has(t.id))
            ? 'Desmarcar todos'
            : 'Selecionar todos (filtrados)'}
        </Button>
      </div>

      {/* Tabela de títulos */}
      <JetroTable
        screenId="financeiro.daycoval.remessa-titulos"
        columns={columns}
        data={filtered}
        loading={loading}
        emptyMessage="Nenhum título em aberto encontrado para esta empresa."
      />

      {/* Rodapé de seleção */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
          <div className="flex items-center gap-4">
            <FileText className="h-5 w-5 text-muted-foreground" />
            <div className="text-sm">
              <span className="font-semibold">{selecionados.length}</span> título(s) selecionado(s)
              de {filtered.length} listado(s)
            </div>
            <div className="text-sm">
              Total: <span className="font-bold text-emerald-700">{brl(totalSelecionado)}</span>
            </div>
            {draftId && (
              <Badge variant="secondary">rascunho salvo no banco (restaura ao recarregar)</Badge>
            )}
          </div>
          <Button onClick={handleContinuar} disabled={saving || selecionados.length === 0}>
            {saving ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <ArrowRight className="mr-2 h-4 w-4" />
            )}
            Continuar para geração
          </Button>
          <Button
            variant="outline"
            onClick={() => setGerarOpen(true)}
            disabled={selecionados.length === 0}
          >
            <FileText className="mr-2 h-4 w-4" />
            Gerar remessa CNAB400
          </Button>
          {boletosGerados.length > 0 && (
            <Button
              variant="outline"
              onClick={handleExportarPdf}
              disabled={exportando}
              aria-label="Exportar todos os boletos da remessa em um único PDF"
            >
              {exportando ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <FileDown className="mr-2 h-4 w-4" />
              )}
              Exportar boletos em PDF único ({boletosGerados.length})
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Nota Etapa 2 */}
      <div className="rounded-lg border bg-muted/40 p-4 text-xs text-muted-foreground">
        <p>
          <strong>Fluxo:</strong> a seleção acima é <strong>persistida</strong> no banco (coleção{' '}
          <code className="font-mono">financial_daycoval_remessas</code>, status{' '}
          <code className="font-mono">rascunho</code>). Ao clicar em{' '}
          <strong>Continuar para geração</strong>, o sistema monta o arquivo{' '}
          <strong>CNAB400</strong> do Banco Daycoval (header tipo 0, detalhes tipo 1, registros tipo
          4 de NF-e e trailer tipo 9), baixa o <code className="font-mono">DAYDDMMS.TXT</code>,
          persiste a faixa de Nosso Número usada e gera os boletos para impressão (linha digitável +
          código de barras).
        </p>
      </div>

      {/* Modal de geração CNAB400 (Etapa 2) */}
      <DaycovalGerarDialog
        open={gerarOpen}
        onOpenChange={setGerarOpen}
        config={config}
        draft={draftId ? ({ id: draftId } as DaycovalRemessaDraft) : null}
        titulos={titulos}
        selectedIds={selectedIds}
        onGerada={(boletos) => {
          // remessa virou 'gerada': guarda os boletos p/ PDF único, limpa o rascunho e recarrega
          setBoletosGerados(boletos)
          setDraftId(null)
          setSelectedIds(new Set())
          load()
        }}
        onImprimirBoletos={(boletos) => setBoletosParaImprimir(boletos)}
      />

      {/* Impressão de boletos (Etapa 3) */}
      {boletosParaImprimir && boletosParaImprimir.length > 0 && (
        <DaycovalBoletosImpressao
          boletos={boletosParaImprimir}
          config={config}
          onClose={() => setBoletosParaImprimir(null)}
        />
      )}
    </div>
  )
}

export default ScreenDaycovalRemessaTitulos
