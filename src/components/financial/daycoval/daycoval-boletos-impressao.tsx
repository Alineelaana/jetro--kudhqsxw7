import { useState, useEffect, useMemo } from 'react'
import { Printer, X, Landmark, FileDown, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/use-toast'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import type { DaycovalBoleto, DaycovalConfig } from '@/services/daycoval'
import { buildBoletoDaycoval, itfSvg, type BoletoDaycoval } from '@/lib/cnab/boleto-daycoval'
import { exportarBoletosDiaPdf, sequenciaFromArquivoNome } from '@/lib/cnab/boleto-daycoval-pdf'
import { DAYCOVAL_BANCO_CODIGO } from '@/services/daycoval'

interface Props {
  boletos: DaycovalBoleto[]
  config: DaycovalConfig
  onClose: () => void
}

function brl(n: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n)
}

function formatCnpj(v: string): string {
  const d = (v || '').replace(/\D/g, '')
  if (d.length !== 14) return v || '—'
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`
}

function dateBR(iso: string): string {
  const p = (iso || '').slice(0, 10).split('-')
  return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : iso || '—'
}

/**
 * Impressão de boletos Daycoval (Etapa 3): linha digitável, código de barras
 * ITF e layout fiel ao modelo do banco (cedente, agência/conta, vencimento,
 * valor, multa, NF-e referenciada).
 */
export function DaycovalBoletosImpressao({ boletos, config, onClose }: Props) {
  const { toast } = useToast()
  const [idx, setIdx] = useState(0)
  const [exportando, setExportando] = useState(false)

  useEffect(() => {
    setIdx(0)
  }, [boletos])

  // Recalcula linha digitável / código de barras a partir da config + Nosso Número
  const computed: Array<BoletoDaycoval> = useMemo(
    () =>
      boletos.map((b) =>
        buildBoletoDaycoval({
          config,
          numero_titulo: b.numero_titulo,
          data_vencimento: b.data_vencimento,
          valor: b.valor,
          nosso_numero: b.nosso_numero,
          sacado_nome: b.cliente,
          sacado_cnpj: b.cnpj_sacado,
        }),
      ),
    [boletos, config],
  )

  const boleto = boletos[idx]
  const calc = computed[idx]

  if (!boleto || !calc) return null

  /** Exporta TODOS os boletos da remessa em um único PDF (um por página A4). */
  const handleExportarPdf = async () => {
    setExportando(true)
    try {
      const nome = await exportarBoletosDiaPdf(
        boletos,
        config,
        sequenciaFromArquivoNome(boleto.arquivo_nome),
      )
      toast({
        title: 'PDF exportado',
        description: `${nome} — ${boletos.length} boleto(s), um por página.`,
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

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90dvh] overflow-y-auto print:max-w-none print:max-h-none print:border-0">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Landmark className="h-5 w-5" />
            Boletos Daycoval — {boletos.length} título(s) gerado(s)
          </DialogTitle>
          <DialogDescription>
            Modelo Daycoval: linha digitável, código de barras e dados do cedente. Use "Exportar PDF
            único" (um boleto por página A4, arquivo BOLETOS_DAY&#123;DDMM&#125;&#123;S&#125;.PDF)
            ou "Imprimir" (Ctrl+P) para gerar o PDF e entregar ao cliente.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-between gap-2 print:hidden">
          <div className="flex items-center gap-2 text-sm">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIdx((i) => Math.max(0, i - 1))}
              disabled={idx === 0}
            >
              ‹ Anterior
            </Button>
            <span>
              Boleto {idx + 1} de {boletos.length}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIdx((i) => Math.min(boletos.length - 1, i + 1))}
              disabled={idx === boletos.length - 1}
            >
              Próximo ›
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={handleExportarPdf}
              disabled={exportando}
              aria-label="Exportar todos os boletos em um único PDF"
            >
              {exportando ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <FileDown className="mr-2 h-4 w-4" />
              )}
              Exportar PDF único
            </Button>
            <Button size="sm" onClick={() => window.print()}>
              <Printer className="mr-2 h-4 w-4" />
              Imprimir
            </Button>
            <Button variant="ghost" size="sm" onClick={onClose} aria-label="Fechar impressão">
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Recibo do sacado — layout modelo Daycoval */}
        <div className="rounded-lg border-2 border-black bg-white p-4 text-black print:rounded-none print:border-0 print:p-0">
          {/* faixa superior — banco + linha digitável */}
          <div className="flex items-stretch border-b-2 border-black">
            <div className="flex w-52 items-center justify-center border-r-2 border-black">
              <div className="text-center">
                <div className="text-2xl font-black italic tracking-tight">Daycoval</div>
                <div className="text-xs font-semibold">{DAYCOVAL_BANCO_CODIGO}-7</div>
              </div>
            </div>
            <div className="flex flex-1 items-center justify-end px-3">
              <span className="font-mono text-sm font-semibold tracking-wide">
                {calc.linha_digitavel}
              </span>
            </div>
          </div>

          {/* código de barras */}
          <div className="flex items-center justify-between gap-4 py-2">
            <div
              className="min-w-0 flex-1"
              aria-label={`Código de barras do título ${boleto.numero_titulo}`}
              dangerouslySetInnerHTML={{ __html: itfSvg(calc.codigo_barras, 48) }}
            />
            <div className="text-right">
              <div className="text-[9px] uppercase text-gray-500">Valor do documento</div>
              <div className="text-base font-bold">{brl(boleto.valor)}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
            <Field label="Cedente" value={config.empresa_nome} />
            <Field label="CNPJ do cedente" value={formatCnpj('33516806000196')} />
            <Field
              label="Agência / Conta"
              value={`${config.agencia}-${config.agencia_dv} / ${config.conta}-${config.conta_dv}`}
            />
            <Field label="Carteira" value={config.carteira} />
            <Field label="Sacado" value={`${boleto.cliente} — ${formatCnpj(boleto.cnpj_sacado)}`} />
            <Field label="Nosso Número" value={calc.nosso_numero_completo} />
            <div className="grid grid-cols-3 gap-2">
              <Field label="N. do documento" value={boleto.numero_titulo} />
              <Field label="Data documento" value={dateBR(boleto.data_emissao)} />
              <Field label="Vencimento" value={dateBR(boleto.data_vencimento)} />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Espécie" value="R$" />
              <Field label="Operação" value={config.operacao} />
              <Field label="Convênio" value={config.convenio} />
            </div>
          </div>

          <div className="mt-2 border-t border-dashed border-gray-400 pt-2">
            <Field
              label="Instruções"
              value={`Após o vencimento cobrar multa de ${config.multa_percentual}%. Chave NF-e: ${boleto.chave_nfe || '—'}`}
            />
          </div>

          <div className="mt-2 border-t-2 border-black pt-1">
            <p className="text-[10px] text-gray-600">
              Recibo do Sacado · Banco {DAYCOVAL_BANCO_CODIGO} · Operação {config.operacao} ·
              Convênio {config.convenio}
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <div className="text-[9px] uppercase tracking-wide text-gray-500">{label}</div>
      <div className="truncate text-xs font-semibold text-black">{value || '—'}</div>
    </div>
  )
}
