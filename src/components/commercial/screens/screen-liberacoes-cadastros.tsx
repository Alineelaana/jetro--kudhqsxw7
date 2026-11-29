import { useCallback, useEffect, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/hooks/use-toast'
import { useBrand } from '@/hooks/use-brand'
import pb from '@/lib/pocketbase/client'
import { LiberacoesAnaliseDialog } from './liberacoes-analise-dialog'
import {
  CheckCircle2,
  ClipboardList,
  FileSearch,
  RefreshCw,
  ShieldQuestion,
  XCircle,
} from 'lucide-react'

type AvatarCadastro = {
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
  status?: string
  motivo_recusa?: string
  partner_id?: string
  created?: string
  [key: string]: any
}

const STATUS_TABS = [
  { value: 'pendente', label: 'Pendentes' },
  { value: 'aprovado', label: 'Aprovadas' },
  { value: 'recusado', label: 'Recusadas' },
] as const

// Campos REAIS da coleção partners (schema do Huram). O payload espelha o que
// o hook avatarfv_cadastros_actions.js grava na aprovação via rota v2.
function buildPartnerPayload(cd: AvatarCadastro, empresaId: string) {
  const isPJ = String(cd.tipo_documento || 'cnpj').toLowerCase() === 'cnpj'
  const doc = String(cd.cnpj_cpf || '')
  return {
    partner_type: 'cliente',
    person_type: isPJ ? 'PJ' : 'PF',
    active: true,
    blocked: false,
    cliente: true,
    canal_comercial: 'avatarfv',
    ...(isPJ
      ? {
          company_name: cd.razao_social || '',
          trade_name: cd.nome_fantasia || '',
          cnpj: doc,
          state_registration: cd.ie || '',
        }
      : { full_name: cd.razao_social || '', cpf: doc }),
    email: cd.email || '',
    phone: cd.telefone || '',
    cep: cd.cep || '',
    address: cd.endereco || '',
    address_number: cd.numero || '',
    address_district: cd.bairro || '',
    address_city: cd.cidade || '',
    address_state: cd.uf || '',
    observations: (cd as any).observacoes || '',
    empresa_id: empresaId,
    filial_id: (cd as any).filial_id || '',
    rca_codigo: cd.rca_id || '',
    rca_nome: cd.rca_nome || '',
    solicitacao_origem_id: cd.id,
  }
}

export function ScreenLiberacoesCadastrosAvatar() {
  const { toast } = useToast()
  const { brand, empresasDisponiveis, empresaAtivaId } = useBrand()
  const [tab, setTab] = useState<string>('pendente')
  const [rows, setRows] = useState<AvatarCadastro[]>([])
  const [loading, setLoading] = useState(false)
  const [processingId, setProcessingId] = useState<string | null>(null)
  const [recusaTarget, setRecusaTarget] = useState<AvatarCadastro | null>(null)
  const [motivo, setMotivo] = useState('')
  const [analiseTarget, setAnaliseTarget] = useState<AvatarCadastro | null>(null)

  const empresaAtualNome =
    empresasDisponiveis?.find((e: any) => e.id === empresaAtivaId)?.nome_fantasia ||
    brand?.nomeExibicao ||
    'Todas as Empresas'

  const carregar = useCallback(async () => {
    setLoading(true)
    try {
      const list = await pb.collection('avatar_cadastros').getList<AvatarCadastro>(1, 200, {
        sort: '-created',
      })
      setRows(list.items || [])
    } catch (err: any) {
      toast({
        title: 'Erro ao carregar cadastros',
        description: err?.message || 'Falha ao consultar avatar_cadastros.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    carregar()
  }, [carregar])

  const porStatus = useMemo(() => {
    const mapa: Record<string, AvatarCadastro[]> = {
      pendente: [],
      aprovado: [],
      recusado: [],
    }
    for (const r of rows) {
      const st = (r.status || 'pendente').toLowerCase()
      if (mapa[st]) mapa[st].push(r)
      else mapa.pendente.push(r)
    }
    return mapa
  }, [rows])

  const aprovarComAjustes = async (cd: AvatarCadastro, ajustes: Partial<AvatarCadastro>) => {
    setProcessingId(cd.id)
    try {
      // Cadastro com os dados ajustados na análise — é dele que nasce o parceiro.
      const ajustado = { ...cd, ...ajustes } as AvatarCadastro
      let partnerId = cd.partner_id || ''
      if (!partnerId) {
        const partner = await pb
          .collection('partners')
          .create(buildPartnerPayload(ajustado, empresaAtivaId || ''))
        partnerId = partner.id
      }
      // Grava os ajustes de volta no avatar_cadastros, para a ficha refletir
      // exatamente o que foi liberado.
      await pb.collection('avatar_cadastros').update(cd.id, {
        ...ajustes,
        status: 'aprovado',
        partner_id: partnerId,
        motivo_recusa: '',
      })
      toast({
        title: 'Cadastro aprovado',
        description: `${ajustado.razao_social || 'Cadastro'} liberado no Huram com os dados ajustados.`,
      })
      setAnaliseTarget(null)
      await carregar()
    } catch (err: any) {
      toast({
        title: 'Erro ao aprovar cadastro',
        description: err?.message || 'Falha ao criar o parceiro no Huram.',
        variant: 'destructive',
      })
    } finally {
      setProcessingId(null)
    }
  }

  const aprovar = async (cd: AvatarCadastro) => {
    setProcessingId(cd.id)
    try {
      let partnerId = cd.partner_id || ''
      if (!partnerId) {
        const partner = await pb
          .collection('partners')
          .create(buildPartnerPayload(cd, empresaAtivaId || ''))
        partnerId = partner.id
      }
      await pb.collection('avatar_cadastros').update(cd.id, {
        status: 'aprovado',
        partner_id: partnerId,
        motivo_recusa: '',
      })
      toast({
        title: 'Cadastro aprovado',
        description: `${cd.razao_social || 'Cadastro'} liberado no Huram.`,
      })
      await carregar()
    } catch (err: any) {
      toast({
        title: 'Erro ao aprovar cadastro',
        description: err?.message || 'Falha ao criar o parceiro no Huram.',
        variant: 'destructive',
      })
    } finally {
      setProcessingId(null)
    }
  }

  const abrirRecusa = (cd: AvatarCadastro) => {
    setMotivo('')
    setRecusaTarget(cd)
  }

  const recusar = async (cd: AvatarCadastro, motivoInformado: string) => {
    if (!motivoInformado.trim()) {
      toast({
        title: 'Motivo obrigatório',
        description: 'Informe o motivo da recusa antes de confirmar.',
        variant: 'destructive',
      })
      return
    }
    setProcessingId(cd.id)
    try {
      await pb.collection('avatar_cadastros').update(cd.id, {
        status: 'recusado',
        motivo_recusa: motivoInformado.trim(),
      })
      toast({
        title: 'Cadastro recusado',
        description: `${cd.razao_social || 'Cadastro'} foi recusado.`,
      })
      setRecusaTarget(null)
      setAnaliseTarget(null)
      await carregar()
    } catch (err: any) {
      toast({
        title: 'Erro ao recusar cadastro',
        description: err?.message || 'Falha ao atualizar o cadastro.',
        variant: 'destructive',
      })
    } finally {
      setProcessingId(null)
    }
  }

  const confirmarRecusa = async () => {
    if (!recusaTarget) return
    await recusar(recusaTarget, motivo)
  }

  const renderLista = (lista: AvatarCadastro[]) => {
    if (loading) {
      return (
        <div className="flex items-center justify-center py-10 text-sm text-muted-foreground">
          <RefreshCw className="w-4 h-4 mr-2 animate-spin" /> Carregando cadastros...
        </div>
      )
    }
    if (lista.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center py-10 text-sm text-muted-foreground gap-2">
          <ClipboardList className="w-8 h-8 opacity-40" />
          Nenhum cadastro nesta fila.
        </div>
      )
    }
    return (
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {lista.map((cd) => (
          <Card key={cd.id} className="border">
            <CardContent className="p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-sm leading-tight">
                    {cd.razao_social || '(sem razão social)'}
                  </p>
                  {cd.nome_fantasia && (
                    <p className="text-xs text-muted-foreground">{cd.nome_fantasia}</p>
                  )}
                </div>
                <Badge variant="outline" className="text-[10px] font-bold shrink-0">
                  {String(cd.tipo_documento || 'cnpj').toUpperCase()}
                </Badge>
              </div>
              <div className="text-xs text-muted-foreground space-y-0.5">
                <p>Documento: {cd.cnpj_cpf || '—'}</p>
                <p>
                  {cd.cidade || '—'}
                  {cd.uf ? ` / ${cd.uf}` : ''} · RCA: {cd.rca_nome || cd.rca_id || '—'}
                </p>
                {cd.status === 'recusado' && cd.motivo_recusa && (
                  <p className="text-rose-600 font-medium">Motivo: {cd.motivo_recusa}</p>
                )}
                {cd.status === 'aprovado' && cd.partner_id && (
                  <p className="text-[#005B2E] font-medium">Partner: {cd.partner_id}</p>
                )}
              </div>
              {cd.status === 'pendente' && (
                <div className="flex gap-2 pt-1">
                  <Button
                    size="sm"
                    variant="outline"
                    title="Abrir a ficha completa do cadastro para conferir e ajustar"
                    className="flex-1"
                    disabled={processingId === cd.id}
                    onClick={() => setAnaliseTarget(cd)}
                  >
                    <FileSearch className="w-3.5 h-3.5 mr-1" /> Analisar
                  </Button>
                  <Button
                    size="sm"
                    className="flex-1 bg-[#005B2E] hover:bg-[#005B2E]/90 text-white"
                    disabled={processingId === cd.id}
                    onClick={() => aprovar(cd)}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Aprovar
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1 border-rose-300 text-rose-600 hover:bg-rose-50"
                    disabled={processingId === cd.id}
                    onClick={() => abrirRecusa(cd)}
                  >
                    <XCircle className="w-3.5 h-3.5 mr-1" /> Recusar
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-[#005B2E] text-white shadow-sm">
            <ShieldQuestion className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-black text-foreground tracking-tight">
                Liberações de Cadastros Avatar FV
              </h1>
              <Badge
                variant="outline"
                className="text-xs bg-[#005B2E]/10 text-[#005B2E] font-bold border-[#005B2E]/30"
              >
                Integração Avatar FV
              </Badge>
              {empresaAtivaId && (
                <Badge variant="secondary" className="text-xs flex items-center gap-1 font-medium">
                  {empresaAtualNome}
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Cadastros enviados pelos RCAs no Avatar FV aguardando liberação no Comercial do Huram.
              Analisar abre a ficha completa para conferir e ajustar; aprovar cria o parceiro;
              recusar exige motivo.
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={carregar} disabled={loading}>
          <RefreshCw className={`w-4 h-4 mr-1 ${loading ? 'animate-spin' : ''}`} /> Atualizar
        </Button>
      </div>

      <Tabs value={tab} onValueChange={setTab} className="space-y-4">
        <TabsList className="bg-muted/60 p-1 rounded-xl grid grid-cols-3 max-w-md h-auto gap-1">
          {STATUS_TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value} className="text-xs py-2 font-bold">
              {t.label}
              <span className="ml-1 text-[10px] opacity-70">
                ({porStatus[t.value]?.length || 0})
              </span>
            </TabsTrigger>
          ))}
        </TabsList>

        {STATUS_TABS.map((t) => (
          <TabsContent key={t.value} value={t.value} className="space-y-4">
            {renderLista(porStatus[t.value] || [])}
          </TabsContent>
        ))}
      </Tabs>

      <Dialog open={!!recusaTarget} onOpenChange={(open) => !open && setRecusaTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Recusar cadastro</DialogTitle>
            <DialogDescription>
              Informe o motivo da recusa de{' '}
              <span className="font-semibold">{recusaTarget?.razao_social || 'cadastro'}</span>. O
              motivo é obrigatório.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="motivo-recusa">Motivo da recusa</Label>
            <Textarea
              id="motivo-recusa"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ex.: documento inválido / cliente já cadastrado..."
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRecusaTarget(null)}>
              Cancelar
            </Button>
            <Button
              className="bg-rose-600 hover:bg-rose-700 text-white"
              onClick={confirmarRecusa}
              disabled={processingId === recusaTarget?.id}
            >
              Confirmar recusa
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <LiberacoesAnaliseDialog
        cadastro={analiseTarget}
        processing={processingId === analiseTarget?.id}
        onAprovar={(ajustes) => analiseTarget && aprovarComAjustes(analiseTarget, ajustes)}
        onRecusar={(motivoAnalise) => analiseTarget && recusar(analiseTarget, motivoAnalise)}
        onOpenChange={(open) => !open && setAnaliseTarget(null)}
      />
    </div>
  )
}
