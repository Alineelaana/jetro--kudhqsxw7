import { useState, useEffect } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  updateUser,
  getEmpresas,
  getFiliais,
  UserUpdateError,
  type FilialRecord,
} from '@/services/users'
import { getPerfisPermissoes, type PerfilPermissaoRecord } from '@/lib/profile-permissions'
import {
  getPasswordRuleChecks,
  PASSWORD_RULE_SUMMARY,
  validatePasswordStrength,
} from '@/lib/password-policy'
import { registerAuditLog } from '@/services/audit-logs'
import { Switch } from '@/components/ui/switch'
import { useAuth } from '@/hooks/use-auth'
import { toast } from '@/hooks/use-toast'
import { isGranRomanoEmpresa } from '@/lib/commercial-discount-config'
import {
  RELEASE_TYPES,
  RELEASE_TYPE_LABELS,
  parseLiberadorTipos,
  type ReleaseType,
} from '@/lib/commercial-release-config'
import { Loader2, Upload, KeyRound, Percent, ShieldCheck, ClipboardList } from 'lucide-react'

interface UserEditDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: {
    id: string
    name: string
    email: string
    codigo?: number
    login?: string
    username?: string
    role: string
    perfil_id?: string
    perfil_acesso?: string
    cpf: string
    empresa_id?: string
    empresas_ids?: string[]
    filial_id?: string
    cargo?: string
    departamento?: string
    inactivity_timeout_minutes?: number
    force_password_change?: boolean
    must_change_password?: boolean
    pode_desconto_acima?: boolean
    liberador?: boolean
    liberador_tipos?: unknown
    autorizado_digitar_pedidos?: boolean
    naturezas_autorizadas?: unknown
  } | null
  onSuccess: () => void
  onError?: (err: Error) => void
}

function validateCPF(cpf: string): boolean {
  const clean = cpf.replace(/\D/g, '')
  if (clean.length !== 11) return false
  if (/^(\d)\1{10}$/.test(clean)) return false
  let sum = 0
  for (let i = 0; i < 9; i++) sum += parseInt(clean[i]) * (10 - i)
  let d = 11 - (sum % 11)
  if (d >= 10) d = 0
  if (d !== parseInt(clean[9])) return false
  sum = 0
  for (let i = 0; i < 10; i++) sum += parseInt(clean[i]) * (11 - i)
  d = 11 - (sum % 11)
  if (d >= 10) d = 0
  return d === parseInt(clean[10])
}

function formatCPF(cpf: string): string {
  const c = cpf.replace(/\D/g, '').slice(0, 11)
  return c.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
}

// Naturezas de pedido (mesmo conjunto validado pelo backend no POST /pedidos):
// por padrão o usuário só digita VENDA; cada exceção é autorizada aqui, por SUP.
const ORDER_NATUREZAS = ['bonificacao', 'consumo_proprio', 'compra', 'devolucao'] as const
type OrderNatureza = (typeof ORDER_NATUREZAS)[number]
const ORDER_NATUREZA_LABELS: Record<OrderNatureza, string> = {
  bonificacao: 'Bonificação',
  consumo_proprio: 'Consumo Próprio',
  compra: 'Compra',
  devolucao: 'Devolução',
}

function parseNaturezasAutorizadas(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map((n) => String(n))
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed.map((n: unknown) => String(n))
    } catch {
      return raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    }
  }
  return []
}

