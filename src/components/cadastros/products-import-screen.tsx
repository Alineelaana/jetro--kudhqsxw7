import { useEffect, useMemo, useRef, useState } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Progress } from '@/components/ui/progress'
import { Label } from '@/components/ui/label'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileSpreadsheet,
  Info,
  Loader2,
  Upload,
  XCircle,
} from 'lucide-react'
import { toast } from '@/hooks/use-toast'
import { ProductsImportSankhyaFlow } from '@/components/cadastros/products-import-sankhya'
import {
  FIELD_LABELS,
  importProducts,
  listGranRomanoEmpresas,
  parseProductsWorkbook,
  suggestMapping,
  type EmpresaOption,
  type ImportProgress,
  type ImportResult,
  type ParsedImportRow,
  type ParsedWorkbook,
} from '@/services/products-import-service'

type Step = 'select' | 'preview' | 'importing' | 'result'

/** Colunas exibidas na prévia linha a linha. */
const PREVIEW_COLUMNS: { field: string; label: string }[] = [
  { field: 'code', label: 'Código' },
  { field: 'name', label: 'Descrição' },
  { field: 'unit', label: 'Un.' },
  { field: 'ncm', label: 'NCM' },
  { field: 'origin', label: 'Origem' },
  { field: 'cst_csosn', label: 'CST/CSOSN' },
  { field: 'cfop', label: 'CFOP' },
  { field: 'icms_aliquot', label: 'ICMS %' },
  { field: 'ipi', label: 'IPI %' },
  { field: 'pis', label: 'PIS %' },
  { field: 'cofins', label: 'COFINS %' },
  { field: 'price', label: 'Preço' },
]

export function ProductsImportScreen() {
  const [mode, setMode] = useState<'choose' | 'sankhya' | 'fiscal'>('choose')
  if (mode === 'sankhya') {
    return <ProductsImportSankhyaFlow onBack={() => setMode('choose')} />
  }
  return <ModeChooser onChoose={setMode} />
}

/**
 * Escolha do padrão de planilha: técnica Sankhya (1ª aba, CODPROD, pass-through)
 * ou fiscal TGFPRO (2ª aba, REFERENCIA, validação fiscal) — o fluxo antigo.
 */
