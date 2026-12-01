import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import { Loader2, Landmark, Save, Info, ShieldCheck, Lock } from 'lucide-react'
import {
  getDaycovalConfig,
  saveDaycovalConfig,
  type DaycovalConfig,
  DAYCOVAL_BANCO_CODIGO,
  DAYCOVAL_BANCO_NOME,
} from '@/services/daycoval'

const FIELD_SPAN = 'grid gap-1.5'

export function ScreenDaycovalConfig() {
  const { toast } = useToast()
  const [configId, setConfigId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    convenio: '',
    agencia: '',
    agencia_dv: '',
    carteira: '',
    conta: '',
    conta_dv: '',
    operacao: '',
    codigo_cedente: '',
    codigo_emissao_boleto: '6',
    multa_percentual: '2',
    nosso_numero_inicial: '',
    nosso_numero_final: '',
    nosso_numero_atual: '',
    zeros_juros_protesto: true,
    sigla_arquivo: 'DAY',
    ativo: true,
  })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const cfg = await getDaycovalConfig()
      if (cfg) {
        setConfigId(cfg.id)
        setForm({
          convenio: cfg.convenio || '',
          agencia: cfg.agencia || '',
          agencia_dv: cfg.agencia_dv || '',
          carteira: cfg.carteira || '',
          conta: cfg.conta || '',
          conta_dv: cfg.conta_dv || '',
          operacao: cfg.operacao || '',
          codigo_cedente: cfg.codigo_cedente || '',
          codigo_emissao_boleto: String(cfg.codigo_emissao_boleto ?? '6'),
          multa_percentual: String(cfg.multa_percentual ?? '2'),
          nosso_numero_inicial: cfg.nosso_numero_inicial || '',
          nosso_numero_final: cfg.nosso_numero_final || '',
          nosso_numero_atual: cfg.nosso_numero_atual || '',
          zeros_juros_protesto: cfg.zeros_juros_protesto !== false,
          sigla_arquivo: cfg.sigla_arquivo || 'DAY',
          ativo: cfg.ativo !== false,
        })
      }
    } catch {
      toast({
        title: 'Erro ao carregar configuração',
        description: 'Não foi possível ler a configuração Daycoval desta empresa.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    load()
  }, [load])

  const handleSave = async () => {
    if (!form.convenio.trim() || !form.codigo_cedente.trim()) {
      toast({
        title: 'Campos obrigatórios',
        description: 'Informe ao menos o Convênio e o Código do Cedente.',
        variant: 'destructive',
      })
      return
    }
    setSaving(true)
    try {
      const payload: Partial<DaycovalConfig> = {
        convenio: form.convenio.trim(),
        agencia: form.agencia.trim(),
        agencia_dv: form.agencia_dv.trim(),
        carteira: form.carteira.trim(),
        conta: form.conta.trim(),
        conta_dv: form.conta_dv.trim(),
        operacao: form.operacao.trim(),
        codigo_cedente: form.codigo_cedente.trim(),
        codigo_emissao_boleto: Number(form.codigo_emissao_boleto) || 6,
        multa_percentual: Number(form.multa_percentual) || 0,
        nosso_numero_inicial: form.nosso_numero_inicial.trim(),
        nosso_numero_final: form.nosso_numero_final.trim(),
        nosso_numero_atual: form.nosso_numero_atual.trim(),
        zeros_juros_protesto: form.zeros_juros_protesto,
        sigla_arquivo: form.sigla_arquivo.trim() || 'DAY',
        ativo: form.ativo,
      }
      const saved = await saveDaycovalConfig(payload, configId || undefined)
      setConfigId(saved.id)
      toast({
        title: 'Configuração salva',
        description: `Os dados do Banco Daycoval (${DAYCOVAL_BANCO_CODIGO}) foram gravados para esta empresa.`,
      })
    } catch (err) {
      toast({
        title: 'Erro ao salvar',
        description:
          err instanceof Error ? err.message : 'Não foi possível salvar a configuração Daycoval.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const set = (field: keyof typeof form, value: string | boolean) =>
    setForm((prev) => ({ ...prev, [field]: value }))

  if (loading) {
    return (
      <div className="space-y-4 p-6">
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }

  return (
    <div className="space-y-4 p-6" data-screen="daycoval-config">
      {/* Cabeçalho */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold">
            <Landmark className="h-5 w-5" />
            Remessa de Boletos — Banco Daycoval ({DAYCOVAL_BANCO_CODIGO})
          </h1>
          <p className="text-sm text-muted-foreground">
            Configuração do convênio de cobrança desta empresa com o Banco Daycoval. Estes dados são
            usados na geração da remessa CNAB400 e dos boletos (Etapa 2).
          </p>
        </div>
        <Button onClick={handleSave} disabled={saving} className="shrink-0">
          {saving ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Save className="mr-2 h-4 w-4" />
          )}
          Salvar configuração
        </Button>
      </div>

      {/* Convênio / Cedente */}
      <Card>
        <CardHeader>
          <CardTitle>Convênio e Cedente</CardTitle>
          <CardDescription>
            Dados do convênio de cobrança informados pelo banco (e-mail oficial Daycoval).
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className={FIELD_SPAN}>
            <Label htmlFor="dv-convenio">Código da Empresa / Convênio</Label>
            <Input
              id="dv-convenio"
              value={form.convenio}
              onChange={(e) => set('convenio', e.target.value)}
              placeholder="190600910432100"
              inputMode="numeric"
              maxLength={20}
            />
          </div>
          <div className={FIELD_SPAN}>
            <Label htmlFor="dv-cedente">Código do Cedente</Label>
            <Input
              id="dv-cedente"
              value={form.codigo_cedente}
              onChange={(e) => set('codigo_cedente', e.target.value)}
              placeholder="9104321"
              inputMode="numeric"
            />
          </div>
          <div className={FIELD_SPAN}>
            <Label htmlFor="dv-operacao">Operação</Label>
            <Input
              id="dv-operacao"
              value={form.operacao}
              onChange={(e) => set('operacao', e.target.value)}
              placeholder="2149404"
              inputMode="numeric"
            />
          </div>
          <div className={FIELD_SPAN}>
            <Label htmlFor="dv-carteira">Carteira</Label>
            <Input
              id="dv-carteira"
              value={form.carteira}
              onChange={(e) => set('carteira', e.target.value)}
              placeholder="121"
              inputMode="numeric"
            />
          </div>
          <div className={FIELD_SPAN}>
            <Label htmlFor="dv-agencia">Agência</Label>
            <Input
              id="dv-agencia"
              value={form.agencia}
              onChange={(e) => set('agencia', e.target.value)}
              placeholder="0001"
              inputMode="numeric"
            />
          </div>
          <div className={FIELD_SPAN}>
            <Label htmlFor="dv-agencia-dv">Dígito da Agência</Label>
            <Input
              id="dv-agencia-dv"
              value={form.agencia_dv}
              onChange={(e) => set('agencia_dv', e.target.value)}
              placeholder="9"
              maxLength={2}
            />
          </div>
          <div className={FIELD_SPAN}>
            <Label htmlFor="dv-conta">Conta Corrente</Label>
            <Input
              id="dv-conta"
              value={form.conta}
              onChange={(e) => set('conta', e.target.value)}
              placeholder="1520982"
              inputMode="numeric"
            />
          </div>
          <div className={FIELD_SPAN}>
            <Label htmlFor="dv-conta-dv">Dígito da Conta</Label>
            <Input
              id="dv-conta-dv"
              value={form.conta_dv}
              onChange={(e) => set('conta_dv', e.target.value)}
              placeholder="4"
              maxLength={2}
            />
          </div>
          <div className={FIELD_SPAN}>
            <Label htmlFor="dv-emissao">Código de Emissão de Boleto (pos. 108)</Label>
            <Input
              id="dv-emissao"
              value={form.codigo_emissao_boleto}
              onChange={(e) => set('codigo_emissao_boleto', e.target.value)}
              inputMode="numeric"
            />
          </div>
        </CardContent>
      </Card>

      {/* Nosso Número / Arquivo */}
      <Card>
        <CardHeader>
          <CardTitle>Nosso Número e Arquivo de Remessa</CardTitle>
          <CardDescription>
            Faixa de testes e padrão de nome do arquivo. O contador é incrementado a cada título
            enviado na geração (Etapa 2).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className={FIELD_SPAN}>
              <Label htmlFor="dv-nn-inicial">Nosso Número — Inicial da faixa</Label>
              <Input
                id="dv-nn-inicial"
                value={form.nosso_numero_inicial}
                onChange={(e) => set('nosso_numero_inicial', e.target.value)}
                placeholder="00001001"
                inputMode="numeric"
              />
            </div>
            <div className={FIELD_SPAN}>
              <Label htmlFor="dv-nn-final">Nosso Número — Final da faixa</Label>
              <Input
                id="dv-nn-final"
                value={form.nosso_numero_final}
                onChange={(e) => set('nosso_numero_final', e.target.value)}
                placeholder="00001050"
                inputMode="numeric"
              />
            </div>
            <div className={FIELD_SPAN}>
              <Label htmlFor="dv-nn-atual">Nosso Número — Contador atual</Label>
              <Input
                id="dv-nn-atual"
                value={form.nosso_numero_atual}
                onChange={(e) => set('nosso_numero_atual', e.target.value)}
                placeholder="00001001"
                inputMode="numeric"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className={FIELD_SPAN}>
              <Label htmlFor="dv-sigla">Sigla do arquivo</Label>
              <Input
                id="dv-sigla"
                value={form.sigla_arquivo}
                onChange={(e) => set('sigla_arquivo', e.target.value)}
                placeholder="DAY"
                maxLength={10}
              />
            </div>
            <div className="flex items-end pb-1 text-xs text-muted-foreground">
              Padrão do nome do arquivo:{' '}
              <code className="mx-1 font-mono">{'{sigla}DDMM{S}.TXT'}</code>— ex.: DAY18111.TXT
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Regras bancárias */}
      <Card>
        <CardHeader>
          <CardTitle>Regras dos títulos</CardTitle>
          <CardDescription>
            Condições padrão aplicadas a todos os títulos da remessa.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className={FIELD_SPAN}>
              <Label htmlFor="dv-multa">Multa padrão (%)</Label>
              <Input
                id="dv-multa"
                value={form.multa_percentual}
                onChange={(e) => set('multa_percentual', e.target.value)}
                inputMode="decimal"
              />
            </div>
            <div className="flex items-end gap-2 pb-1">
              <Switch
                id="dv-zeros"
                checked={form.zeros_juros_protesto}
                onCheckedChange={(v) => set('zeros_juros_protesto', v)}
              />
              <Label htmlFor="dv-zeros" className="font-normal">
                Juros de mora (pos. 161–173) e prazo de protesto (pos. 392–393) ZERADOS no arquivo
              </Label>
            </div>
          </div>
          <Separator />
          <div className="flex items-end gap-2">
            <Switch id="dv-ativo" checked={form.ativo} onCheckedChange={(v) => set('ativo', v)} />
            <Label htmlFor="dv-ativo" className="font-normal">
              Convênio ativo (habilita a remessa desta empresa)
            </Label>
          </div>
        </CardContent>
      </Card>

      {/* Nota institucional */}
      <div className="flex items-start gap-2 rounded-lg border bg-muted/40 p-4 text-xs text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          Estes dados valem <strong>somente para a empresa ativa</strong> (multitenancy): outras
          empresas do sistema não veem nem herdam esta configuração. Juros e protesto estão zerados
          por regra fixada pelo gerente no banco — não alterar sem orientação dele.
        </p>
        <Info className="ml-auto mt-0.5 h-4 w-4 shrink-0 opacity-60" />
      </div>

      {/* Estado vazio: primeira configuração */}
      {!configId && (
        <div className="flex items-start gap-2 rounded-lg border border-dashed p-4 text-xs text-muted-foreground">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Nenhuma configuração Daycoval existe ainda para esta empresa — preencha o formulário e
            salve para criar o convênio.
          </p>
        </div>
      )}
    </div>
  )
}

export default ScreenDaycovalConfig
