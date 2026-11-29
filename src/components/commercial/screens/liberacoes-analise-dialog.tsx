import { useEffect, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { CheckCircle2, FileSearch, XCircle } from 'lucide-react'

// Espelha os campos REAIS da coleção avatar_cadastros (migrações 0376/0377).
export type AvatarCadastro = {
  id: string
  rca_id?: string
  rca_nome?: string
  tipo_documento?: string
  razao_social?: string
  nome_fantasia?: string
  cnpj_cpf?: string
  ie?: string
  email?: string
  telefone?: string
  cep?: string
  endereco?: string
  numero?: string
  bairro?: string
  cidade?: string
  uf?: string
  observacoes?: string
  status?: string
  motivo_recusa?: string
  partner_id?: string
  codigo_oficial?: string
  empresa_id?: string
  filial_id?: string
  created?: string
  [key: string]: any
}

// Campos que o comercial pode ajustar na análise (grava no partner na aprovação
// e de volta no avatar_cadastros, para a ficha refletir o que foi liberado).
const CAMPOS_EDITAVEIS = [
  'razao_social',
  'nome_fantasia',
  'cnpj_cpf',
  'ie',
  'email',
  'telefone',
  'cep',
  'endereco',
  'numero',
  'bairro',
  'cidade',
  'uf',
  'observacoes',
] as const

type FormState = Partial<Record<(typeof CAMPOS_EDITAVEIS)[number], string>> & {
  tipo_documento: string
}

function formInicial(cd: AvatarCadastro): FormState {
  const f = { tipo_documento: String(cd.tipo_documento || 'cnpj').toLowerCase() } as FormState
  for (const campo of CAMPOS_EDITAVEIS) {
    f[campo] = String((cd as any)[campo] || '')
  }
  return f
}

type CampoTextoProps = {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  inputMode?: 'numeric' | 'text' | 'email' | 'tel'
  className?: string
}

function CampoTexto({
  id,
  label,
  value,
  onChange,
  placeholder,
  inputMode,
  className,
}: CampoTextoProps) {
  return (
    <div className={className}>
      <Label htmlFor={id} className="text-xs font-semibold">
        {label}
      </Label>
      <Input
        id={id}
        value={value}
        inputMode={inputMode}
        autoComplete="off"
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 h-8 text-sm"
      />
    </div>
  )
}

type Props = {
  cadastro: AvatarCadastro | null
  processing: boolean
  onAprovar: (ajustes: Partial<AvatarCadastro>) => void
  onRecusar: (motivo: string) => void
  onOpenChange: (open: boolean) => void
}

export function LiberacoesAnaliseDialog({
  cadastro,
  processing,
  onAprovar,
  onRecusar,
  onOpenChange,
}: Props) {
  const [form, setForm] = useState<FormState>({ tipo_documento: 'cnpj' })
  const [recusando, setRecusando] = useState(false)
  const [motivo, setMotivo] = useState('')

  useEffect(() => {
    if (cadastro) {
      setForm(formInicial(cadastro))
      setRecusando(false)
      setMotivo('')
    }
  }, [cadastro])

  const set = (campo: string, valor: string) => setForm((f) => ({ ...f, [campo]: valor }))

  const isPJ = form.tipo_documento === 'cnpj'
  const dadosOk = !!(form.razao_social || '').trim() && !!(form.cnpj_cpf || '').trim()

  const ajustes = () => {
    const out: Record<string, string> = {}
    for (const campo of CAMPOS_EDITAVEIS) {
      out[campo] = String(form[campo] ?? '')
    }
    out.tipo_documento = form.tipo_documento
    return out
  }

  if (!cadastro) return null

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSearch className="w-4 h-4" /> Análise do cadastro
          </DialogTitle>
          <DialogDescription>
            Ficha completa enviada pelo RCA no Avatar FV. Confira, ajuste o que for preciso e só
            então aprove (grava o parceiro com os dados ajustados) ou recuse com motivo. Fechar sem
            decidir mantém o cadastro pendente, intacto.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-lg border bg-muted/40 p-3 text-xs space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="outline" className="text-[10px] font-bold">
                {String(form.tipo_documento || 'cnpj').toUpperCase()}
              </Badge>
              <Badge variant="secondary" className="text-[10px]">
                Status: {cadastro.status || 'pendente'}
              </Badge>
              {cadastro.codigo_oficial && (
                <Badge variant="secondary" className="text-[10px]">
                  Código oficial: {cadastro.codigo_oficial}
                </Badge>
              )}
            </div>
            <p>
              <span className="font-semibold">RCA:</span> {cadastro.rca_nome || '—'}{' '}
              {cadastro.rca_id ? `(${cadastro.rca_id})` : ''} ·{' '}
              <span className="font-semibold">Empresa:</span> {cadastro.empresa_id || '—'}
              {cadastro.filial_id ? ` · Filial: ${cadastro.filial_id}` : ''}
            </p>
            <p>
              <span className="font-semibold">Enviado em:</span>{' '}
              {cadastro.created ? String(cadastro.created).replace('T', ' ').slice(0, 16) : '—'}
            </p>
          </div>

          <section className="space-y-2">
            <h4 className="text-xs font-black uppercase tracking-wide text-muted-foreground">
              Dados Gerais
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <CampoTexto
                id="an-razao"
                label={isPJ ? 'Razão social' : 'Nome completo'}
                value={form.razao_social || ''}
                onChange={(v) => set('razao_social', v)}
              />
              <CampoTexto
                id="an-fantasia"
                label="Nome fantasia"
                value={form.nome_fantasia || ''}
                onChange={(v) => set('nome_fantasia', v)}
              />
              <div>
                <Label htmlFor="an-tipo" className="text-xs font-semibold">
                  Tipo de documento
                </Label>
                <Select value={form.tipo_documento} onValueChange={(v) => set('tipo_documento', v)}>
                  <SelectTrigger id="an-tipo" className="mt-1 h-8 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cnpj">CNPJ (pessoa jurídica)</SelectItem>
                    <SelectItem value="cpf">CPF (pessoa física)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <CampoTexto
                id="an-doc"
                label={isPJ ? 'CNPJ' : 'CPF'}
                value={form.cnpj_cpf || ''}
                onChange={(v) => set('cnpj_cpf', v)}
                inputMode="numeric"
                placeholder={isPJ ? '00000000000000' : '00000000000'}
              />
              <CampoTexto
                id="an-email"
                label="E-mail"
                value={form.email || ''}
                onChange={(v) => set('email', v)}
                inputMode="email"
              />
              <CampoTexto
                id="an-telefone"
                label="Telefone"
                value={form.telefone || ''}
                onChange={(v) => set('telefone', v)}
                inputMode="tel"
              />
            </div>
          </section>

          <section className="space-y-2">
            <h4 className="text-xs font-black uppercase tracking-wide text-muted-foreground">
              Endereço
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <CampoTexto
                id="an-cep"
                label="CEP"
                value={form.cep || ''}
                onChange={(v) => set('cep', v)}
                inputMode="numeric"
                className="col-span-2 sm:col-span-1"
              />
              <CampoTexto
                id="an-endereco"
                label="Logradouro"
                value={form.endereco || ''}
                onChange={(v) => set('endereco', v)}
                className="col-span-2"
              />
              <CampoTexto
                id="an-numero"
                label="Número"
                value={form.numero || ''}
                onChange={(v) => set('numero', v)}
              />
              <CampoTexto
                id="an-bairro"
                label="Bairro"
                value={form.bairro || ''}
                onChange={(v) => set('bairro', v)}
              />
              <CampoTexto
                id="an-cidade"
                label="Cidade"
                value={form.cidade || ''}
                onChange={(v) => set('cidade', v)}
              />
              <CampoTexto
                id="an-uf"
                label="UF"
                value={form.uf || ''}
                onChange={(v) => set('uf', v.toUpperCase().slice(0, 2))}
              />
            </div>
          </section>

          <section className="space-y-2">
            <h4 className="text-xs font-black uppercase tracking-wide text-muted-foreground">
              Dados Fiscais e Tributários
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <CampoTexto
                id="an-ie"
                label="Inscrição Estadual"
                value={form.ie || ''}
                onChange={(v) => set('ie', v)}
                placeholder="Isento ou número da IE"
              />
              <div className="text-xs text-muted-foreground self-end leading-relaxed">
                Regime tributário e CNAE não fazem parte do registro enviado pelo Avatar FV — quando
                o parceiro for criado, completam-se no Cadastro Oficial de Clientes.
              </div>
            </div>
            <div>
              <Label htmlFor="an-obs" className="text-xs font-semibold">
                Observações
              </Label>
              <Textarea
                id="an-obs"
                value={form.observacoes || ''}
                onChange={(e) => set('observacoes', e.target.value)}
                className="mt-1 text-sm min-h-[64px]"
                placeholder="Observações fiscais/comerciais do cadastro..."
              />
            </div>
          </section>

          {recusando && (
            <section className="space-y-2 rounded-lg border border-rose-200 bg-rose-50/50 p-3">
              <Label htmlFor="an-motivo" className="text-xs font-semibold text-rose-700">
                Motivo da recusa (obrigatório)
              </Label>
              <Textarea
                id="an-motivo"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Ex.: documento inválido / cliente já cadastrado..."
                className="text-sm"
              />
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => setRecusando(false)}>
                  Voltar
                </Button>
                <Button
                  size="sm"
                  className="bg-rose-600 hover:bg-rose-700 text-white"
                  disabled={processing || !motivo.trim()}
                  onClick={() => onRecusar(motivo.trim())}
                >
                  <XCircle className="w-3.5 h-3.5 mr-1" /> Confirmar recusa
                </Button>
              </div>
            </section>
          )}

          {!dadosOk && !recusando && (
            <p className="text-xs text-rose-600">
              Razão social e documento (CNPJ/CPF) são obrigatórios para criar o parceiro.
            </p>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          {!recusando && (
            <Button
              variant="outline"
              className="border-rose-300 text-rose-600 hover:bg-rose-50"
              disabled={processing}
              onClick={() => setRecusando(true)}
            >
              <XCircle className="w-4 h-4 mr-1" /> Recusar
            </Button>
          )}
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Fechar sem decidir
          </Button>
          {!recusando && (
            <Button
              className="bg-[#005B2E] hover:bg-[#005B2E]/90 text-white"
              disabled={processing || !dadosOk}
              onClick={() => onAprovar(ajustes())}
            >
              <CheckCircle2 className="w-4 h-4 mr-1" /> Aprovar com os dados ajustados
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