function ModeChooser({ onChoose }: { onChoose: (mode: 'sankhya' | 'fiscal') => void }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [step, setStep] = useState<Step>('select')
  const [fileName, setFileName] = useState('')
  const [parsed, setParsed] = useState<ParsedWorkbook | null>(null)
  const [rows, setRows] = useState<ParsedImportRow[]>([])
  const [empresas, setEmpresas] = useState<EmpresaOption[]>([])
  const [selectedEmpresas, setSelectedEmpresas] = useState<string[]>([])
  const [result, setResult] = useState<ImportResult | null>(null)
  const [progress, setProgress] = useState<ImportProgress | null>(null)
  // Leitura/validação da planilha acontece dentro do passo 'select' (estado separado,
  // para não conflitar com a máquina de passos select → preview → importing → result).
  const [readingFile, setReadingFile] = useState(false)

  useEffect(() => {
    listGranRomanoEmpresas()
      .then((list) => {
        setEmpresas(list)
        // Padrão do usuário: cadastrar nas 3 empresas Gran Romano (filiais 10, 11 e 12)
        setSelectedEmpresas(list.map((e) => e.id))
      })
      .catch(() =>
        toast({
          title: 'Erro ao carregar empresas',
          description: 'Não foi possível listar as empresas Gran Romano.',
          variant: 'destructive',
        }),
      )
  }, [])

  const validRows = useMemo(() => rows.filter((r) => r.errors.length === 0), [rows])
  const errorRows = useMemo(() => rows.filter((r) => r.errors.length > 0), [rows])
  /** Motivos distintos de erro (frequência), para resumir por que as linhas falharam. */
  const errorReasons = useMemo(() => {
    const counts = new Map<string, number>()
    for (const row of errorRows) {
      for (const reason of row.errors) {
        counts.set(reason, (counts.get(reason) ?? 0) + 1)
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1])
  }, [errorRows])
  /** Colunas ignoradas resumidas: primeiras + contagem do restante (nunca centenas de nomes). */
  const unmappedSummary = useMemo(() => {
    const list = parsed?.unmappedHeaders ?? []
    if (list.length <= 12) return { text: list.join(', '), hidden: 0 }
    return { text: list.slice(0, 12).join(', '), hidden: list.length - 12 }
  }, [parsed])

  /** Linhas ignoradas agrupadas por motivo (amostra dos números da aba). */
  const skippedGroups = useMemo(() => {
    const groups = new Map<string, number[]>()
    for (const { rowNumber, reason } of parsed?.skippedRows ?? []) {
      const list = groups.get(reason) ?? []
      list.push(rowNumber)
      groups.set(reason, list)
    }
    return [...groups.entries()].map(([reason, rowNumbers]) => {
      const sample = rowNumbers.slice(0, 8).join(', ')
      return {
        reason,
        count: rowNumbers.length,
        sample: rowNumbers.length > 8 ? `${sample}, ...` : sample,
      }
    })
  }, [parsed])

  const reset = () => {
    setStep('select')
    setFileName('')
    setParsed(null)
    setRows([])
    setResult(null)
    setProgress(null)
    setReadingFile(false)
    if (fileRef.current) fileRef.current.value = ''
  }

  const handleClose = () => {
    if (step === 'importing') return // não sai durante a gravação
    reset()
  }

  const handleFile = async (file: File) => {
    if (!/\.(xlsx|xlsm|xls)$/i.test(file.name)) {
      toast({
        title: 'Formato inválido',
        description: 'Selecione um arquivo Excel (.xlsx) — planilha padrão Sankhya/TGFPRO.',
        variant: 'destructive',
      })
      return
    }
    setFileName(file.name)
    setReadingFile(true)
    setResult(null)
    try {
      const workbook = await parseProductsWorkbook(file)
      setParsed(workbook)
      setRows(workbook.rows)
      setStep('preview')
    } catch (err) {
      toast({
        title: 'Erro ao ler a planilha',
        description: err instanceof Error ? err.message : 'Verifique o arquivo e tente novamente.',
        variant: 'destructive',
      })
      setStep('select')
    } finally {
      setReadingFile(false)
    }
  }

  const handleConfirmImport = async () => {
    if (validRows.length === 0 || selectedEmpresas.length === 0) return
    setStep('importing')
    setProgress(null)
    try {
      const res = await importProducts({
        rows: validRows,
        empresaIds: selectedEmpresas,
        onProgress: (p) => setProgress(p),
      })
      setResult(res)
      setStep('result')
      toast({
        title: 'Importação concluída',
        description: `${res.created} produto(s) criado(s), ${res.updated} atualizado(s), ${res.linksCreated} vínculo(s) de empresa gravado(s).`,
      })
    } catch (err) {
      toast({
        title: 'Erro na importação',
        description: err instanceof Error ? err.message : 'Falha inesperada durante a gravação.',
        variant: 'destructive',
      })
      setStep('preview')
    }
  }

  const empresasLabel = (id: string) => empresas.find((e) => e.id === id)?.nomeExibicao ?? id

  return (
    <div className="space-y-4">
      <div>
        <Button variant="ghost" onClick={() => onChoose('sankhya')} className="mb-2">
          <ArrowLeft className="mr-2 h-4 w-4" /> Usar padrão técnico Sankhya (recomendado)
        </Button>
        <h1 className="text-2xl font-bold">Importação de Produtos — padrão fiscal (2ª aba)</h1>
        <p className="text-sm text-muted-foreground">
          Cadastro em lote a partir de planilha Excel no padrão Sankhya/TGFPRO (dados de cadastro na
          2ª aba). O código/REFERENCIA da planilha é gravado exatamente igual no Huram — produto
          existente com o mesmo código é atualizado, nunca duplicado. Para a planilha técnica de 1ª
          aba com cabeçalhos Sankhya, use o padrão técnico no botão acima.
        </p>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept=".xlsx,.xlsm,.xls"
        className="hidden"
        aria-label="Selecionar planilha de produtos"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) handleFile(file)
        }}
      />

      {step === 'select' && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Upload className="h-4 w-4" /> Anexar planilha
              </CardTitle>
              <CardDescription>
                Planilha .xlsx com os produtos na 2ª aba (padrão Sankhya/TGFPRO). A leitura e a
                validação acontecem no navegador — o arquivo não é enviado a lugar nenhum antes da
                confirmação.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  className="flex-1 font-bold"
                  onClick={() => fileRef.current?.click()}
                  disabled={readingFile}
                >
                  {readingFile ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Lendo planilha...
                    </>
                  ) : (
                    <>
                      <FileSpreadsheet className="mr-2 h-4 w-4" /> Selecionar planilha (.xlsx)
                    </>
                  )}
                </Button>
              </div>
              <button
                type="button"
                className="w-full rounded-lg border-2 border-dashed p-6 text-center transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => fileRef.current?.click()}
                aria-label="Selecionar arquivo de planilha de produtos"
              >
                <Upload className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
                <p className="text-sm font-medium">Clique para selecionar o arquivo .xlsx</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Prévia linha a linha com validação fiscal antes de gravar
                </p>
              </button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Info className="h-4 w-4" /> Como funciona
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p>1. Anexe o XLSX — o sistema lê a 2ª aba (dados de cadastro).</p>
              <p>2. Confira a prévia: cada linha é validada (NCM, CFOP, EAN, obrigatórios...).</p>
              <p>3. Confirme: grava o mestre em products e o vínculo fiscal por empresa.</p>
              <p>4. Código igual ao da planilha = atualização (upsert), sem duplicar.</p>
            </CardContent>
          </Card>
        </div>
      )}

      {step === 'preview' && parsed && (
        <div className="space-y-4">
          {/* Resumo */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-lg border p-3 text-center">
              <p className="text-2xl font-black">{rows.length}</p>
              <p className="text-xs font-semibold text-muted-foreground">Linhas lidas</p>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-center dark:border-emerald-900 dark:bg-emerald-950">
              <p className="text-2xl font-black text-emerald-700 dark:text-emerald-400">
                {validRows.length}
              </p>
              <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                Válidas
              </p>
            </div>
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-center dark:border-red-900 dark:bg-red-950">
              <p className="text-2xl font-black text-red-700 dark:text-red-400">
                {errorRows.length}
              </p>
              <p className="text-xs font-semibold text-red-800 dark:text-red-300">Com erro</p>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-center dark:border-amber-900 dark:bg-amber-950">
              <p className="text-2xl font-black text-amber-700 dark:text-amber-400">
                {rows.filter((r) => r.duplicatedInSheet).length}
              </p>
              <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">Duplicadas</p>
            </div>
          </div>

          {/* Planilha e mapeamento */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Planilha: {fileName} — aba "{parsed.sheetName}"
              </CardTitle>
              <CardDescription>
                Cabeçalho detectado na linha {parsed.headerRowIndex} da aba —{' '}
                {parsed.headers.filter(Boolean).length} colunas nomeadas lidas
                {parsed.emptyColumnCount > 0
                  ? ` (${parsed.emptyColumnCount} colunas vazias sem título foram descartadas)`
                  : ''}
                . Colunas não reconhecidas são lidas, mas não gravadas:{' '}
                {parsed.unmappedHeaders.length > 0 ? unmappedSummary.text : 'nenhuma'}
                {unmappedSummary.hidden > 0 ? ` — e mais ${unmappedSummary.hidden} coluna(s)` : ''}.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-1.5">
              {Object.entries(suggestMapping(parsed.headers))
                .filter(([, field]) => field)
                .map(([header, field]) => (
                  <Badge key={header} variant="secondary" className="text-[11px]">
                    {header} → {FIELD_LABELS[field] ?? field}
                  </Badge>
                ))}
            </CardContent>
          </Card>

          {/* Resumo de linhas ignoradas e colunas não reconhecidas */}
          {(skippedGroups.length > 0 || parsed.unmappedHeaders.length > 0) && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Info className="h-4 w-4" /> O que foi ignorado na leitura
                </CardTitle>
                <CardDescription>
                  Conteúdo da aba que não vira produto — nenhum desses itens conta como erro.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {skippedGroups.map((group) => (
                  <p key={group.reason}>
                    <span className="font-semibold">{group.count} linha(s) ignorada(s)</span> —{' '}
                    {group.reason} (linha(s) {group.sample})
                  </p>
                ))}
                {parsed.unmappedHeaders.length > 0 && (
                  <p>
                    <span className="font-semibold">
                      {parsed.unmappedHeaders.length} coluna(s) sem campo correspondente
                    </span>{' '}
                    — lidas, mas não gravadas: {unmappedSummary.text}
                    {unmappedSummary.hidden > 0
                      ? ` — e mais ${unmappedSummary.hidden} coluna(s)`
                      : ''}
                  </p>
                )}
                {parsed.emptyColumnCount > 0 && (
                  <p>
                    <span className="font-semibold">
                      {parsed.emptyColumnCount} coluna(s) vazia(s) sem título
                    </span>{' '}
                    (geradas pelo próprio Excel) — descartadas.
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {/* Empresas de destino */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Empresas de destino (Gran Romano)</CardTitle>
              <CardDescription>
                O mestre do produto é único (products); os vínculos fiscais/comerciais são gravados
                por empresa selecionada (product_company_links).
              </CardDescription>
            </CardHeader>
            <CardContent>
              {empresas.length === 0 ? (
                <p className="text-sm text-muted-foreground">Carregando empresas...</p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-3">
                  {empresas.map((empresa) => (
                    <Label
                      key={empresa.id}
                      htmlFor={`empresa-${empresa.id}`}
                      className="flex cursor-pointer items-start gap-2 rounded-lg border p-3 hover:bg-muted/50"
                    >
                      <Checkbox
                        id={`empresa-${empresa.id}`}
                        checked={selectedEmpresas.includes(empresa.id)}
                        onCheckedChange={(checked) =>
                          setSelectedEmpresas((prev) =>
                            checked
                              ? [...prev, empresa.id]
                              : prev.filter((id) => id !== empresa.id),
                          )
                        }
                      />
                      <span className="text-sm">
                        <span className="block font-medium">{empresa.nomeExibicao}</span>
                        <span className="block text-xs text-muted-foreground">
                          {empresa.razaoSocial}
                        </span>
                      </span>
                    </Label>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Prévia linha a linha */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Prévia da importação (linha a linha)</CardTitle>
              <CardDescription>
                Linhas com erro NÃO são gravadas — corrija a planilha e reenvie antes de confirmar.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {errorRows.length > 0 && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle>
                    Motivos dos erros ({errorRows.length} linha(s) com problema)
                  </AlertTitle>
                  <AlertDescription>
                    <ul className="list-disc space-y-0.5 pl-4">
                      {errorReasons.map(([reason, count]) => (
                        <li key={reason}>
                          {reason} — {count} linha(s)
                        </li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              )}
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="px-2 py-2 text-left font-semibold">Linha</th>
                      <th className="px-2 py-2 text-left font-semibold">Status</th>
                      {PREVIEW_COLUMNS.map((col) => (
                        <th key={col.field} className="px-2 py-2 text-left font-semibold">
                          {col.label}
                        </th>
                      ))}
                      <th className="px-2 py-2 text-left font-semibold">
                        Motivo do erro / Motivo do status
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => {
                      const hasError = row.errors.length > 0
                      return (
                        <tr
                          key={row.rowNumber}
                          className={`border-b last:border-0 ${
                            hasError
                              ? 'bg-red-50 dark:bg-red-950/40'
                              : 'bg-emerald-50/50 dark:bg-emerald-950/20'
                          }`}
                        >
                          <td className="px-2 py-1.5 font-mono">{row.rowNumber}</td>
                          <td className="px-2 py-1.5">
                            <span className="inline-flex items-center gap-1">
                              {hasError ? (
                                <XCircle className="h-4 w-4 text-red-600" aria-label="Com erro" />
                              ) : (
                                <CheckCircle2
                                  className="h-4 w-4 text-emerald-600"
                                  aria-label="Válida"
                                />
                              )}
                              {row.duplicatedInSheet && (
                                <Badge
                                  variant="outline"
                                  className="border-amber-400 px-1 py-0 text-[10px] text-amber-700 dark:text-amber-400"
                                >
                                  duplicada
                                </Badge>
                              )}
                            </span>
                          </td>
                          {PREVIEW_COLUMNS.map((col) => (
                            <td key={col.field} className="max-w-40 truncate px-2 py-1.5">
                              {row.data[col.field] ?? ''}
                            </td>
                          ))}
                          <td className="px-2 py-1.5">
                            {hasError ? (
                              <ul className="list-disc space-y-0.5 pl-4 text-red-700 dark:text-red-400">
                                {row.errors.map((reason, idx) => (
                                  <li key={idx}>{reason}</li>
                                ))}
                              </ul>
                            ) : (
                              <span className="text-muted-foreground">OK — sem erros</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              {errorRows.length > 0 && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle>Linhas com erro serão ignoradas</AlertTitle>
                  <AlertDescription>
                    {errorRows.length} linha(s) contêm erro (veja os motivos acima e na coluna
                    "Motivo do erro" da tabela). Corrija e reenvie, ou confirme para importar
                    somente as {validRows.length} linha(s) válida(s).
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button variant="outline" onClick={reset}>
              Corrigir e reenviar
            </Button>
            <Button
              onClick={handleConfirmImport}
              disabled={validRows.length === 0 || selectedEmpresas.length === 0}
              className="font-bold"
            >
              Importar {validRows.length} produto(s) para {selectedEmpresas.length} empresa(s)
            </Button>
          </div>
        </div>
      )}

      {step === 'importing' && (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm font-medium">
              Gravando produtos na base...
              {progress ? ` (produto ${progress.done + 1} de ${progress.total})` : ''}
            </p>
            {progress && progress.total > 0 && (
              <>
                <Progress
                  value={Math.round((progress.done / progress.total) * 100)}
                  className="w-full max-w-sm"
                />
                <p className="text-xs text-muted-foreground">
                  {progress.currentCode ? `Gravando código ${progress.currentCode}` : ''}
                </p>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {step === 'result' && result && (
        <div className="space-y-4">
          <Alert
            className={
              result.failures.length === 0
                ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950'
                : 'border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950'
            }
          >
            {result.failures.length === 0 ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-amber-600" />
            )}
            <AlertTitle>
              Importação concluída — {result.created} criado(s), {result.updated} atualizado(s)
            </AlertTitle>
            <AlertDescription>
              {result.linksCreated} vínculo(s) de empresa criado(s) e {result.linksKept} já
              existente(s) mantido(s), para as empresas:{' '}
              {selectedEmpresas.map(empresasLabel).join(', ')}.
            </AlertDescription>
          </Alert>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-lg border p-3 text-center">
              <p className="text-2xl font-black text-emerald-700 dark:text-emerald-400">
                {result.created}
              </p>
              <p className="text-xs text-muted-foreground">Produtos criados</p>
            </div>
            <div className="rounded-lg border p-3 text-center">
              <p className="text-2xl font-black text-blue-700 dark:text-blue-400">
                {result.updated}
              </p>
              <p className="text-xs text-muted-foreground">Produtos atualizados</p>
            </div>
            <div className="rounded-lg border p-3 text-center">
              <p className="text-2xl font-black">{result.linksCreated}</p>
              <p className="text-xs text-muted-foreground">Vínculos criados</p>
            </div>
            <div className="rounded-lg border p-3 text-center">
              <p
                className={`text-2xl font-black ${result.failures.length > 0 ? 'text-red-700 dark:text-red-400' : ''}`}
              >
                {result.failures.length}
              </p>
              <p className="text-xs text-muted-foreground">Falhas</p>
            </div>
          </div>

          {result.failures.length > 0 && (
            <div className="max-h-52 overflow-y-auto rounded-lg border border-red-200 dark:border-red-900">
              <div className="divide-y dark:divide-red-950">
                {result.failures.map((f, idx) => (
                  <div key={idx} className="px-3 py-1.5 text-xs text-red-700 dark:text-red-400">
                    <span className="font-bold">Código {f.code}:</span> {f.message}
                  </div>
                ))}
              </div>
            </div>
          )}

          <Button variant="outline" onClick={handleClose}>
            Importar outro arquivo
          </Button>
        </div>
      )}
    </div>
  )
}
