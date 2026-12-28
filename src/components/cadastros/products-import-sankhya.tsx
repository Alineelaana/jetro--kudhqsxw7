import { useEffect, useMemo, useRef, useState } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Info,
  Loader2,
  Upload,
  XCircle,
} from 'lucide-react'
import { toast } from '@/hooks/use-toast'
import {
  downloadSankhyaTemplate,
  importSankhyaProducts,
  listGranRomanoEmpresas,
  parseSankhyaWorkbook,
  type EmpresaOption,
  type ImportProgress,
  type ImportResult,
  type ParsedSankhyaRow,
  type ParsedSankhyaWorkbook,
} from '@/services/products-import-service'

type Step = 'select' | 'preview' | 'importing' | 'result'

/** Colunas exibidas na prévia linha a linha (nomes técnicos Sankhya). */
const PREVIEW_COLUMNS: { field: string; label: string }[] = [
  { field: 'CODPROD', label: 'Código' },
  { field: 'DESCRPROD', label: 'Descrição' },
  { field: 'ATIVO', label: 'Ativo' },
  { field: 'MARCA', label: 'Marca' },
  { field: 'NCM', label: 'NCM' },
  { field: 'CODVOL', label: 'Un.' },
  { field: 'QTDEMB', label: 'Qtd Emb.' },
  { field: 'EAN_UNIDADE', label: 'EAN unidade' },
  { field: 'GRUPOICMS', label: 'Gr. ICMS' },
  { field: 'MARGLUCRO', label: 'Margem %' },
]

const MAX_PREVIEW_ROWS = 50

/**
 * Fluxo de importação da PLANILHA TÉCNICA Sankhya: 1ª aba com colunas técnicas
 * (CODPROD, DESCRPROD, ATIVO, MARCA...), chave de idempotência CODPROD, gabarito
 * para download e gravação pass-through na coleção products.
 */
