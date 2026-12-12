import { useState, useEffect, useMemo, useCallback } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { useToast } from '@/hooks/use-toast'
import { JetroTable } from '@/components/jetro-table/jetro-table'
import type { JetroColumnDef } from '@/components/jetro-table/types'
import {
  History,
  Ban,
  Loader2,
  FileDown,
  FileText,
  ShieldBan,
  ChevronDown,
  ChevronUp,
  Undo2,
} from 'lucide-react'
import pb from '@/lib/pocketbase/client'
import {
  getSantanderConfig,
  getRemessasGeradasSantander,
  getBoletosGeradosSantander,
  cancelarRemessaSantander,
  marcarRemessaTransmitidaSantander,
  gerarArquivoBaixaSantander,
  type SantanderConfig,
  type SantanderRemessaDraft,
} from '@/services/santander'
import {
  exportarBoletosSantanderPdf,
  sequenciaFromArquivoNomeSantander,
} from '@/lib/cnab/boleto-santander-pdf'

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
  cancelada: 'Cancelada',
}

/** Nome de exibição do usuário logado (para a auditoria). */
function nomeUsuarioLogado(): string {
  const u = pb.authStore.record as Record<string, unknown> | null
  if (!u) return 'desconhecido'
  return (
    String(u.nome || u.name || '').trim() ||
    String(u.email || '').trim() ||
    String(u.id || 'desconhecido')
  )
}

