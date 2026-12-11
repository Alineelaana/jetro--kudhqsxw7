import React, { useState, useEffect, useCallback } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import { Loader2, Landmark, Save, Info, ShieldCheck, Lock } from 'lucide-react'
import {
  getSantanderConfig,
  saveSantanderConfig,
  type SantanderConfig,
  SANTANDER_BANCO_CODIGO,
  SANTANDER_BANCO_NOME,
} from '@/services/santander'

const FIELD_SPAN = 'grid gap-1.5'

export function ScreenSantanderConfig() {
  const { toast } = useToast()
  const [configId, setConfigId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    convenio: '',
    codigo_transmissao: '',
    complemento: '',
    agencia: '',
    agencia_dv: '',
    carteira: '',
    carteira_alternativa: '',
    conta: '',
    conta_dv: '',
    codigo_emissao_boleto: '101',
    multa_percentual: '0',
    nosso_numero_inicial: '',
    nosso_numero_final: '',
    nosso_numero_atual: '',
    sigla_arquivo: 'SAN',
    observacoes: '',
    ativo: true,
  })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const cfg = await getSantanderConfig()
      if (cfg) {
        setConfigId(cfg.id)
        setForm({
          convenio: cfg.convenio || '',
          codigo_transmissao: cfg.codigo_transmissao || '',
          complemento: cfg.complemento || '',
          agencia: cfg.agencia || '',
          agencia_dv: cfg.agencia_dv || '',
          carteira: cfg.carteira || '',
          carteira_alternativa: cfg.carteira_alternativa || '',
          conta: cfg.conta || '',
          conta_dv: cfg.conta_dv || '',
          codigo_emissao_boleto: String(cfg.codigo_emissao_boleto ?? '101'),
          multa_percentual: String(cfg.multa_percentual ?? '0'),
          nosso_numero_inicial: cfg.nosso_numero_inicial || '',
          nosso_numero_final: cfg.nosso_numero_final || '',
          nosso_numero_atual: cfg.nosso_numero_atual || '',
          sigla_arquivo: cfg.sigla_arquivo || 'SAN',
          observacoes: cfg.observacoes || '',
          ativo: cfg.ativo !== false,
        })
      }
    } catch {
      toast({
        title: 'Erro ao carregar configuração',
        description: 'Não foi possível ler a configuração Santander desta empresa.',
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
    if (!form.convenio.trim() || !form.codigo_transmissao.trim()) {
      toast({
        title: 'Campos obrigatórios',
        description: 'Informe ao menos o Cedente/Convênio e o Código de Transmissão.',
        variant: 'destructive',
      })
      return
    }
    setSaving(true)
    try {
      const payload: Partial<SantanderConfig> = {
        convenio: form.convenio.trim(),
        codigo_transmissao: form.codigo_transmissao.trim(),
        complemento: form.complemento.trim(),
        agencia: form.agencia.trim(),
        agencia_dv: form.agencia_dv.trim(),
        carteira: form.carteira.trim(),
        carteira_alternativa: form.carteira_alternativa.trim(),
        conta: form.conta.trim(),
        conta_dv: form.conta_dv.trim(),
        codigo_emissao_boleto: Number(form.codigo_emissao_boleto) || 101,
        multa_percentual: Number(form.multa_percentual) || 0,
        nosso_numero_inicial: form.nosso_numero_inicial.trim(),
        nosso_numero_final: form.nosso_numero_final.trim(),
        nosso_numero_atual: form.nosso_numero_atual.trim(),
        sigla_arquivo: form.sigla_arquivo.trim() || 'SAN',
        observacoes: form.observacoes.trim(),
        ativo: form.ativo,
      }
      const saved = await saveSantanderConfig(payload, configId || undefined)
      setConfigId(saved.id)
      toast({
        title: 'Configuração salva',
        description: `Os dados do ${SANTANDER_BANCO_NOME} (${SANTANDER_BANCO_CODIGO}) foram gravados para esta empresa.`,
      })
    } catch (err) {
      toast({
        title: 'Erro ao salvar',
        description:
          err instanceof Error ? err.message : 'Não foi possível salvar a configuração Santander.',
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
    <div className="space-y-4 p-6" data-screen="santander-config">
      {/* Cabeçalho */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold">
            <Landmark className="h-5 w-5" />
            Remessa de Boletos — Banco Santander ({SANTANDER_BANCO_CODIGO})
          </h1>
          <p className="text-sm text-muted-foreground">
            Configuração do convênio de cobrança desta empresa com o Banco Santander. Estes dados
            são usados na geração da remessa CNAB400 e dos boletos (Etapa 2).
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
            Dados do convênio de cobrança informados pelo banco (e-mail oficial Santander —
            onboarding cash).
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className={FIELD_SPAN}>
            <Label htmlFor="sd-convenio">Cedente / Convênio</Label>
            <Input
              id="sd-convenio"
              value={form.convenio}
              onChange={(e) => set('convenio', e.target.value)}
              placeholder="0661363"
              inputMode="numeric"
              maxLength={20}
            />
          </div>
          <div className={FIELD_SPAN}>
            <Label htmlFor="sd-transmissao">Código de Transmissão (CNAB 400)</Label>
            <Input
              id="sd-transmissao"
              value={form.codigo_transmissao}
              onChange={(e) => set('codigo_transmissao', e.target.value)}
              placeholder="400 30360066136301300701"
              maxLength={40}
            />
          </div>
          <div className={FIELD_SPAN}>
            <Label htmlFor="sd-complemento">Complemento 400</Label>
            <Input
              id="sd-complemento"
              value={form.complemento}
              onChange={(e) => set('complemento', e.target.value)}
              placeholder="11"
              maxLength={10}
            />
          </div>
          <div className={FIELD_SPAN}>
            <Label htmlFor="sd-carteira">Carteira</Label>
            <Input
              id="sd-carteira"
              value={form.carteira}
              onChange={(e) => set('carteira', e.target.value)}
              placeholder="5"
              inputMode="numeric"
              maxLength={3}
            />
          </div>
          <div className={FIELD_SPAN}>
            <Label htmlFor="sd-carteira-alt">Carteira alternativa</Label>
            <Input
              id="sd-carteira-alt"
              value={form.carteira_alternativa}
              onChange={(e) => set('carteira_alternativa', e.target.value)}
              placeholder="1"
              inputMode="numeric"
              maxLength={3}
            />
          </div>
          <div className={FIELD_SPAN}>
            <Label htmlFor="sd-agencia">Agência</Label>
            <Input
              id="sd-agencia"
              value={form.agencia}
              onChange={(e) => set('agencia', e.target.value)}
              placeholder="3036"
              inputMode="numeric"
            />
          </div>
          <div className={FIELD_SPAN}>
            <Label htmlFor="sd-agencia-dv">Dígito da Agência</Label>
            <Input
              id="sd-agencia-dv"
              value={form.agencia_dv}
              onChange={(e) => set('agencia_dv', e.target.value)}
              maxLength={2}
            />
          </div>
          <div className={FIELD_SPAN}>
            <Label htmlFor="sd-conta">Conta Corrente</Label>
            <Input
              id="sd-conta"
              value={form.conta}
              onChange={(e) => set('conta', e.target.value)}
              placeholder="130070111"
              inputMode="numeric"
            />
          </div>
          <div className={FIELD_SPAN}>
            <Label htmlFor="sd-conta-dv">Dígito da Conta</Label>
            <Input
              id="sd-conta-dv"
              value={form.conta_dv}
              onChange={(e) => set('conta_dv', e.target.value)}
              maxLength={2}
            />
          </div>
          <div className={FIELD_SPAN}>
            <Label htmlFor="sd-emissao">Código de Emissão do Boleto</Label>
            <Input
              id="sd-emissao"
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
            Faixa e padrão de nome do arquivo. O contador é incrementado a cada título enviado na
            geração (Etapa 2).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className={FIELD_SPAN}>
              <Label htmlFor="sd-nn-inicial">Nosso Número — Inicial da faixa</Label>
              <Input
                id="sd-nn-inicial"
                value={form.nosso_numero_inicial}
                onChange={(e) => set('nosso_numero_inicial', e.target.value)}
                inputMode="numeric"
              />
            </div>
            <div className={FIELD_SPAN}>
              <Label htmlFor="sd-nn-final">Nosso Número — Final da faixa</Label>
              <Input
                id="sd-nn-final"
                value={form.nosso_numero_final}
                onChange={(e) => set('nosso_numero_final', e.target.value)}
                inputMode="numeric"
              />
            </div>
            <div className={FIELD_SPAN}>
              <Label htmlFor="sd-nn-atual">Nosso Número — Contador atual</Label>
              <Input
                id="sd-nn-atual"
                value={form.nosso_numero_atual}
                onChange={(e) => set('nosso_numero_atual', e.target.value)}
                inputMode="numeric"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className={FIELD_SPAN}>
              <Label htmlFor="sd-sigla">Sigla do arquivo</Label>
              <Input
                id="sd-sigla"
                value={form.sigla_arquivo}
                onChange={(e) => set('sigla_arquivo', e.target.value)}
                placeholder="SAN"
                maxLength={10}
              />
            </div>
            <div className="flex items-end pb-1 text-xs text-muted-foreground">
              Padrão do nome do arquivo:{' '}
              <code className="mx-1 font-mono">{'{sigla}DDMM{S}.TXT'}</code>— ex.: SAN18111.TXT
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
              <Label htmlFor="sd-multa">Multa padrão (%)</Label>
              <Input
                id="sd-multa"
                value={form.multa_percentual}
                onChange={(e) => set('multa_percentual', e.target.value)}
                inputMode="decimal"
              />
            </div>
          </div>
          <Separator />
          <div className="flex items-end gap-2">
            <Switch id="sd-ativo" checked={form.ativo} onCheckedChange={(v) => set('ativo', v)} />
            <Label htmlFor="sd-ativo" className="font-normal">
              Convênio ativo (habilita a remessa desta empresa)
            </Label>
          </div>
          <div className={FIELD_SPAN}>
            <Label htmlFor="sd-observacoes">Observações (onboarding do banco)</Label>
            <textarea
              id="sd-observacoes"
              value={form.observacoes}
              onChange={(e) => set('observacoes', e.target.value)}
              rows={3}
              className="border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring flex w-full rounded-md border px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
            />
          </div>
        </CardContent>
      </Card>

      {/* Nota institucional */}
      <div className="flex items-start gap-2 rounded-lg border bg-muted/40 p-4 text-xs text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          Estes dados valem <strong>somente para a empresa ativa</strong> (multitenancy): outras
          empresas do sistema não veem nem herdam esta configuração. Transmissão dos arquivos pelo
          Internet Banking Santander, com validação via <strong>Auto Teste</strong> no IBPJ.
        </p>
        <Info className="ml-auto mt-0.5 h-4 w-4 shrink-0 opacity-60" />
      </div>

      {/* Estado vazio: primeira configuração */}
      {!configId && (
        <div className="flex items-start gap-2 rounded-lg border border-dashed p-4 text-xs text-muted-foreground">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Nenhuma configuração Santander existe ainda para esta empresa — preencha o formulário e
            salve para criar o convênio.
          </p>
        </div>
      )}
    </div>
  )
}

export default ScreenSantanderConfig