export function ProductsImportSankhyaFlow({ onBack }: { onBack?: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [step, setStep] = useState<Step>('select')
  const [fileName, setFileName] = useState('')
  const [parsed, setParsed] = useState<ParsedSankhyaWorkbook | null>(null)
  const [rows, setRows] = useState<ParsedSankhyaRow[]>([])
  const [empresas, setEmpresas] = useState<EmpresaOption[]>([])
  const [selectedEmpresas, setSelectedEmpresas] = useState<string[]>([])
  const [result, setResult] = useState<ImportResult | null>(null)
  const [progress, setProgress] = useState<ImportProgress | null>(null)
  const [readingFile, setReadingFile] = useState(false)
  const [downloadingTemplate, setDownloadingTemplate] = useState(false)

  useEffect(() => {
    listGranRomanoEmpresas()
      .then((list) => {
        setEmpresas(list)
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
  const previewRows = useMemo(() => rows.slice(0, MAX_PREVIEW_ROWS), [rows])
  const errorReasons = useMemo(() => {
    const counts = new Map<string, number>()
    for (const row of errorRows) {
      for (const reason of row.errors) counts.set(reason, (counts.get(reason) ?? 0) + 1)
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1])
  }, [errorRows])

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

  const handleFile = async (file: File) => {
    if (!/\.(xlsx|xlsm|xls|csv)$/i.test(file.name)) {
      toast({
        title: 'Formato inválido',
        description:
          'Selecione um arquivo Excel (.xlsx) ou CSV — planilha técnica com cabeçalhos Sankhya (CODPROD, DESCRPROD...).',
        variant: 'destructive',
      })
      return
    }
    setFileName(file.name)
    setReadingFile(true)
    setResult(null)
    try {
      const workbook = await parseSankhyaWorkbook(file)
      if (workbook.rows.length === 0) {
        toast({
          title: 'Planilha sem linhas de dados',
          description:
            'O cabeçalho foi lido, mas nenhuma linha de produto foi encontrada abaixo dele. Confira o arquivo.',
          variant: 'destructive',
        })
        setReadingFile(false)
        return
      }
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

  const handleDownloadTemplate = async () => {
    setDownloadingTemplate(true)
    try {
      await downloadSankhyaTemplate()
    } catch (err) {
      toast({
        title: 'Erro ao gerar o gabarito',
        description: err instanceof Error ? err.message : 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setDownloadingTemplate(false)
    }
  }

  const handleConfirmImport = async () => {
    if (validRows.length === 0 || selectedEmpresas.length === 0) return
    setStep('importing')
    setProgress(null)
    try {
      const res = await importSankhyaProducts({
        rows: validRows,
        empresaIds: selectedEmpresas,
        onProgress: (p) => setProgress(p),
      })
      setResult(res)
      setStep('result')
      toast({
        title: 'Importação concluída',
        description: `${res.created} produto(s) criado(s), ${res.updated} atualizado(s).`,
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
      <input
        ref={fileRef}
        type="file"
        accept=".xlsx,.xlsm,.xls,.csv"
        className="hidden"
        aria-label="Selecionar planilha técnica Sankhya de produtos"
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
                <Upload className="h-4 w-4" /> Anexar planilha técnica Sankhya
              </CardTitle>
              <CardDescription>
                Planilha .xlsx/.csv com os cabeçalhos técnicos Sankhya na 1ª aba (CODPROD,
                DESCRPROD, ATIVO, MARCA, NCM...). A leitura acontece no navegador — nada é gravado
                antes da sua confirmação na prévia.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button
                className="w-full font-bold"
                onClick={() => fileRef.current?.click()}
                disabled={readingFile}
              >
                {readingFile ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Lendo planilha...
                  </>
                ) : (
                  <>
                    <FileSpreadsheet className="mr-2 h-4 w-4" /> Selecionar planilha (.xlsx ou .csv)
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onClick={handleDownloadTemplate}
                disabled={downloadingTemplate}
              >
                {downloadingTemplate ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Gerando gabarito...
                  </>
                ) : (
                  <>
                    <Download className="mr-2 h-4 w-4" /> Baixar gabarito/modelo (.xlsx)
                  </>
                )}
              </Button>
              <p className="text-xs text-muted-foreground">
                O gabarito traz todos os cabeçalhos técnicos válidos na ordem canônica do cadastro —
                use-o como base para montar as cargas por fornecedor.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Info className="h-4 w-4" /> Como funciona
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p>1. Anexe o XLSX/CSV (1ª aba, colunas técnicas Sankhya) ou baixe o gabarito.</p>
              <p>2. Confira a prévia: colunas reconhecidas, não mapeadas e erros por linha.</p>
              <p>3. Confirme: grava na coleção products, vinculado às empresas selecionadas.</p>
              <p>4. CODPROD já existente = atualização (campos em branco não apagam valores).</p>
            </CardContent>
          </Card>
        </div>
      )}

      {step === 'preview' && parsed && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-lg border p-3 text-center">
              <p className="text-2xl font-black">{rows.length}</p>
              <p className="text-xs font-semibold text-muted-foreground">Linhas de produtos</p>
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
            <div className="rounded-lg border p-3 text-center">
              <p className="text-2xl font-black">{parsed.mappedHeaders.length}</p>
              <p className="text-xs font-semibold text-muted-foreground">Colunas reconhecidas</p>
            </div>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Planilha: {fileName} — aba "{parsed.sheetName}"
              </CardTitle>
              <CardDescription>
                Cabeçalho detectado na linha {parsed.headerRowIndex}. Colunas reconhecidas gravam os
                campos Sankhya de mesmo nome na coleção products; colunas não reconhecidas são
                apenas reportadas.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex flex-wrap gap-1.5">
                {parsed.mappedHeaders.map(({ header, field }) => (
                  <Badge key={header} variant="secondary" className="text-[11px]">
                    {header} → {field}
                  </Badge>
                ))}
              </div>
              {parsed.unmappedHeaders.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">
                    {parsed.unmappedHeaders.length} coluna(s) não mapeada(s)
                  </span>{' '}
                  (não gravadas): {parsed.unmappedHeaders.slice(0, 15).join(', ')}
                  {parsed.unmappedHeaders.length > 15
                    ? ` — e mais ${parsed.unmappedHeaders.length - 15}`
                    : ''}
                </p>
              )}
              {parsed.nonImportableHeaders.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">
                    Coluna(s) não importável(is):
                  </span>{' '}
                  {parsed.nonImportableHeaders.map((c) => `${c.header} (${c.reason})`).join('; ')}
                </p>
              )}
              {parsed.skippedRows.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  {parsed.skippedRows.length} linha(s) em branco ignorada(s).
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Empresas de destino</CardTitle>
              <CardDescription>
                O produto é gravado na coleção products e vinculado às empresas selecionadas
                (product_company_links).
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
                      htmlFor={`sankhya-empresa-${empresa.id}`}
                      className="flex cursor-pointer items-start gap-2 rounded-lg border p-3 hover:bg-muted/50"
                    >
                      <Checkbox
                        id={`sankhya-empresa-${empresa.id}`}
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

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Prévia da importação (primeiras {Math.min(MAX_PREVIEW_ROWS, rows.length)} linhas)
              </CardTitle>
              <CardDescription>
                Linhas com erro NÃO são gravadas — corrija a planilha e reenvie antes de confirmar.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {errorRows.length > 0 && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle>Motivos dos erros ({errorRows.length} linha(s))</AlertTitle>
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
                      <th className="px-2 py-2 text-left font-semibold">Motivo do erro</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.map((row) => {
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
                            {hasError ? (
                              <XCircle className="h-4 w-4 text-red-600" aria-label="Com erro" />
                            ) : (
                              <CheckCircle2
                                className="h-4 w-4 text-emerald-600"
                                aria-label="Válida"
                              />
                            )}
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
                              <span className="text-muted-foreground">OK</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              {rows.length > MAX_PREVIEW_ROWS && (
                <p className="text-xs text-muted-foreground">
                  Mostrando as primeiras {MAX_PREVIEW_ROWS} de {rows.length} linhas — todas serão
                  importadas.
                </p>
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
                  {progress.currentCode ? `Gravando CODPROD ${progress.currentCode}` : ''}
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
                    <span className="font-bold">CODPROD {f.code}:</span> {f.message}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button variant="outline" onClick={reset}>
              Importar outro arquivo
            </Button>
            {onBack && (
              <Button variant="ghost" onClick={onBack}>
                Voltar à escolha de padrão
              </Button>
            )}
          </div>
        </div>
      )}

      {step === 'select' && onBack && (
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Voltar à escolha de padrão
        </Button>
      )}
    </div>
  )
}
