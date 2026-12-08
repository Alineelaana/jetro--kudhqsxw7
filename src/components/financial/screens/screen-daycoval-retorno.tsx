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
  CircleSlash,
  Info,
} from 'lucide-react'
import {
  parseDaycovalRetorno,
  type DaycovalRetornoParseResult,
  type DaycovalRetornoDetalhe,
} from '@/lib/cnab/daycoval-retorno'
import { hashConteudoArquivo } from '@/services/daycoval-retorno'
import {
  findRetornoJaImportado,
  saveRetornoImport,
  getRetornosImportados,
  getTitulosComNossoNumero,
  aplicarEfeitoNoTitulo,
  type DaycovalRetornoImport,
  type TituloParaRetorno,
} from '@/services/daycoval-retorno'
import { getDaycovalConfig, type DaycovalConfig } from '@/services/daycoval'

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

interface Resumo {
  processadas: number
  liquidadas: number
  baixas: number
  rejeicoes: number
  informativos: number
  naoEncontrados: number
  valorLiquidado: number
}

function resumir(parsed: DaycovalRetornoParseResult, titulos: TituloParaRetorno[]): Resumo {
  const resumo: Resumo = {
    processadas: parsed.totalRegistros,
    liquidadas: 0,
    baixas: 0,
    rejeicoes: 0,
    informativos: 0,
    naoEncontrados: 0,
    valorLiquidado: 0,
  }
  for (const d of parsed.detalhes) {
    if (d.classificacao === 'rejeicao') {
      resumo.rejeicoes++
    } else if (d.classificacao === 'informativo') {
      resumo.informativos++
    } else {
      const achou = titulos.some((t) => t.nosso_numero === d.nossoNumero)
      if (!achou) {
        resumo.naoEncontrados++
        continue
      }
      if (d.classificacao === 'liquidado') {
        resumo.liquidadas++
        resumo.valorLiquidado += d.valorPago || d.valorTitulo
      } else {
        resumo.baixas++
      }
    }
  }
  return resumo
}