export function UserEditDialog({
  open,
  onOpenChange,
  user,
  onSuccess,
  onError,
}: UserEditDialogProps) {
  const { user: currentUser, userRole } = useAuth()
  const [name, setName] = useState('')
  const [loginField, setLoginField] = useState('')
  const [role, setRole] = useState('PADRAO')
  const [perfilId, setPerfilId] = useState('')
  const [cpf, setCpf] = useState('')
  const [cpfError, setCpfError] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [oldPassword, setOldPassword] = useState('')
  const [avatar, setAvatar] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [empresaId, setEmpresaId] = useState('')
  const [empresasIds, setEmpresasIds] = useState<string[]>([])
  const [filialId, setFilialId] = useState('')
  const [cargo, setCargo] = useState('')
  const [departamento, setDepartamento] = useState('')
  const [inactivityTimeout, setInactivityTimeout] = useState('480')
  const [forcePasswordChange, setForcePasswordChange] = useState(false)
  const [podeDescontoAcima, setPodeDescontoAcima] = useState(false)
  const [liberador, setLiberador] = useState(false)
  const [liberadorTipos, setLiberadorTipos] = useState<ReleaseType[]>([])
  const [autorizadoDigitar, setAutorizadoDigitar] = useState(false)
  const [naturezasAutorizadas, setNaturezasAutorizadas] = useState<string[]>([])
  const [empresas, setEmpresas] = useState<{ id: string; name: string }[]>([])
  const [filiais, setFiliais] = useState<FilialRecord[]>([])
  const [perfis, setPerfis] = useState<PerfilPermissaoRecord[]>([])
  const [loadingPerfis, setLoadingPerfis] = useState(false)

  useEffect(() => {
    setLoadingPerfis(true)
    getPerfisPermissoes()
      .then((data) => setPerfis(data))
      .catch(() => {})
      .finally(() => setLoadingPerfis(false))
  }, [])

  useEffect(() => {
    if (user) {
      setName(user.name || '')
      setLoginField(user.login || user.username || (user.email ? user.email.split('@')[0] : ''))
      const userRoleCode = user.role || 'PADRAO'
      setRole(userRoleCode)
      setCpf(user.cpf ? formatCPF(user.cpf) : '')
      setCpfError('')
      setNewPassword('')
      setOldPassword('')
      setAvatar(null)
      setError('')
      const singleEmpresa = user.empresa_id || ''
      setEmpresaId(singleEmpresa)

      // Extrair lista de empresasIds do usuário
      const rawIds = (user.empresas_ids as unknown) || []
      const initialIds: string[] = []
      if (Array.isArray(rawIds)) {
        for (const it of rawIds) {
          const s = String(it || '').trim()
          if (s && !initialIds.includes(s)) initialIds.push(s)
        }
      } else if (typeof rawIds === 'string' && rawIds.trim()) {
        initialIds.push(rawIds.trim())
      }
      if (singleEmpresa && !initialIds.includes(singleEmpresa)) {
        initialIds.push(singleEmpresa)
      }
      setEmpresasIds(initialIds)

      setFilialId(user.filial_id || '')
      setCargo(user.cargo || '')
      setDepartamento(user.departamento || '')
      setInactivityTimeout(
        user.inactivity_timeout_minutes !== undefined && user.inactivity_timeout_minutes !== null
          ? String(user.inactivity_timeout_minutes)
          : '480',
      )
      setForcePasswordChange(
        user.force_password_change === true || user.must_change_password === true,
      )
      setPodeDescontoAcima(user.pode_desconto_acima === true)
      setLiberador(user.liberador === true)
      setLiberadorTipos(parseLiberadorTipos(user.liberador_tipos))
      setAutorizadoDigitar(user.autorizado_digitar_pedidos === true)
      setNaturezasAutorizadas(parseNaturezasAutorizadas(user.naturezas_autorizadas))

      if (user.perfil_id) {
        setPerfilId(user.perfil_id)
      } else if (perfis.length > 0) {
        const found = perfis.find(
          (p) =>
            p.id === user.perfil_id ||
            p.code?.toUpperCase() === (user.perfil_acesso || userRoleCode).toUpperCase() ||
            p.name?.toUpperCase() === (user.perfil_acesso || userRoleCode).toUpperCase(),
        )
        if (found) setPerfilId(found.id)
      }
    }
  }, [user, perfis])

  useEffect(() => {
    getEmpresas()
      .then((data) => setEmpresas(data as unknown as { id: string; name: string }[]))
      .catch(() => {})
  }, [])

  useEffect(() => {
    // Determinar quais empresas estão selecionadas (multiempresa ou empresa padrão)
    const activeEmpresas = empresasIds.length > 0 ? empresasIds : empresaId ? [empresaId] : []

    if (activeEmpresas.length > 0) {
      getFiliais(activeEmpresas)
        .then((data) => setFiliais(data))
        .catch(() => setFiliais([]))
    } else {
      setFiliais([])
    }
  }, [empresaId, empresasIds])

  const handleCpfChange = (v: string) => {
    const formatted = formatCPF(v)
    setCpf(formatted)
    if (formatted && !validateCPF(formatted)) setCpfError('CPF inválido')
    else setCpfError('')
  }

  const isSelfEdit = !!(user && currentUser?.id && user.id === currentUser.id)

  // Toggle de desconto acima do permitido: visível/editável SOMENTE para
  // usuário SUP (nível irrestrito, userRole calculado pelo use-auth a partir
  // do Perfil de Acesso) e apenas quando o usuário pertence ao grupo Gran
  // Romano. Admin comum NÃO vê nem altera; a integração Avatar FV não tem
  // alçada sobre este campo (guard no servidor reflete a mesma regra).
  const currentUserIsSup = String(userRole || '').toUpperCase() === 'SUP'
  const targetEmpresasList = empresasIds.length > 0 ? empresasIds : empresaId ? [empresaId] : []
  const targetIsGranRomano = isGranRomanoEmpresa(targetEmpresasList)
  const showDiscountToggle = !!currentUserIsSup && targetIsGranRomano
  const discountToggleEditable = showDiscountToggle && !isSelfEdit

  // Flag "Liberador": visível/editável SOMENTE para usuário SUP, mesmo padrão
  // do toggle de desconto acima (guard no servidor reflete a mesma regra).
  const showLiberadorToggle = currentUserIsSup
  const liberadorEditable = showLiberadorToggle && !isSelfEdit

  // Flag "Autorizado a digitar pedidos" + naturezas: visível/editável SOMENTE
  // para usuário SUP (mesmo padrão do Liberador; guard no servidor reflete a
  // mesma regra — 403 para qualquer outro perfil).
  const showNaturezasBlock = currentUserIsSup
  const naturezasEditable = showNaturezasBlock && !isSelfEdit

  const toggleLiberadorTipo = (t: ReleaseType) => {
    setLiberadorTipos((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]))
  }

  const toggleNatureza = (n: OrderNatureza) => {
    setNaturezasAutorizadas((prev) =>
      prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n],
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    if (!name.trim()) {
      setError('Nome é obrigatório.')
      return
    }
    if (cpf && !validateCPF(cpf)) {
      setError('CPF inválido.')
      return
    }
    if (newPassword) {
      const senhaErro = validatePasswordStrength(newPassword)
      if (senhaErro) {
        setError(senhaErro)
        return
      }
    }
    const isSelfEdit = !!(user && currentUser?.id && user.id === currentUser.id)
    if (isSelfEdit && newPassword && !oldPassword) {
      setError('Informe a senha atual para confirmar a alteração de senha.')
      return
    }
    const parsedTimeout = parseInt(inactivityTimeout, 10)
    if (isNaN(parsedTimeout) || parsedTimeout < 1 || parsedTimeout > 480) {
      setError('O tempo de inatividade deve ser um número inteiro entre 1 e 480 minutos.')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      const selectedPerfil = perfis.find((p) => p.id === perfilId)
      const perfilCode = selectedPerfil?.code || role || 'PADRAO'

      const validRoles = ['SUP', 'PADRAO', 'SDR', 'Vendedor', 'FINANCEIRO', 'COMERCIAL']
      const effectiveRole = validRoles.includes(perfilCode)
        ? perfilCode
        : validRoles.includes(role)
          ? role
          : 'PADRAO'

      const cleanLogin = loginField.trim().toLowerCase()
      await updateUser(user.id, {
        name: name.trim(),
        login: cleanLogin || undefined,
        role: effectiveRole,
        perfil_id: selectedPerfil?.id || undefined,
        perfil_acesso: perfilCode,
        cpf: cpf.replace(/\D/g, ''),
        password: newPassword || undefined,
        passwordConfirm: newPassword || undefined,
        oldPassword: isSelfEdit && newPassword && oldPassword ? oldPassword : undefined,
        avatar,
        empresa_id: empresaId || empresasIds[0] || undefined,
        empresas_ids: empresasIds,
        filial_id: filialId,
        cargo: cargo.trim() || undefined,
        departamento: departamento.trim() || undefined,
        inactivity_timeout_minutes: parsedTimeout,
        force_password_change: forcePasswordChange,
        pode_desconto_acima: showDiscountToggle ? podeDescontoAcima : undefined,
        liberador: showLiberadorToggle ? liberador : undefined,
        liberador_tipos: showLiberadorToggle ? JSON.stringify(liberadorTipos) : undefined,
        autorizado_digitar_pedidos: showNaturezasBlock ? autorizadoDigitar : undefined,
        naturezas_autorizadas: showNaturezasBlock
          ? JSON.stringify(naturezasAutorizadas)
          : undefined,
      })

      // Auditoria de alteração na flag de redefinição de senha
      const previousState =
        user.force_password_change === true || user.must_change_password === true
      if (previousState !== forcePasswordChange) {
        await registerAuditLog({
          action: forcePasswordChange
            ? 'user_force_password_enabled'
            : 'user_force_password_disabled',
          module: 'usuarios',
          target_collection: 'users',
          target_id: user.id,
          target_summary: `Opção 'Criar nova senha no próximo login' ${
            forcePasswordChange ? 'ativada' : 'desativada'
          } para o usuário ${user.name || user.email}`,
          criticidade: 'Média',
          previous_value: { force_password_change: previousState },
          new_value: { force_password_change: forcePasswordChange },
        })
      }

      // Auditoria da marca de desconto acima do permitido (quem pode vender com
      // desconto superior — análise comercial posterior obrigatória)
      const previousDesconto = user.pode_desconto_acima === true
      if (showDiscountToggle && previousDesconto !== podeDescontoAcima) {
        await registerAuditLog({
          action: podeDescontoAcima
            ? 'user_pode_desconto_acima_enabled'
            : 'user_pode_desconto_acima_disabled',
          module: 'usuarios',
          target_collection: 'users',
          target_id: user.id,
          target_summary: `Marca 'Pode vender com desconto acima do permitido' ${
            podeDescontoAcima ? 'ativada' : 'desativada'
          } para o usuário ${user.name || user.email}`,
          criticidade: 'Alta',
          previous_value: { pode_desconto_acima: previousDesconto },
          new_value: { pode_desconto_acima: podeDescontoAcima },
        })
      }

      // Auditoria da marca "Liberador" (quem pode liberar pedidos na Análise
      // Comercial) e dos tipos de liberação marcados
      const previousLiberador = user.liberador === true
      const previousTipos = parseLiberadorTipos(user.liberador_tipos)
      const tiposMudaram =
        previousTipos.length !== liberadorTipos.length ||
        liberadorTipos.some((t) => !previousTipos.includes(t))
      if (showLiberadorToggle && (previousLiberador !== liberador || tiposMudaram)) {
        try {
          await registerAuditLog({
            action: liberador ? 'user_liberador_enabled' : 'user_liberador_disabled',
            module: 'usuarios',
            target_collection: 'users',
            target_id: user.id,
            target_summary: `Marca 'Liberador' ${liberador ? 'ativada' : 'desativada'} para o usuário ${user.name || user.email} — tipos: ${liberadorTipos.join(', ') || 'nenhum'}`,
            criticidade: 'Alta',
            previous_value: { liberador: previousLiberador, tipos: previousTipos },
            new_value: { liberador, tipos: liberadorTipos },
          })
        } catch {
          /* auditoria não impede a gravação */
        }
      }

      // Auditoria da autorização de digitação (flag + naturezas de pedido)
      const previousAutorizado = user.autorizado_digitar_pedidos === true
      const previousNats = parseNaturezasAutorizadas(user.naturezas_autorizadas)
      const natsMudaram =
        previousNats.length !== naturezasAutorizadas.length ||
        naturezasAutorizadas.some((n) => !previousNats.includes(n))
      if (showNaturezasBlock && (previousAutorizado !== autorizadoDigitar || natsMudaram)) {
        try {
          await registerAuditLog({
            action: autorizadoDigitar
              ? 'user_autorizado_digitar_enabled'
              : 'user_autorizado_digitar_disabled',
            module: 'usuarios',
            target_collection: 'users',
            target_id: user.id,
            target_summary: `Autorização de digitação de pedidos ${
              autorizadoDigitar ? 'ativada' : 'desativada'
            } para o usuário ${user.name || user.email} — naturezas: ${
              naturezasAutorizadas.join(', ') || 'nenhuma'
            }`,
            criticidade: 'Alta',
            previous_value: {
              autorizado_digitar_pedidos: previousAutorizado,
              naturezas: previousNats,
            },
            new_value: {
              autorizado_digitar_pedidos: autorizadoDigitar,
              naturezas: naturezasAutorizadas,
            },
          })
        } catch {
          /* auditoria não impede a gravação */
        }
      }

      toast({
        title: 'Usuário Atualizado',
        description: 'Os dados do usuário foram salvos com sucesso.',
      })
      onOpenChange(false)
      onSuccess()
    } catch (err: any) {
      let finalMessage = 'Erro ao atualizar usuário. Tente novamente.'
      if (err instanceof UserUpdateError) {
        finalMessage = err.message
      } else if (
        err?.response?.data?.login ||
        String(err?.message || '')
          .toLowerCase()
          .includes('login')
      ) {
        finalMessage =
          'Este login já está em uso por outra empresa do grupo. Escolha um login diferente.'
      } else if (err?.response?.data?.cpf) {
        finalMessage = 'CPF já cadastrado.'
      } else if (err?.response?.data?.email) {
        finalMessage = 'E-mail já cadastrado.'
      } else if (err?.message) {
        finalMessage = err.message
      }
      setError(finalMessage)
      if (onError && err instanceof Error) {
        onError(err)
      } else {
        toast({
          title: 'Erro ao atualizar usuário',
          description: finalMessage,
          variant: 'destructive',
        })
      }
    }
    setSubmitting(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-[#005B2E]" /> Editar Usuário
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Campo CÓDIGO - Somente Leitura (Pedido 1) */}
          <div className="space-y-1.5">
            <Label className="text-sm font-semibold flex items-center justify-between">
              <span>Código do Usuário</span>
              <span className="text-[11px] text-[#C89B3C] font-semibold">Somente Leitura</span>
            </Label>
            <Input
              value={user?.codigo !== undefined && user?.codigo !== null ? user.codigo : '—'}
              readOnly
              disabled
              className="bg-muted/70 font-mono font-bold text-[#005B2E] cursor-not-allowed select-none"
            />
            <p className="text-[11px] text-muted-foreground">
              Identificador numérico do usuário no sistema.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label className="text-sm font-semibold">Nome (Saudação)</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nome do funcionário (ex.: Patrícia Brum)"
              className="focus-visible:ring-[#005B2E]"
            />
            <p className="text-[11px] text-muted-foreground">
              Usado exclusivamente para a saudação da página inicial (&quot;Bom dia, [Nome]&quot;).
            </p>
          </div>
          <div className="space-y-1.5">
            <Label className="text-sm font-semibold">Login do Usuário</Label>
            <Input
              value={loginField}
              onChange={(e) =>
                setLoginField(e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''))
              }
              placeholder="login (ex.: patricia ou patricia.brum)"
              className="focus-visible:ring-[#005B2E]"
              autoCapitalize="none"
            />
            <p className="text-[11px] text-muted-foreground">
              Identificador único para entrar no sistema (sem espaços, aceita pontos para
              sobrenomes).
            </p>
          </div>
          <div className="space-y-1.5">
            <Label className="text-sm font-semibold text-muted-foreground">
              E-mail (não editável)
            </Label>
            <Input value={user?.email || ''} disabled className="bg-muted/50" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-sm font-semibold">CPF</Label>
              <Input
                value={cpf}
                onChange={(e) => handleCpfChange(e.target.value)}
                placeholder="000.000.000-00"
                className="focus-visible:ring-[#005B2E]"
              />
              {cpfError && <p className="text-xs text-destructive">{cpfError}</p>}
            </div>
            {/* Campo Perfil de Acesso (Perfis e Permissões) */}
            <div className="space-y-1.5">
              <Label className="text-sm font-semibold flex items-center justify-between">
                <span>Perfil de Acesso (Perfis e Permissões)</span>
                <span className="text-[11px] text-[#C69B45] font-medium">
                  Delimita telas & menus
                </span>
              </Label>
              <Select
                value={perfilId}
                onValueChange={(val) => {
                  setPerfilId(val)
                  const chosen = perfis.find((p) => p.id === val)
                  if (chosen) {
                    const c = chosen.code?.toUpperCase()
                    if (
                      ['SUP', 'PADRAO', 'FINANCEIRO', 'COMERCIAL', 'SDR', 'Vendedor'].includes(c)
                    ) {
                      setRole(c)
                    }
                  }
                }}
                disabled={loadingPerfis}
              >
                <SelectTrigger className="border-2 border-[#063D30]/30 focus:ring-[#063D30]">
                  <SelectValue
                    placeholder={loadingPerfis ? 'Carregando perfis...' : 'Selecione o perfil'}
                  />
                </SelectTrigger>
                <SelectContent>
                  {perfis.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-foreground">{p.name || p.code}</span>
                        <span className="text-xs text-muted-foreground font-mono">({p.code})</span>
                        {p.active === false && (
                          <span className="text-[10px] text-destructive bg-destructive/10 px-1 py-0.2 rounded font-medium">
                            Inativo
                          </span>
                        )}
                        {p.code?.toUpperCase() === 'SUP' && (
                          <span className="text-[10px] text-[#C69B45] font-bold">
                            (Acesso Total)
                          </span>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                Define exatamente quais telas e menus o usuário poderá visualizar e operar no ERP.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label className="text-sm font-semibold">Setor</Label>
              <Select value={role} onValueChange={setRole}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PADRAO">Gestão / Administrativo</SelectItem>
                  <SelectItem value="SUP">SUP (Administrador Geral)</SelectItem>
                  <SelectItem value="FINANCEIRO">Financeiro</SelectItem>
                  <SelectItem value="COMERCIAL">Comercial</SelectItem>
                  <SelectItem value="SDR">SDR / Pré-Vendas</SelectItem>
                  <SelectItem value="Vendedor">Vendas / Campo</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-sm font-semibold">Cargo / Função</Label>
            <Input
              value={cargo}
              onChange={(e) => setCargo(e.target.value)}
              placeholder="Ex.: Analista Financeiro, Gerente de Vendas..."
              className="focus-visible:ring-[#005B2E]"
            />
          </div>
          {/* Seção Multiempresa */}
          <div className="space-y-3 rounded-lg border p-3 bg-muted/20">
            <div className="flex items-center justify-between">
              <Label className="text-sm font-semibold flex items-center gap-2">
                <span>Empresas Vinculadas (Multiempresa)</span>
              </Label>
              <span className="text-[11px] text-muted-foreground font-mono">
                {empresasIds.length} selecionada(s)
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Marque as empresas às quais o usuário terá permissão de acesso simultâneo.
            </p>
            <div className="space-y-2">
              {empresas.map((em) => {
                const checked = empresasIds.includes(em.id)
                const isPrimary = (empresaId || empresasIds[0]) === em.id
                return (
                  <label
                    key={em.id}
                    className={`flex items-center justify-between p-2 rounded-md border text-sm cursor-pointer transition-colors ${
                      checked
                        ? 'border-[#005B2E]/40 bg-[#005B2E]/5'
                        : 'border-border/60 hover:bg-muted/40'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            const next = [...empresasIds, em.id]
                            setEmpresasIds(next)
                            if (!empresaId) setEmpresaId(em.id)
                          } else {
                            const next = empresasIds.filter((id) => id !== em.id)
                            setEmpresasIds(next)
                            if (empresaId === em.id) {
                              setEmpresaId(next[0] || '')
                            }
                          }
                        }}
                        className="rounded border-border text-[#005B2E] focus:ring-[#005B2E]"
                      />
                      <span className="font-medium text-foreground">{em.name}</span>
                    </div>
                    {checked && isPrimary && (
                      <span className="text-[10px] bg-[#005B2E]/10 text-[#005B2E] font-bold px-1.5 py-0.5 rounded uppercase">
                        Primária
                      </span>
                    )}
                  </label>
                )
              })}
            </div>

            <div className="pt-2 border-t border-border/50 grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Empresa Padrão / Principal</Label>
                <Select
                  value={empresaId || empresasIds[0] || ''}
                  onValueChange={(v) => {
                    setEmpresaId(v)
                    if (v && !empresasIds.includes(v)) {
                      setEmpresasIds([...empresasIds, v])
                    }
                  }}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Selecione a padrão" />
                  </SelectTrigger>
                  <SelectContent>
                    {empresas
                      .filter((em) => empresasIds.includes(em.id))
                      .map((em) => (
                        <SelectItem key={em.id} value={em.id} className="text-xs">
                          {em.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold">Filial Padrão</Label>
                <Select
                  value={filialId || '_none_'}
                  onValueChange={(v) => setFilialId(v === '_none_' ? '' : v)}
                  disabled={!empresaId && empresasIds.length === 0}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Todas as filiais" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none_" className="text-xs">
                      Todas as filiais
                    </SelectItem>
                    {filiais.map((f) => {
                      const prefix = f.empresa_name ? `[${f.empresa_name}] ` : ''
                      return (
                        <SelectItem key={f.id} value={f.id} className="text-xs">
                          {prefix}
                          {f.name}
                        </SelectItem>
                      )
                    })}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-sm font-semibold">Departamento (opcional)</Label>
            <Input
              value={departamento}
              onChange={(e) => setDepartamento(e.target.value)}
              placeholder="Departamento / Área interna"
              className="focus-visible:ring-[#005B2E]"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-sm font-semibold">
              Tempo de inatividade para deslogar (minutos)
            </Label>
            <Input
              type="number"
              min={1}
              max={480}
              value={inactivityTimeout}
              onChange={(e) => setInactivityTimeout(e.target.value)}
              placeholder="Ex: 480"
              className="focus-visible:ring-[#005B2E]"
            />
            <p className="text-xs text-muted-foreground">
              Define quanto tempo o usuário pode permanecer ocioso antes de ser deslogado
              automaticamente (1 a 480 min). Padrão corporativo Jetro: 480 minutos (8 horas).
            </p>
          </div>
          {/* Opção: Pode vender com desconto acima do permitido (regra Gran Romano) */}
          {showDiscountToggle && (
            <div className="rounded-xl border border-[#C89B3C]/60 bg-[#C89B3C]/10 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <Label
                    htmlFor="edit-pode-desconto-acima"
                    className="text-sm font-bold text-foreground flex items-center gap-1.5 cursor-pointer"
                  >
                    <Percent className="w-4 h-4 text-[#C89B3C]" />
                    <span>Pode vender com desconto acima do permitido</span>
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Quando ativado, este vendedor pode gravar pedidos com desconto superior à alçada
                    — o pedido entra como <strong>pendente de análise comercial</strong> e não pode
                    ser faturado antes da liberação. Disponível apenas para empresas Gran Romano.
                  </p>
                </div>
                <Switch
                  id="edit-pode-desconto-acima"
                  checked={podeDescontoAcima}
                  onCheckedChange={setPodeDescontoAcima}
                  disabled={!discountToggleEditable}
                  className="data-[state=checked]:bg-[#C89B3C]"
                />
              </div>
              {targetIsGranRomano && isSelfEdit && (
                <p className="text-[11px] text-amber-700 dark:text-amber-400">
                  Somente um administrador pode alterar esta marca — o vendedor não pode autorizar a
                  si mesmo.
                </p>
              )}
            </div>
          )}

          {/* Opção: Liberador (quem pode liberar pedidos na Análise Comercial) */}
          {showLiberadorToggle && (
            <div className="rounded-xl border border-[#005B2E]/60 bg-[#005B2E]/5 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <Label
                    htmlFor="edit-liberador"
                    className="text-sm font-bold text-foreground flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#005B2E]" />
                    <span>Liberador</span>
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Quando ativado, este usuário pode liberar pedidos pendentes na tela{' '}
                    <strong>Liberações Comerciais</strong> — apenas nos tipos marcados abaixo.
                  </p>
                </div>
                <Switch
                  id="edit-liberador"
                  checked={liberador}
                  onCheckedChange={(checked) => {
                    setLiberador(checked)
                    if (!checked) setLiberadorTipos([])
                  }}
                  disabled={!liberadorEditable}
                  className="data-[state=checked]:bg-[#005B2E]"
                />
              </div>
              {liberador && (
                <div className="rounded-lg border border-border/60 bg-background/70 p-2.5 space-y-1.5">
                  <Label className="text-xs font-semibold">
                    Tipos de liberação (marque um ou mais)
                  </Label>
                  {RELEASE_TYPES.map((t) => (
                    <label
                      key={t}
                      className="flex items-center gap-2 text-xs cursor-pointer rounded-md px-1.5 py-1 hover:bg-muted/40"
                    >
                      <input
                        type="checkbox"
                        checked={liberadorTipos.includes(t)}
                        onChange={() => toggleLiberadorTipo(t)}
                        disabled={!liberadorEditable}
                        className="rounded border-border text-[#005B2E] focus:ring-[#005B2E]"
                      />
                      <span>{RELEASE_TYPE_LABELS[t]}</span>
                    </label>
                  ))}
                  {liberadorTipos.length === 0 && (
                    <p className="text-[11px] text-amber-700">
                      Nenhum tipo marcado — o usuário ainda não poderá liberar nenhum pedido.
                    </p>
                  )}
                </div>
              )}
              {showLiberadorToggle && isSelfEdit && (
                <p className="text-[11px] text-amber-700 dark:text-amber-400">
                  Somente um administrador pode alterar esta marca — o usuário não pode autorizar a
                  si mesmo.
                </p>
              )}
            </div>
          )}

          {/* Opção: Autorizado a digitar pedidos + naturezas (exclusivo SUP) */}
          {showNaturezasBlock && (
            <div className="rounded-xl border border-sky-500/60 bg-sky-500/5 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <Label
                    htmlFor="edit-autorizado-digitar"
                    className="text-sm font-bold text-foreground flex items-center gap-1.5 cursor-pointer"
                  >
                    <ClipboardList className="w-4 h-4 text-sky-600" />
                    <span>Autorizado a digitar pedidos</span>
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Por padrão, todo usuário/representante/vendedor só digita pedidos de{' '}
                    <strong>venda</strong>. Ao ativar, marque abaixo as naturezas de pedido que este
                    usuário poderá digitar (bonificação, consumo próprio, compra, devolução).
                  </p>
                </div>
                <Switch
                  id="edit-autorizado-digitar"
                  checked={autorizadoDigitar}
                  onCheckedChange={(checked) => {
                    setAutorizadoDigitar(checked)
                    if (!checked) setNaturezasAutorizadas([])
                  }}
                  disabled={!naturezasEditable}
                  className="data-[state=checked]:bg-sky-600"
                />
              </div>
              {autorizadoDigitar && (
                <div className="rounded-lg border border-border/60 bg-background/70 p-2.5 space-y-1.5">
                  <Label className="text-xs font-semibold">
                    Naturezas de pedido autorizadas (marque uma ou mais)
                  </Label>
                  {ORDER_NATUREZAS.map((n) => (
                    <label
                      key={n}
                      className="flex items-center gap-2 text-xs cursor-pointer rounded-md px-1.5 py-1 hover:bg-muted/40"
                    >
                      <input
                        type="checkbox"
                        checked={naturezasAutorizadas.includes(n)}
                        onChange={() => toggleNatureza(n)}
                        disabled={!naturezasEditable}
                        className="rounded border-border text-sky-600 focus:ring-sky-600"
                      />
                      <span>{ORDER_NATUREZA_LABELS[n]}</span>
                    </label>
                  ))}
                  {naturezasAutorizadas.length === 0 && (
                    <p className="text-[11px] text-amber-700">
                      Nenhuma natureza marcada — o usuário poderá digitar apenas pedidos de venda.
                    </p>
                  )}
                </div>
              )}
              {showNaturezasBlock && isSelfEdit && (
                <p className="text-[11px] text-amber-700 dark:text-amber-400">
                  Somente um administrador pode alterar esta marca — o usuário não pode autorizar a
                  si mesmo.
                </p>
              )}
            </div>
          )}

          {/* Opção: Criar nova senha no próximo login */}
          <div className="rounded-xl border border-amber-300/80 bg-amber-50/50 dark:bg-amber-950/20 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <Label
                  htmlFor="edit-force-password"
                  className="text-sm font-bold text-foreground flex items-center gap-1.5 cursor-pointer"
                >
                  <KeyRound className="w-4 h-4 text-amber-600" />
                  <span>Criar nova senha no próximo login</span>
                </Label>
                <p className="text-xs text-muted-foreground">
                  Quando ativado, o usuário deverá obrigatoriamente redefinir sua senha no próximo
                  acesso. A opção será desativada automaticamente após a alteração.
                </p>
              </div>
              <Switch
                id="edit-force-password"
                checked={forcePasswordChange}
                onCheckedChange={setForcePasswordChange}
                className="data-[state=checked]:bg-[#005B2E]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-sm font-semibold">Nova Senha (opcional)</Label>
            <Input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Deixe em branco para manter a atual"
              className="focus-visible:ring-[#005B2E]"
            />
            <ul className="space-y-0.5">
              {getPasswordRuleChecks(newPassword).map((regra) => (
                <li
                  key={regra.label}
                  className={`text-xs flex items-center gap-1.5 ${
                    newPassword
                      ? regra.ok
                        ? 'text-green-600'
                        : 'text-muted-foreground'
                      : 'text-muted-foreground'
                  }`}
                >
                  <span aria-hidden="true">{newPassword && regra.ok ? '✓' : '•'}</span>
                  {regra.label}
                </li>
              ))}
            </ul>
            <p className="text-[11px] text-muted-foreground">{PASSWORD_RULE_SUMMARY}</p>
          </div>
          {/* Campo Senha Atual: aparece APENAS quando o usuário sendo editado é o próprio usuário logado E o campo "Nova senha (opcional)" estiver preenchido */}
          {user && currentUser?.id && user.id === currentUser.id && newPassword.length > 0 && (
            <div className="space-y-1.5">
              <Label className="text-sm font-semibold">Senha Atual (confirmação)</Label>
              <Input
                type="password"
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                placeholder="Digite sua senha atual"
                className="focus-visible:ring-[#005B2E]"
              />
              <p className="text-xs text-muted-foreground">
                Exigida pelo sistema de segurança para confirmar a alteração da sua própria senha.
              </p>
            </div>
          )}
          <div className="space-y-1.5">
            <Label className="text-sm font-semibold">Foto de Perfil</Label>
            <div className="flex items-center gap-3">
              <label className="cursor-pointer flex items-center gap-2 px-3 py-2 border border-border rounded-lg hover:bg-muted/50 transition-colors text-sm">
                <Upload className="w-4 h-4" />
                {avatar ? avatar.name : 'Escolher arquivo'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => setAvatar(e.target.files?.[0] || null)}
                />
              </label>
              {avatar && (
                <Button type="button" variant="ghost" size="sm" onClick={() => setAvatar(null)}>
                  Remover
                </Button>
              )}
            </div>
          </div>
          {error && <p className="text-sm text-destructive flex items-center gap-1">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="bg-[#005B2E] hover:bg-[#01361D] text-white font-bold"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Salvando...
                </>
              ) : (
                'Salvar Alterações'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
