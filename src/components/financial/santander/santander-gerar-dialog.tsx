import { useState } from 'react'
import { useToast } from '@/hooks/use-toast'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Loader2, Download, Landmark, Printer } from 'lucide-react'
import {
  gerarNomeArquivoRemessaSantander,
  getProximaSequenciaSantander,
  finalizarRemessaGeradaSantander,
  salvarBoletosGeradosSantander,
  type SantanderConfig,
  type SantanderRemessaDraft,
  type SantanderBoleto,
  type TituloRemessaSantander,
} from '@/services/santander'
import { generateSantanderCnab400, type SantanderTituloArquivo } from '@/lib/cnab/santander400'
import { buildBoletoSantander } from '@/lib/cnab/boleto-santander'
import { exportarBoletosSantanderPdf } from '@/lib/cnab/boleto-santander-pdf'
import { translatePbMessage } from '@/lib/pocketbase/translate'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  config: SantanderConfig
  draft: SantanderRemessaDraft | null
  titulos: TituloRemessaSantander[]
  /** Ids atualmente selecionados na tela (fonte da verdade da UI). */
  selectedIds: Set<string>
  /** Chamada após gerar: recebe os boletos salvos (pode ser [] se persistência falhou). */
  onGerada: (boletos: SantanderBoleto[]) => void
  /** Abre a impressão de boletos com os salvos (padrão Daycoval). */
  onImprimirBoletos?: (boletos: SantanderBoleto[]) => void
}