/** Faz o download de um TXT a partir do conteúdo (mesma rotina do TXT da remessa). */
function baixarTxt(conteudo: string, nome: string) {
  const blob = new Blob([conteudo], { type: 'text/plain;charset=ISO-8859-1' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export function ScreenSantanderHistorico() {
  const { toast } = useToast()
  const [config, setConfig] = useState<SantanderConfig | null>(null)
  const [remessas, setRemessas] = useState<SantanderRemessaDraft[]>([])
  const [loading, setLoading] = useState(true)
  const [filterArquivo, setFilterArquivo] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [exportandoId, setExportandoId] = useState<string | null>(null)
  const [cancelandoId, setCancelandoId] = useState<string | null>(null)
  const [motivo, setMotivo] = useState('')
  const [foiTransmitida, setFoiTransmitida] = useState(false)
  const [baixaId, setBaixaId] = useState<string | null>(null)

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

  /** Baixa novamente o arquivo TXT salvo na remessa — BLOQUEADO em remessas canceladas. */
  const handleBaixarTxt = async (remessa: SantanderRemessaDraft) => {
    if (remessa.status === 'cancelada') {
      toast({
        title: 'Remessa cancelada',
        description:
          'Esta remessa foi cancelada e o arquivo não pode mais ser baixado ou transmitido. Use "Baixa" para gerar o arquivo de baixa (ocorrência 02).',
        variant: 'destructive',
      })
      return
    }
    const conteudo = remessa.conteudo_arquivo
    if (!conteudo) {
      toast({
        title: 'Conteúdo indisponível',
        description:
          'Esta remessa não tem o conteúdo do arquivo gravado. Gere-a novamente pela tela de Remessa Santander.',
        variant: 'destructive',
      })
      return
    }
    setDownloadingId(remessa.id)
    try {
      baixarTxt(conteudo, remessa.arquivo_nome || 'remessa-santander.TXT')
      toast({
        title: 'Arquivo baixado',
        description: `${remessa.arquivo_nome} — ${remessa.quantidade} título(s).`,
      })
    } finally {
      setDownloadingId(null)
    }
  }

  /** Exporta o PDF único dos boletos desta remessa — BLOQUEADO em remessas canceladas. */
  const handleExportarPdf = async (remessa: SantanderRemessaDraft) => {
    if (remessa.status === 'cancelada') {
      toast({
        title: 'Remessa cancelada',
        description:
          'Esta remessa foi cancelada: os boletos dela estão cancelados e não podem ser reimpressos.',
        variant: 'destructive',
      })
      return
    }
    if (!config) return
    setExportandoId(remessa.id)
    try {
      const boletosRemessa = (await getBoletosGeradosSantander()).filter(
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
      const seq = remessa.sequencia_dia || sequenciaFromArquivoNomeSantander(remessa.arquivo_nome)
      const nome = await exportarBoletosSantanderPdf(boletosRemessa, config, seq)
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

  /** Gera e baixa o arquivo CNAB 400 de BAIXA (ocorrência 02) dos boletos cancelados. */
  const handleBaixarArquivoBaixa = async (remessa: SantanderRemessaDraft) => {
    if (!config) return
    setBaixaId(remessa.id)
    try {
      const { content, filename, quantidade, valorTotal } = await gerarArquivoBaixaSantander(
        remessa,
        config,
      )
      baixarTxt(content, filename)
      toast({
        title: 'Arquivo de baixa gerado',
        description: `${filename} — ${quantidade} título(s), ${brl(valorTotal)}. Envie-o ao Santander para baixar os boletos (ocorrência 02).`,
      })
      await load()
    } catch (err) {
      toast({
        title: 'Erro ao gerar arquivo de baixa',
        description: err instanceof Error ? err.message : 'Falha inesperada.',
        variant: 'destructive',
      })
    } finally {
      setBaixaId(null)
    }
  }

  /** Marca a remessa como transmitida (rastro para a regra da baixa). */
  const handleMarcarTransmitida = async (remessa: SantanderRemessaDraft) => {
    try {
      await marcarRemessaTransmitidaSantander(remessa.id, nomeUsuarioLogado())
      toast({
        title: 'Transmissão registrada',
        description: `${remessa.arquivo_nome} marcada como transmitida ao banco.`,
      })
      await load()
    } catch (err) {
      toast({
        title: 'Erro ao registrar transmissão',
        description: err instanceof Error ? err.message : 'Falha inesperada.',
        variant: 'destructive',
      })
    }
  }

  /** Confirma o cancelamento: marca a remessa, cancela os boletos e devolve os títulos. */
  const handleCancelar = async (remessa: SantanderRemessaDraft) => {
    setCancelandoId(remessa.id)
    try {
      if (foiTransmitida && !remessa.transmitida_em) {
        await marcarRemessaTransmitidaSantander(remessa.id, nomeUsuarioLogado())
      }
      await cancelarRemessaSantander(remessa.id, {
        cancelada_por: nomeUsuarioLogado(),
        cancelamento_motivo: motivo.trim(),
      })
      toast({
        title: 'Remessa cancelada',
        description: foiTransmitida
          ? `${remessa.arquivo_nome || 'Remessa'} cancelada. Como o arquivo já foi transmitido, gere o ARQUIVO DE BAIXA (ocorrência 02) para baixar os títulos no banco — o botão "Baixa" fica disponível nesta tela.`
          : `${remessa.arquivo_nome || 'Remessa'} cancelada. O arquivo nunca foi transmitido: os títulos não existem no banco e NÃO há baixa a fazer — eles já voltam a ficar disponíveis para nova remessa.`,
      })
      setMotivo('')
      setFoiTransmitida(false)
      await load()
    } catch (err) {
      toast({
        title: 'Erro ao cancelar remessa',
        description: err instanceof Error ? err.message : 'Falha inesperada.',
        variant: 'destructive',
      })
    } finally {
      setCancelandoId(null)
    }
  }

  const cancelada = (r: SantanderRemessaDraft) => r.status === 'cancelada'
  /** Cancelada + transmitida → exige arquivo de baixa (títulos existem no banco). */
  const exigeBaixa = (r: SantanderRemessaDraft) => cancelada(r) && Boolean(r.transmitida_em)

  const columns = useMemo<JetroColumnDef<SantanderRemessaDraft>[]>(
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
          <span
            className={`font-mono text-xs font-semibold ${cancelada(row) ? 'line-through text-muted-foreground' : ''}`}
          >
            {row.arquivo_nome || '—'}
          </span>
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
        cell: ({ row }) =>
          cancelada(row) ? (
            <Badge variant="destructive">Cancelada</Badge>
          ) : (
            <Badge variant="secondary">
              {row.transmitida_em ? 'Transmitida' : STATUS_LABEL[row.status] || row.status}
            </Badge>
          ),
      },
      {
        id: 'cancelamento',
        header: 'Cancelamento',
        sortable: false,
        draggable: false,
        cell: ({ row }) =>
          cancelada(row) ? (
            <span className="text-xs text-muted-foreground">
              {formatDateTime(row.cancelada_em)} · por {row.cancelada_por || '—'}
              {row.cancelamento_motivo ? ` · Motivo: ${row.cancelamento_motivo}` : ''}
              <br />
              <span className="text-[11px]">
                {row.transmitida_em
                  ? `Arquivo transmitido em ${formatDateTime(row.transmitida_em)} — exige arquivo de baixa`
                  : 'Arquivo nunca transmitido — baixa não se aplica'}
              </span>
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">—</span>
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
              disabled={cancelada(row) || downloadingId === row.id || !row.conteudo_arquivo}
              aria-label={
                cancelada(row)
                  ? `Arquivo ${row.arquivo_nome} bloqueado: remessa cancelada`
                  : `Baixar novamente o arquivo TXT ${row.arquivo_nome}`
              }
              title={cancelada(row) ? 'Remessa cancelada — arquivo bloqueado' : undefined}
            >
              {downloadingId === row.id ? (
                <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
              ) : cancelada(row) ? (
                <ShieldBan className="mr-1 h-3.5 w-3.5" />
              ) : (
                <FileDown className="mr-1 h-3.5 w-3.5" />
              )}
              TXT
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleExportarPdf(row)}
              disabled={cancelada(row) || exportandoId === row.id}
              aria-label={
                cancelada(row)
                  ? `Boletos da remessa ${row.arquivo_nome} cancelados`
                  : `Exportar o PDF único dos boletos da remessa ${row.arquivo_nome}`
              }
              title={cancelada(row) ? 'Remessa cancelada — boletos cancelados' : undefined}
            >
              {exportandoId === row.id ? (
                <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
              ) : cancelada(row) ? (
                <ShieldBan className="mr-1 h-3.5 w-3.5" />
              ) : (
                <FileText className="mr-1 h-3.5 w-3.5" />
              )}
              PDF
            </Button>
            {!cancelada(row) && !row.transmitida_em && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleMarcarTransmitida(row)}
                aria-label={`Registrar que o arquivo ${row.arquivo_nome} já foi transmitido ao banco`}
                title="Registrar transmissão (Internet Banking) — necessário para a baixa no cancelamento"
              >
                <Undo2 className="mr-1 h-3.5 w-3.5" />
                Transmitida
              </Button>
            )}
            {exigeBaixa(row) && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleBaixarArquivoBaixa(row)}
                disabled={baixaId === row.id}
                aria-label={`Gerar e baixar o arquivo CNAB de baixa (ocorrência 02) da remessa ${row.arquivo_nome}`}
                title="Gera o CNAB 400 de baixa (ocorrência 02) dos boletos cancelados transmitidos"
              >
                {baixaId === row.id ? (
                  <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ShieldBan className="mr-1 h-3.5 w-3.5" />
                )}
                Baixa
              </Button>
            )}
            {cancelada(row) && !exigeBaixa(row) && (
              <span
                className="text-[11px] text-muted-foreground"
                title="Remessa cancelada sem transmissão: os títulos não chegaram ao banco — não há baixa a fazer."
              >
                Sem baixa a fazer
              </span>
            )}
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={cancelada(row) || cancelandoId === row.id}
                  aria-label={`Cancelar a remessa ${row.arquivo_nome}`}
                >
                  {cancelandoId === row.id ? (
                    <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Ban className="mr-1 h-3.5 w-3.5" />
                  )}
                  Cancelar
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    Cancelar a remessa {row.arquivo_nome || row.id}?
                  </AlertDialogTitle>
                  <AlertDialogDescription asChild>
                    <div className="space-y-2">
                      <p>
                        A remessa de {row.quantidade ?? 0} título(s) — {brl(row.valor_total)} — será
                        marcada como <strong>Cancelada</strong>, com data e autor registrados. O
                        registro <strong>não é apagado</strong> (rastro de auditoria preservado).
                      </p>
                      <p>
                        Os {row.quantidade ?? 0} título(s) voltam a ficar disponíveis para inclusão
                        em uma nova remessa e os boletos gerados passam a constar como{' '}
                        <strong>cancelados</strong> no histórico.
                      </p>
                      <div className="flex items-start gap-3 rounded-md border p-3">
                        <Switch
                          id={`foi-transmitida-${row.id}`}
                          checked={foiTransmitida || Boolean(row.transmitida_em)}
                          onCheckedChange={(v) => {
                            if (!row.transmitida_em) setFoiTransmitida(v)
                          }}
                          disabled={Boolean(row.transmitida_em)}
                        />
                        <Label
                          htmlFor={`foi-transmitida-${row.id}`}
                          className="cursor-pointer font-normal"
                        >
                          O arquivo desta remessa <strong>já foi transmitido ao banco</strong>?
                          Marque se os títulos já chegaram à carteira do Santander — nesse caso o
                          ERP vai gerar depois o{' '}
                          <strong>arquivo CNAB de baixa (ocorrência 02)</strong> para você enviar ao
                          banco. Deixe desmarcado se a remessa ainda não foi enviada — então não há
                          baixa a fazer, e os títulos simplesmente voltam à seleção.
                        </Label>
                      </div>
                      <Label htmlFor={`motivo-cancel-${row.id}`}>Motivo do cancelamento</Label>
                      <Textarea
                        id={`motivo-cancel-${row.id}`}
                        value={motivo}
                        onChange={(e) => setMotivo(e.target.value)}
                        placeholder="Ex.: arquivo gerado com títulos errados / vencimento alterado..."
                        rows={3}
                      />
                    </div>
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Voltar</AlertDialogCancel>
                  <AlertDialogAction onClick={() => handleCancelar(row)}>
                    Confirmar cancelamento
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      expandedId,
      downloadingId,
      exportandoId,
      cancelandoId,
      motivo,
      foiTransmitida,
      baixaId,
      config,
    ],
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
            Remessas de boletos já geradas para a empresa ativa. Baixe o TXT, exporte o PDF dos
            boletos ou <strong>cancele a remessa</strong> — cancelar devolve os títulos para nova
            remessa e marca os boletos como cancelados, sem apagar o histórico. Quando a remessa
            cancelada já tinha sido <strong>transmitida</strong>, gere aqui o{' '}
            <strong>arquivo de baixa (CNAB 400, ocorrência 02)</strong>.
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
        emptyMessage="Nenhuma remessa gerada ainda para esta empresa. Gere a primeira na tela Remessa Santander."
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
                {remessa.baixa_arquivo_nome && (
                  <p className="mt-3 rounded-md border bg-muted/40 p-2 text-xs">
                    <strong>Arquivo de baixa já gerado:</strong>{' '}
                    <span className="font-mono">{remessa.baixa_arquivo_nome}</span> ·{' '}
                    {remessa.baixa_quantidade ?? 0} título(s) ·{' '}
                    {brl(remessa.baixa_valor_total ?? 0)} ·{' '}
                    {formatDateTime(remessa.baixa_gerada_em)} · por{' '}
                    {remessa.baixa_gerada_por || '—'}
                  </p>
                )}
              </CardContent>
            </Card>
          )
        })()}

      {/* Rodapé com contagem */}
      <div className="rounded-lg border bg-muted/40 p-4 text-xs text-muted-foreground">
        <p>
          {remessas.length} remessa(s) no histórico
          {remessas.some((r) => r.status === 'cancelada')
            ? ` (incluindo ${remessas.filter((r) => r.status === 'cancelada').length} cancelada(s))`
            : ''}
          . Carteira {config.carteira || '—'} (Rápida com Registro)
          {config.carteira_alternativa
            ? ` · alternativa ${config.carteira_alternativa} (Eletrônica)`
            : ''}
          . O cancelamento marca a remessa e os boletos — nunca apaga registros. A transmissão dos
          arquivos é feita no Internet Banking Santander; se uma remessa cancelada já tinha sido
          transmitida, gere o arquivo de baixa (ocorrência 02) aqui e envie-o ao banco.
        </p>
      </div>
    </div>
  )
}

export default ScreenSantanderHistorico
