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
  FileUp,
  History,
  Ban,
  AlertTriangle,
  CheckCircle2,
  Info,
  ShieldAlert,
} from 'lucide-react'
import {
  parseSantanderRetorno,
  hashArquivoRetornoSantander,
  type SantanderRetornoParseResult,
  type SantanderRetornoDetalhe,
} from '@/lib/cnab/santander-retorno'
import {
  findRetornoJaImportado,
  getRetornosImportados,
  getBoletosParaRetornoSantander,
  processarRetornoSantander,
  resumirRetornoSantander,
  type SantanderRetornoImport,
} from '@/services/santander-retorno'
import { getSantanderConfig, type SantanderConfig } from '@/services/santander'

function brl(value: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
    Number.isFinite(value) ? value : 0,
  )
}

function formatDateTime(iso: string | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}

const CLASSE_BADGE: Record<
  string,
  { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }
> = {
  liquidado: { label: 'Liquidado', variant: 'default' },
  baixado: { label: 'Baixado', variant: 'secondary' },
  rejeicao: { label: 'Rejeição', variant: 'destructive' },
  informativo: { label: 'Informativo', variant: 'outline' },
}

export function ScreenSantanderRetorno() {
  const { toast } = useToast()
  const [config, setConfig] = useState<SantanderConfig | null>(null)
  const [historico, setHistorico] = useState<SantanderRetornoImport[]>([])
  const [loading, setLoading] = useState(true)
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [parsed, setParsed] = useState<SantanderRetornoParseResult | null>(null)
  const [jaImportado, setJaImportado] = useState<SantanderRetornoImport | null>(null)
  const [headerConferido, setHeaderConferido] = useState<'ok' | 'diverge' | ''>('')
  const [aplicando, setAplicando] = useState(false)
  const [filterArquivo, setFilterArquivo] = useState('')
  const [boletos, setBoletos] = useState<Awaited<
    ReturnType<typeof getBoletosParaRetornoSantander>
  > | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [cfg, lista] = await Promise.all([getSantanderConfig(), getRetornosImportados()])
      setConfig(cfg)
      setHistorico(lista)
    } catch {
      toast({
        title: 'Erro ao carregar',
        description: 'Não foi possível carregar a configuração e o histórico de retornos.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    load()
  }, [load])

  /** Lê o arquivo (ISO-8859-1, padrão CNAB), valida idempotência e header, mostra o RESUMO. */
  const handleSelecionarArquivo = async (file: File) => {
    setArquivo(file)
    setParsed(null)
    setJaImportado(null)
    setHeaderConferido('')
    try {
      const conteudo = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result || ''))
        reader.onerror = () => reject(new Error('Falha ao ler o arquivo.'))
        reader.readAsText(file, 'ISO-8859-1')
      })
      const hash = await hashArquivoRetornoSantander(conteudo)
      const [jaExiste, boletosLista] = await Promise.all([
        findRetornoJaImportado(file.name, hash),
        getBoletosParaRetornoSantander(),
      ])
      setJaImportado(jaExiste)
      setBoletos(boletosLista)
      const resultado = parseSantanderRetorno(conteudo, file.name, hash)
      setParsed(resultado)
      if (resultado.erro) {
        toast({
          title: 'Arquivo inválido',
          description: resultado.erro,
          variant: 'destructive',
        })
        return
      }
      // Valida o header contra o código de transmissão da config da empresa.
      const esperado = String(config?.codigo_transmissao || '').replace(/\D/g, '')
      if (esperado && resultado.codigoTransmissaoHeader !== esperado) {
        setHeaderConferido('diverge')
      } else {
        setHeaderConferido('ok')
      }
      if (jaExiste) {
        toast({
          title: 'Arquivo já importado',
          description: `Este arquivo foi importado em ${formatDateTime(jaExiste.created)}. A confirmação está bloqueada (idempotência por hash).`,
          variant: 'destructive',
        })
      }
    } catch (err) {
      toast({
        title: 'Erro ao processar o arquivo',
        description: err instanceof Error ? err.message : 'Falha inesperada na leitura.',
        variant: 'destructive',
      })
    }
  }

  /** Confirma: aplica liquidação/baixa/rejeição nos boletos + recebíveis e grava a auditoria. */
  const handleConfirmar = async () => {
    if (!parsed || parsed.erro || jaImportado || !boletos) return
    setAplicando(true)
    try {
      const resumo = await processarRetornoSantander(parsed)
      toast({
        title: 'Retorno processado',
        description: `${resumo.liquidados} liquidação(ões), ${resumo.baixados} baixa(s), ${resumo.rejeitados} rejeição(ões), ${resumo.naoConciliados} título(s) não conciliado(s).`,
      })
      setArquivo(null)
      setParsed(null)
      setJaImportado(null)
      setHeaderConferido('')
      setBoletos(null)
      const input = document.getElementById('san-retorno-arquivo') as HTMLInputElement | null
      if (input) input.value = ''
      await load()
    } catch (err) {
      toast({
        title: 'Erro ao aplicar o retorno',
        description: err instanceof Error ? err.message : 'Falha inesperada ao aplicar o retorno.',
        variant: 'destructive',
      })
    } finally {
      setAplicando(false)
    }
  }

  const resumo = useMemo(
    () => (parsed && !parsed.erro && boletos ? resumirRetornoSantander(parsed, boletos) : null),
    [parsed, boletos],
  )

  const filteredHistorico = useMemo(() => {
    if (!filterArquivo.trim()) return historico
    const q = filterArquivo.trim().toLowerCase()
    return historico.filter(
      (r) =>
        (r.arquivo_nome || '').toLowerCase().includes(q) ||
        (r.arquivo_hash || '').toLowerCase().includes(q),
    )
  }, [historico, filterArquivo])

  const columns = useMemo<JetroColumnDef<SantanderRetornoImport>[]>(
    () => [
      {
        id: 'created',
        header: 'Importado em',
        accessorKey: 'created',
        dataType: 'date',
        cell: ({ row }) => (
          <span className="text-xs whitespace-nowrap">{formatDateTime(row.created)}</span>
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
        id: 'codigo_transmissao',
        header: 'Cód. transmissão',
        accessorKey: 'codigo_transmissao',
        dataType: 'text',
        cell: ({ row }) => (
          <span className="font-mono text-xs">{row.codigo_transmissao || '—'}</span>
        ),
      },
      {
        id: 'quantidade_registros',
        header: 'Registros',
        accessorKey: 'quantidade_registros',
        dataType: 'number',
        align: 'center',
        cell: ({ row }) => <span className="text-xs">{row.quantidade_registros ?? 0}</span>,
      },
      {
        id: 'liquidados',
        header: 'Liquidados',
        accessorKey: 'liquidados',
        dataType: 'number',
        align: 'center',
        cell: ({ row }) => (
          <span className="text-xs font-semibold text-emerald-700">{row.liquidados ?? 0}</span>
        ),
      },
      {
        id: 'baixados',
        header: 'Baixas',
        accessorKey: 'baixados',
        dataType: 'number',
        align: 'center',
        cell: ({ row }) => <span className="text-xs">{row.baixados ?? 0}</span>,
      },
      {
        id: 'rejeitados',
        header: 'Rejeições',
        accessorKey: 'rejeitados',
        dataType: 'number',
        align: 'center',
        cell: ({ row }) => (
          <span className="text-xs font-semibold text-amber-700">{row.rejeitados ?? 0}</span>
        ),
      },
      {
        id: 'nao_conciliados',
        header: 'Não conciliados',
        accessorKey: 'nao_conciliados',
        dataType: 'number',
        align: 'center',
        cell: ({ row }) => <span className="text-xs">{row.nao_conciliados ?? 0}</span>,
      },
      {
        id: 'valor_total_liquidado',
        header: 'Valor liquidado',
        accessorKey: 'valor_total_liquidado',
        dataType: 'currency',
        align: 'right',
        cell: ({ row }) => (
          <span className="text-xs font-semibold">
            {brl(Number(row.valor_total_liquidado || 0))}
          </span>
        ),
      },
      {
        id: 'importado_por',
        header: 'Importado por',
        accessorKey: 'importado_por',
        dataType: 'text',
        cell: ({ row }) => <span className="text-xs">{row.importado_por || '—'}</span>,
      },
    ],
    [],
  )

  const rejeitados = useMemo(
    () => (parsed ? parsed.detalhes.filter((d) => d.classificacao === 'rejeicao') : []),
    [parsed],
  )
  const informativos = useMemo(
    () => (parsed ? parsed.detalhes.filter((d) => d.classificacao === 'informativo') : []),
    [parsed],
  )
  const conciliados = useMemo(
    () =>
      resumo
        ? resumo.detalhes.filter((d) => d.titulo_encontrado && d.classificacao !== 'informativo')
        : [],
    [resumo],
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
      <div className="space-y-4 p-6" data-screen="santander-retorno">
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          <Landmark className="h-5 w-5" />
          Retorno Santander (033)
        </h1>
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <Ban className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              A empresa ativa <strong>não possui configuração Santander</strong>. A importação de
              retorno está disponível apenas para as empresas com convênio de cobrança configurado
              (tela Financeiro → Config. Santander), conforme o ambiente multitenant do ERP.
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-4 p-6" data-screen="santander-retorno">
      {/* Cabeçalho */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold">
            <Landmark className="h-5 w-5" />
            Retorno Santander ({config.banco_codigo})
          </h1>
          <p className="text-sm text-muted-foreground">
            Importe o arquivo de retorno CNAB400 do banco, confira o resumo das ocorrências e
            confirme para aplicar liquidações, baixas e rejeições nos boletos e recebíveis.
          </p>
        </div>
        <Badge variant="outline" className="shrink-0">
          Ag. {config.agencia} · Cedente {String(config.convenio)} · Conta {config.conta}
        </Badge>
      </div>

      {/* Upload */}
      <Card>
        <CardContent className="py-4">
          <div className="grid gap-1.5">
            <Label htmlFor="san-retorno-arquivo">Arquivo de retorno (.TXT / .RET)</Label>
            <Input
              id="san-retorno-arquivo"
              type="file"
              accept=".txt,.ret,text/plain"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) handleSelecionarArquivo(f)
              }}
              className="w-full max-w-md"
            />
          </div>
          {arquivo && (
            <p className="mt-2 text-xs text-muted-foreground">
              Arquivo selecionado: <span className="font-mono font-semibold">{arquivo.name}</span>
            </p>
          )}
          {headerConferido === 'diverge' && parsed && !parsed.erro && (
            <div className="mt-3 flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                O código de transmissão do header ({parsed.codigoTransmissaoHeader || 'vazio'})
                diverge do configurado para esta empresa (
                {String(config.codigo_transmissao || '').replace(/\D/g, '')}). Confira se o arquivo
                é do convênio desta empresa antes de confirmar.
              </span>
            </div>
          )}
          {headerConferido === 'ok' && parsed && !parsed.erro && (
            <p className="mt-2 flex items-center gap-1 text-xs text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Header conferido: código de transmissão {parsed.codigoTransmissaoHeader} · banco{' '}
              {parsed.bancoDetectado} · data {parsed.dataGeracao || '—'}
            </p>
          )}
          {jaImportado && (
            <div className="mt-3 flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Este arquivo já foi importado em {formatDateTime(jaImportado.created)} (
                {jaImportado.liquidados ?? 0} liquidação(ões), {jaImportado.baixados ?? 0}{' '}
                baixa(s)). A confirmação está bloqueada para evitar baixa duplicada.
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Resumo antes de aplicar */}
      {parsed && !parsed.erro && resumo && (
        <Card>
          <CardContent className="py-4">
            <p className="mb-3 text-sm font-semibold">
              Resumo do retorno — conferir antes de aplicar
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Registros processados</p>
                <p className="text-lg font-semibold">{resumo.processadas}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Liquidações</p>
                <p className="text-lg font-semibold text-emerald-700">{resumo.liquidados}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Baixas</p>
                <p className="text-lg font-semibold">{resumo.baixados}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Rejeições</p>
                <p className="text-lg font-semibold text-amber-700">{resumo.rejeitados}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Não conciliados</p>
                <p className="text-lg font-semibold">{resumo.naoConciliados}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Valor a liquidar</p>
                <p className="text-lg font-semibold">{brl(resumo.valorTotalLiquidado)}</p>
              </div>
            </div>

            {/* Títulos casados (preview da aplicação) */}
            {conciliados.length > 0 && (
              <div className="mt-4 overflow-x-auto">
                <p className="mb-2 text-xs font-semibold text-muted-foreground">
                  Títulos encontrados pelo Nosso Número gravado
                </p>
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="py-1 pr-3 font-medium">Nosso Número</th>
                      <th className="py-1 pr-3 font-medium">Cliente</th>
                      <th className="py-1 pr-3 font-medium">Ocorrência</th>
                      <th className="py-1 pr-3 font-medium">Valor</th>
                      <th className="py-1 font-medium">Data</th>
                    </tr>
                  </thead>
                  <tbody>
                    {conciliados.map((d) => {
                      const badge = CLASSE_BADGE[d.classificacao] || CLASSE_BADGE.informativo
                      return (
                        <tr key={`c-${d.linha}`} className="border-b last:border-0">
                          <td className="py-1 pr-3 font-mono font-semibold">{d.nossoNumero}</td>
                          <td className="py-1 pr-3">
                            {boletos?.find((b) => b.nosso_numero === d.nossoNumero)?.cliente || '—'}
                          </td>
                          <td className="py-1 pr-3">
                            <Badge variant={badge.variant}>{badge.label}</Badge>{' '}
                            <span className="font-mono">{d.codigoOcorrenciaBruto}</span>
                          </td>
                          <td className="py-1 pr-3 font-semibold">
                            {brl(d.valorPago || d.valorTitulo)}
                          </td>
                          <td className="py-1">{d.dataCredito || d.dataOcorrencia || '—'}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button
                onClick={handleConfirmar}
                disabled={aplicando || !!jaImportado}
                aria-label="Confirmar aplicação das ocorrências do retorno Santander"
              >
                {aplicando ? (
                  <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="mr-1 h-4 w-4" />
                )}
                Confirmar e aplicar retorno
              </Button>
              {jaImportado && (
                <span className="text-xs text-muted-foreground">
                  Arquivo já importado — confirmação bloqueada (idempotência).
                </span>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Rejeições e informativos */}
      {parsed && !parsed.erro && (rejeitados.length > 0 || informativos.length > 0) && (
        <Card>
          <CardContent className="py-4">
            <p className="mb-3 text-sm font-semibold">
              Rejeições e ocorrências informativas (motivo traduzido)
            </p>
            <ul className="space-y-1">
              {rejeitados.map((d) => (
                <DetalheLinha key={`r-${d.linha}`} detalhe={d} />
              ))}
              {informativos.map((d) => (
                <DetalheLinha key={`i-${d.linha}`} detalhe={d} />
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Histórico de importações */}
      <div className="flex items-center gap-2">
        <History className="h-4 w-4 text-muted-foreground" />
        <h2 className="text-sm font-semibold">Histórico de importações</h2>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor="san-retorno-filter">Filtrar por arquivo / hash</Label>
          <Input
            id="san-retorno-filter"
            value={filterArquivo}
            onChange={(e) => setFilterArquivo(e.target.value)}
            placeholder="Ex.: RT0000017.RET"
            className="w-72"
          />
        </div>
      </div>
      <JetroTable
        screenId="financeiro.santander.retorno"
        columns={columns}
        data={filteredHistorico}
        loading={loading}
        emptyMessage="Nenhuma importação de retorno registrada ainda para esta empresa."
      />

      {/* Rodapé */}
      <div className="rounded-lg border bg-muted/40 p-4 text-xs text-muted-foreground">
        <p>
          O Nosso Número do retorno (pos. 63–70 do CNAB400) localiza o boleto pelo número GRAVADO na
          remessa (pad 8, sem recalcular DV); códigos 06/07/08/16/17 liquidam (boleto + recebível),
          09/10 baixam, rejeições marcam o boleto como rejeitado e devolvem o título à seleção de
          remessa; código desconhecido é apenas informativo e nunca altera o título. A idempotência
          usa o hash SHA-256 do conteúdo na coleção{' '}
          <code className="font-mono">financial_santander_retornos</code>.
        </p>
      </div>
    </div>
  )
}

/** Linha de rejeição/informativo com motivo traduzido (tabela 033). */
function DetalheLinha({ detalhe }: { detalhe: SantanderRetornoDetalhe }) {
  const badge = CLASSE_BADGE[detalhe.classificacao] || CLASSE_BADGE.informativo
  return (
    <li className="flex items-start gap-2 text-xs">
      {detalhe.classificacao === 'rejeicao' ? (
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
      ) : (
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
      )}
      <span>
        <Badge variant={badge.variant} className="mr-1">
          {badge.label}
        </Badge>
        Linha {detalhe.linha} · Nosso Número{' '}
        <span className="font-mono font-semibold">{detalhe.nossoNumero || '—'}</span> · Código{' '}
        <span className="font-mono">{detalhe.codigoOcorrenciaBruto}</span> — {detalhe.motivo}
      </span>
    </li>
  )
}

export default ScreenSantanderRetorno