/** Modal Etapa 2 Santander: revisão + geração do arquivo CNAB400 + boletos. */
export function SantanderGerarDialog({
  open,
  onOpenChange,
  config,
  draft,
  titulos,
  selectedIds,
  onGerada,
  onImprimirBoletos,
}: Props) {
  const { toast } = useToast()
  const [gerando, setGerando] = useState(false)

  const selecionados = titulos.filter((t) => selectedIds.has(t.id))
  const total = selecionados.reduce((acc, t) => acc + (parseFloat(t.valor_atualizado) || 0), 0)

  const handleGerar = async () => {
    if (selecionados.length === 0) return
    setGerando(true)
    try {
      // 1. Sequência do dia (SAN{DDMM}{S}.TXT)
      const sigla = config.sigla_arquivo || 'SAN'
      const seqDia = await getProximaSequenciaSantander(sigla)
      const arquivoNome = gerarNomeArquivoRemessaSantander(sigla, seqDia)

      // 2. Geração do arquivo CNAB400 (header 0 + detalhes 1 + tipo 4 NF-e + trailer 9).
      // Cada título consome o Nosso Número sequencial a partir de nosso_numero_atual.
      const agora = new Date()
      const titulosArquivo: SantanderTituloArquivo[] = selecionados.map((t) => ({
        ...t,
        valor: t.valor_atualizado || t.valor_original,
        chave_nfe: t.chave_nfe || '',
      }))
      const arquivo = generateSantanderCnab400(config, titulosArquivo, seqDia, agora)

      // 3. Boletos (linha digitável + código de barras ITF) para impressão
      const boletosPayload = selecionados.map((t, i) => {
        const nn = arquivo.titulosComNossoNumero[i]?.nosso_numero || ''
        const boleto = buildBoletoSantander({
          config,
          numero_titulo: t.numero_titulo,
          data_vencimento: t.data_vencimento,
          valor: t.valor_atualizado || t.valor_original,
          nosso_numero: nn,
          sacado_nome: t.cliente,
        })
        return {
          empresa: config.empresa,
          empresa_nome: config.empresa_nome,
          remessa_id: draft?.id || '',
          titulo_id: t.id,
          numero_titulo: t.numero_titulo,
          cliente: t.cliente,
          cnpj_sacado: t.cnpj_sacado || '',
          nosso_numero: nn,
          nosso_numero_dv: boleto.nosso_numero_completo.split('-')[1] || '',
          linha_digitavel: boleto.linha_digitavel,
          codigo_barras: boleto.codigo_barras,
          valor: Number(t.valor_atualizado || t.valor_original) || 0,
          data_emissao: agora.toISOString().slice(0, 10),
          data_vencimento: t.data_vencimento,
          multa_percentual: config.multa_percentual,
          chave_nfe: t.chave_nfe || '',
          arquivo_nome: arquivoNome,
          status: 'emitido',
        } as Omit<SantanderBoleto, 'id'>
      })
      let boletosSalvos: SantanderBoleto[] = []
      try {
        boletosSalvos = await salvarBoletosGeradosSantander(boletosPayload)
      } catch {
        // persistência de boletos é best-effort: arquivo já está pronto
      }

      // 4. Persiste remessa como 'gerada' com arquivo/sequência/faixa
      if (draft?.id) {
        await finalizarRemessaGeradaSantander(draft.id, {
          arquivo_nome: arquivoNome,
          sequencia_dia: seqDia,
          nosso_numero_inicial_usado: arquivo.primeiroNossoNumero,
          nosso_numero_final_usado: arquivo.ultimoNossoNumero,
          gerada_por: config.empresa_nome || '',
          gerada_em: agora.toISOString(),
          conteudo_arquivo: arquivo.content,
        })
      }

      // 5. Download do arquivo SAN{DDMM}{S}.TXT
      const blob = new Blob([arquivo.content], { type: 'text/plain;charset=ISO-8859-1' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = arquivoNome
      a.click()
      URL.revokeObjectURL(url)

      toast({
        title: 'Remessa gerada',
        description: `Arquivo ${arquivoNome} (${arquivo.quantidadeTitulos} título(s), ${brlFmt(
          arquivo.valorTotal,
        )}) baixado. Nosso Número ${arquivo.primeiroNossoNumero}–${arquivo.ultimoNossoNumero}.`,
      })
      onGerada(boletosSalvos)
      onOpenChange(false)
      if (onImprimirBoletos && boletosSalvos.length > 0) {
        onImprimirBoletos(boletosSalvos)
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : err instanceof String ? String(err) : ''
      const mensagem = traduzirErroGeracao(err)
      console.error('[santander] falha ao gerar remessa:', err)
      toast({
        title: 'Erro ao gerar remessa',
        description: mensagem || 'Falha inesperada na geração.',
        variant: 'destructive',
      })
      if (raw && raw !== mensagem) {
        // Erros do PocketBase chegam com response em err.data — extrair campo a campo.
        const detalhes = extrairDetalhesPb(err)
        toast({
          title: 'Detalhe do erro',
          description: detalhes || raw,
          variant: 'destructive',
        })
      }
    } finally {
      setGerando(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Landmark className="h-5 w-5" />
            Gerar remessa CNAB400 — Banco Santander (033)
          </DialogTitle>
          <DialogDescription>
            Confira o resumo antes de gerar o arquivo e os boletos. Esta ação consome a faixa de
            Nosso Número e grava a remessa como <strong>gerada</strong>.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="text-muted-foreground">Títulos:</span>{' '}
              <Badge variant="secondary">{selecionados.length}</Badge>
            </div>
            <div>
              <span className="text-muted-foreground">Total:</span>{' '}
              <span className="font-bold text-emerald-700">{brlFmt(total)}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Cedente:</span> {config.convenio}
            </div>
            <div>
              <span className="text-muted-foreground">Cód. transmissão:</span>{' '}
              {config.codigo_transmissao}
            </div>
            <div>
              <span className="text-muted-foreground">Carteira:</span> {config.carteira}
            </div>
            <div>
              <span className="text-muted-foreground">Multa:</span> {config.multa_percentual}%
            </div>
          </div>
          <div className="rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
            Será gerado o arquivo <strong>CNAB400</strong> (header tipo 0, detalhes tipo 1,
            registros tipo 4 de NF-e e trailer tipo 9), nome no padrão{' '}
            <code>SAN{`{DDMM}{S}`}.TXT</code>. Carteira <strong>{config.carteira}</strong> (Rápida
            com Registro); juros de mora e protesto fixados pelo gerente (ZEROS no arquivo).
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={gerando}>
            Cancelar
          </Button>
          <Button onClick={handleGerar} disabled={gerando || selecionados.length === 0}>
            {gerando ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Download className="mr-2 h-4 w-4" />
            )}
            Gerar arquivo e boletos
          </Button>
        </DialogFooter>
        {onImprimirBoletos && (
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <Printer className="h-3 w-3" /> Após gerar, os boletos ficam disponíveis para impressão.
          </p>
        )}
      </DialogContent>
    </Dialog>
  )
}

function brlFmt(v: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
    Number.isFinite(v) ? v : 0,
  )
}

/** Traduz a mensagem crua (PocketBase em inglês) e enriquece erros de geração. */
function traduzirErroGeracao(err: unknown): string {
  const raw = err instanceof Error ? err.message : err instanceof String ? String(err) : ''
  const traduzida = translatePbMessage(raw)
  const det = extrairDetalhesPb(err)
  return [traduzida, det].filter(Boolean).join(' — ')
}

/** Extrai mensagem de validação de err.data.response (clientexception do pb). */
function extrairDetalhesPb(err: unknown): string {
  if (!err || typeof err !== 'object') return ''
  const data = (err as { data?: { response?: Record<string, unknown> | string } }).data
  if (!data?.response) return ''
  if (typeof data.response === 'string') return translatePbMessage(data.response)
  const parts: string[] = []
  for (const [campo, valor] of Object.entries(data.response)) {
    if (Array.isArray(valor)) parts.push(`${campo}: ${valor.join(', ')}`)
    else if (valor) parts.push(`${campo}: ${String(valor)}`)
  }
  return parts.join('; ')
}

export default SantanderGerarDialog