export function ScreenDaycovalRetorno() {
  const { toast } = useToast()
  const [config, setConfig] = useState<DaycovalConfig | null>(null)
  const [historico, setHistorico] = useState<DaycovalRetornoImport[]>([])
  const [loading, setLoading] = useState(true)
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [parsed, setParsed] = useState<DaycovalRetornoParseResult | null>(null)
  const [resumo, setResumo] = useState<Resumo | null>(null)
  const [jaImportado, setJaImportado] = useState<DaycovalRetornoImport | null>(null)
  const [aplicando, setAplicando] = useState(false)
  const [filterArquivo, setFilterArquivo] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [cfg, lista] = await Promise.all([getDaycovalConfig(), getRetornosImportados()])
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

  /** Lê o arquivo (ISO-8859-1, padrão CNAB), valida idempotência e mostra o RESUMO. */
  const handleSelecionarArquivo = async (file: File) => {
    setArquivo(file)
    setParsed(null)
    setResumo(null)
    setJaImportado(null)
    try {
      const conteudo = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result || ''))
        reader.onerror = () => reject(new Error('Falha ao ler o arquivo.'))
        reader.readAsText(file, 'ISO-8859-1')
      })
      const hash = hashConteudoArquivo(conteudo)
      const jaExiste = await findRetornoJaImportado(file.name, hash)
      setJaImportado(jaExiste)
      const resultado = parseDaycovalRetorno(conteudo, file.name, hash)
      setParsed(resultado)
      if (resultado.erro) {
        toast({
          title: 'Arquivo inválido',
          description: resultado.erro,
          variant: 'destructive',
        })
        return
      }
      const titulos = await getTitulosComNossoNumero()
      setResumo(resumir(resultado, titulos))
      if (jaExiste) {
        toast({
          title: 'Arquivo já importado',
          description: `Este arquivo foi importado em ${formatDateTime(jaExiste.created)}. A importação não será repetida (baixa idempotente).`,
          variant: 'destructive',
        })
      }
    } catch (err) {
      toast({
        title: 'Erro ao processar o arquivo',
        description: err instanceof Error ? err.message : 'Falha inesperada na leitura.',
        variant: 'destructive',
      })
      ave
    }
  }

  /** Confirma: aplica baixa/liquidação por Nosso Número e grava a auditoria da importação. */
  const handleConfirmar = async () => {
    if (!parsed || parsed.erro || jaImportado) return
    setAplicando(true)
    try {
      const titulos = await getTitulosComNossoNumero()
      const detalhesAplicados: Array<Record<string, unknown>> = []
      let liquidadas = 0
      let baixas = 0
      let rejeicoes = 0
      let naoEncontrados = 0
      let valorTotal = 0

      for (const d of parsed.detalhes) {
        if (d.classificacao === 'rejeicao') {
          rejeicoes++
          detalhesAplicados.push({ ...d, titulo_encontrado: false })
          continue
        }
        if (d.classificacao === 'informativo') {
          detalhesAplicados.push({ ...d, titulo_encontrado: false })
          continue
        }
        const titulo = titulos.find((t) => t.nosso_numero === d.nossoNumero)
        if (!titulo) {
          naoEncontrados++
          detalhesAplicados.push({ ...d, titulo_encontrado: false })
          continue
        }
        if (d.classificacao === 'liquidado') {
          await aplicarEfeitoNoTitulo(titulo.id, 'liquidado', {
            status: 'recebido',
            valor_recebido: String(d.valorPago || d.valorTitulo),
            data_recebimento: d.dataCredito || d.dataOcorrencia || '',
            forma_recebimento: 'Boleto Daycoval',
          })
          liquidadas++
          valorTotal += d.valorPago || d.valorTitulo
        } else {
          await aplicarEfeitoNoTitulo(titulo.id, 'baixado', {
            status: 'baixado',
            data_recebimento: d.dataOcorrencia || '',
          })
          baixas++
        }
        detalhesAplicados.push({ ...d, titulo_encontrado: true, titulo_id: titulo.id })
      }

      await saveRetornoImport({
        empresa: '',
        empresa_nome: '',
        arquivo_nome: parsed.arquivoNome,
        arquivo_hash: parsed.hash,
        banco_codigo: '707',
        quantidade_registros: parsed.totalRegistros,
        valor_total: valorTotal,
        liquidados: liquidadas,
        baixados: baixas,
        rejeitados: rejeicoes,
        nao_conciliados: naoEncontrados,
        importado_por: '',
        resultado: {
          header: parsed.headerOk,
          data_geracao: parsed.dataGeracao,
          detalhes: detalhesAplicados,
        },
      })

      toast({
        title: 'Retorno processado',
        description: `${liquidadas} liquidação(ões), ${baixas} baixa(s), ${rejeicoes} rejeição(ões), ${naoEncontrados} título(s) não encontrado(s).`,
      })
      setArquivo(null)
      setParsed(null)
      setResumo(null)
      setJaImportado(null)
      const input = document.getElementById('dv-retorno-arquivo') as HTMLInputElement | null
      if (input) input.value = ''
      await load()
    } catch (err) {
      toast({
        title: 'Erro ao aplicar o retorno',
        description: err instanceof Error ? err.message : 'Falha inesperada ao aplicar a baixa.',
        variant: 'destructive',
      })
    } finally {
      setAplicando(false)
    }
  }

  const filteredHistorico = useMemo(() => {
    if (!filterArquivo.trim()) return historico
    const q = filterArquivo.trim().toLowerCase()
    return historico.filter(
      (r) =>
        (r.arquivo_nome || '').toLowerCase().includes(q) ||
        (r.arquivo_hash || '').toLowerCase().includes(q),
    )
  }, [historico, filterArquivo])

  const columns = useMemo<JetroColumnDef<DaycovalRetornoImport>[]>(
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
        id: 'valor_total',
        header: 'Valor liquidado',
        accessorKey: 'valor_total',
        dataType: 'currency',
        align: 'right',
        cell: ({ row }) => (
          <span className="text-xs font-semibold">{brl(Number(row.valor_total || 0))}</span>
        ),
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
      <div className="space-y-4 p-6" data-screen="daycoval-retorno">
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          <Landmark className="h-5 w-5" />
          Retorno Daycoval ({'707'})
        </h1>
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <Ban className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              A empresa ativa <strong>não possui configuração Daycoval</strong>. A importação de
              retorno está disponível apenas para a GR INDÚSTRIA DE ALIMENTOS S/A (código de cedente
              9104321), conforme o ambiente multitenant do ERP.
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-4 p-6" data-screen="daycoval-retorno">
      {/* Cabeçalho */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold">
            <Landmark className="h-5 w-5" />
            Retorno Daycoval ({config.banco_codigo})
          </h1>
          <p className="text-sm text-muted-foreground">
            Importe o arquivo de retorno CNAB400 do banco, confira o resumo das ocorrências e
            confirme para aplicar as liquidações e baixas nos títulos do financeiro.
          </p>
        </div>
        <Badge variant="outline" className="shrink-0">
          Cedente {config.codigo_cedente} · Convênio {config.convenio}
        </Badge>
      </div>

      {/* Upload */}
      <Card>
        <CardContent className="py-4">
          <div className="grid gap-1.5">
            <Label htmlFor="dv-retorno-arquivo">Arquivo de retorno (.TXT / .RET)</Label>
            <Input
              id="dv-retorno-arquivo"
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
                <p className="text-lg font-semibold text-emerald-700">{resumo.liquidadas}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Baixas</p>
                <p className="text-lg font-semibold">{resumo.baixas}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Rejeições</p>
                <p className="text-lg font-semibold text-amber-700">{resumo.rejeicoes}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Não encontrados</p>
                <p className="text-lg font-semibold">{resumo.naoEncontrados}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Valor a liquidar</p>
                <p className="text-lg font-semibold">{brl(resumo.valorLiquidado)}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button
                onClick={handleConfirmar}
                disabled={aplicando || !!jaImportado}
                aria-label="Confirmar aplicação das baixas do retorno"
              >
                {aplicando ? (
                  <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="mr-1 h-4 w-4" />
                )}
                Confirmar e aplicar baixas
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
          <Label htmlFor="dv-retorno-filter">Filtrar por arquivo / hash</Label>
          <Input
            id="dv-retorno-filter"
            value={filterArquivo}
            onChange={(e) => setFilterArquivo(e.target.value)}
            placeholder="Ex.: RT0000017.RET"
            className="w-72"
          />
        </div>
      </div>
      <JetroTable
        screenId="financeiro.daycoval.retorno"
        columns={columns}
        data={filteredHistorico}
        loading={loading}
        emptyMessage="Nenhuma importação de retorno registrada ainda para esta empresa."
      />

      {/* Rodapé */}
      <div className="rounded-lg border bg-muted/40 p-4 text-xs text-muted-foreground">
        <p>
          O Nosso Número do retorno (pos. 63–70, dia 109–110 do CNAB400) localiza o título pelo
          número gravado na remessa; códigos 06/07/08/16/17 liquidam, 09/10 baixam, rejeições apenas
          são listadas (nunca alteram o título). A idempotência usa o hash FNV-1a do conteúdo + nome
          do arquivo na coleção <code className="font-mono">financial_daycoval_retornos</code>.
        </p>
      </div>
    </div>
  )
}

/** Linha de rejeição/informativo com motivo traduzido (tabela 707). */
function DetalheLinha({ detalhe }: { detalhe: DaycovalRetornoDetalhe }) {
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
        <span className="font-mono">
          {detalhe.codigoOcornciaBruto || detalhe.codigoOcorrenciaBruto}
        </span>{' '}
        — {detalhe.motivo}
      </span>
    </li>
  )
}

export default ScreenDaycovalRetorno
