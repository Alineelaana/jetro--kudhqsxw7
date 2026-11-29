import pb from '@/lib/pocketbase/client'
import { translatePbMessage } from '@/lib/pocketbase/translate'

/** Rótulos amigáveis (pt-BR) dos campos de usuário exibidos em mensagens de erro. */
export const USER_FIELD_LABELS: Record<string, string> = {
  verified: 'Verificação de e-mail',
  email: 'E-mail',
  password: 'Senha',
  passwordConfirm: 'Confirmação de senha',
  password_confirm: 'Confirmação de senha',
  oldPassword: 'Senha atual',
  old_password: 'Senha atual',
  name: 'Nome',
  login: 'Login',
  cpf: 'CPF',
  avatar: 'Foto de Perfil',
  role: 'Papel de acesso',
  perfil_id: 'Perfil de acesso',
  perfil_acesso: 'Perfil de acesso',
  empresa_id: 'Empresa',
  empresas_ids: 'Empresas Vinculadas',
  filial_id: 'Filial Padrão',
  codigo: 'Código',
  active: 'Situação',
  inactivity_timeout_minutes: 'Tempo de inatividade para deslogar',
  force_password_change: 'Criar nova senha no próximo login',
  must_change_password: 'Criar nova senha no próximo login',
  cargo: 'Cargo',
  departamento: 'Departamento',
}

export interface CreateUserData {
  name: string
  email: string
  login?: string
  password: string
  role: string
  codigo?: number
  perfil_id?: string
  perfil_acesso?: string
  cpf?: string
  avatar?: File | null
  active?: boolean
  empresa_id?: string
  empresas_ids?: string[]
  filial_id?: string
  departamento?: string
  cargo?: string
  inactivity_timeout_minutes?: number
  force_password_change?: boolean
  /** Autoriza o vendedor a vender com desconto acima do permitido (regra Gran Romano). */
  pode_desconto_acima?: boolean
  /** Marca "Liberador": usuário pode liberar pedidos na Análise Comercial (só SUP edita). */
  liberador?: boolean
  /** Tipos de liberação autorizados (json): bonificacao, consumo_proprio, desconto_acima, restricao_financeira, flex. */
  liberador_tipos?: string
  /** Flag "Autorizado a digitar pedidos" (só SUP edita). Sem a flag, só digita as naturezas autorizadas. */
  autorizado_digitar_pedidos?: boolean
  /** Naturezas autorizadas (json): venda, bonificacao, consumo_proprio, compra, devolucao. */
  naturezas_autorizadas?: string
}

export async function getUsers() {
  return pb.collection('users').getFullList({
    sort: 'codigo,created',
    expand: 'perfil_id',
  })
}

export async function getNextUserCodigo(): Promise<number> {
  try {
    const list = await pb.collection('users').getList(1, 1, {
      sort: '-codigo',
      filter: 'codigo > 0',
      fields: 'codigo',
    })
    if (list.items.length > 0 && typeof list.items[0].codigo === 'number') {
      return list.items[0].codigo + 1
    }
  } catch (err) {
    console.warn('Erro ao obter próximo código de usuário:', err)
  }
  return 8
}

export async function createUser(data: CreateUserData): Promise<void> {
  // Validação prévia de senha mínima
  if (!data.password || data.password.length < 8) {
    throw new UserCreateError('A senha deve ter no mínimo 8 caracteres.', {
      field: 'password',
    })
  }

  // Validação prévia de tamanho de avatar (máximo 2MB)
  if (data.avatar && data.avatar instanceof File && data.avatar.size > 2 * 1024 * 1024) {
    const sizeMb = (data.avatar.size / (1024 * 1024)).toFixed(1)
    throw new UserCreateError(
      `A foto de perfil excede o limite de 2MB (arquivo selecionado: ${sizeMb}MB). Escolha uma imagem menor.`,
      { field: 'avatar' },
    )
  }

  const recordData: Record<string, unknown> = {
    name: data.name,
    email: data.email,
    password: data.password,
    passwordConfirm: data.password,
    role: data.role,
    cpf: data.cpf || '',
    active: data.active !== undefined ? data.active : true,
    inactivity_timeout_minutes:
      typeof data.inactivity_timeout_minutes === 'number' && data.inactivity_timeout_minutes > 0
        ? data.inactivity_timeout_minutes
        : 480, // Padrão institucional Jetro: 8 horas (480 min)
    force_password_change: !!data.force_password_change,
    must_change_password: !!data.force_password_change,
  }
  if (typeof data.codigo === 'number' && data.codigo > 0) {
    recordData.codigo = data.codigo
  } else {
    recordData.codigo = await getNextUserCodigo()
  }
  if (data.login) {
    const cleanLogin = data.login.trim().toLowerCase()
    recordData.login = cleanLogin

    // Validação preventiva global de login único entre empresas
    const taken = await isLoginTakenGlobally(cleanLogin)
    if (taken) {
      throw new UserCreateError(
        'Este login já está em uso por outra empresa do grupo. Escolha um login diferente.',
        { field: 'login' },
      )
    }
  }
  if (data.avatar) {
    recordData.avatar = data.avatar
  }
  if (data.perfil_id !== undefined) recordData.perfil_id = data.perfil_id
  if (data.perfil_acesso !== undefined) recordData.perfil_acesso = data.perfil_acesso
  if (data.empresa_id !== undefined) recordData.empresa_id = data.empresa_id
  if (data.empresas_ids !== undefined) recordData.empresas_ids = data.empresas_ids
  if (data.filial_id !== undefined) recordData.filial_id = data.filial_id
  if (data.departamento !== undefined) recordData.departamento = data.departamento
  if (data.cargo !== undefined) recordData.cargo = data.cargo
  if (data.pode_desconto_acima !== undefined) {
    recordData.pode_desconto_acima = !!data.pode_desconto_acima
  }
  if (data.autorizado_digitar_pedidos !== undefined) {
    recordData.autorizado_digitar_pedidos = !!data.autorizado_digitar_pedidos
    // Sem a flag ativa, zera as naturezas autorizadas
    if (!data.autorizado_digitar_pedidos) {
      recordData.naturezas_autorizadas = '[]'
    }
  }
  if (data.naturezas_autorizadas !== undefined) {
    recordData.naturezas_autorizadas = data.naturezas_autorizadas
  }
  if (data.liberador !== undefined) {
    recordData.liberador = !!data.liberador
    // Sem a marca ativa, zera os tipos autorizados
    if (!data.liberador) {
      recordData.liberador_tipos = '[]'
    }
  }
  if (data.liberador_tipos !== undefined) {
    recordData.liberador_tipos = data.liberador_tipos
  }

  let createdRecord: any
  try {
    createdRecord = await pb.collection('users').create(recordData)
  } catch (err: any) {
    const responseData = err?.response?.data || {}
    const errMessage = String(err?.message || '').toLowerCase()
    const rawDataStr = JSON.stringify(responseData).toLowerCase()

    if (
      responseData.login ||
      rawDataStr.includes('"login"') ||
      errMessage.includes('login') ||
      rawDataStr.includes('validation_not_unique') ||
      rawDataStr.includes('login_already_taken') ||
      errMessage.includes('unique')
    ) {
      throw new UserCreateError(
        'Este login já está em uso por outra empresa do grupo. Escolha um login diferente.',
        {
          field: 'login',
          response: err?.response,
        },
      )
    }

    if (responseData.cpf || rawDataStr.includes('"cpf"') || errMessage.includes('cpf')) {
      throw new UserCreateError('CPF já cadastrado.', {
        field: 'cpf',
        response: err?.response,
      })
    }

    if (responseData.email || rawDataStr.includes('"email"') || errMessage.includes('email')) {
      throw new UserCreateError('E-mail já cadastrado.', {
        field: 'email',
        response: err?.response,
      })
    }

    // Extrair mensagens detalhadas campo a campo do PocketBase, traduzidas (pt-BR)
    // e com rótulo amigável — nunca texto cru tipo "verified: Values don't match."
    const errorDetails: string[] = []
    let firstErrorField: string | undefined
    if (responseData && typeof responseData === 'object') {
      for (const [fKey, fVal] of Object.entries(responseData)) {
        if (fVal && typeof fVal === 'object' && 'message' in (fVal as any)) {
          if (!firstErrorField) firstErrorField = fKey
          const fieldLabel = USER_FIELD_LABELS[fKey] || fKey
          const translated = translatePbMessage((fVal as any).message)
          errorDetails.push(`${fieldLabel}: ${translated}`)
        }
      }
    }

    const detailedMsg =
      errorDetails.length > 0
        ? errorDetails.join(' | ')
        : translatePbMessage(err?.response?.message || '') ||
          err?.response?.message ||
          err?.message ||
          'Erro ao criar usuário. Tente novamente.'

    console.error('[createUser] Falha ao criar usuário:', {
      status: err?.status,
      message: err?.message,
      data: responseData,
      details: detailedMsg,
    })

    throw new UserCreateError(detailedMsg, {
      field: firstErrorField,
      response: err?.response,
    })
  }

  // Sincronizar collection 'usuarios_empresas' caso exista
  // (a criação do vínculo NUNCA pode falhar em silêncio: sem usuário gravado e
  // vinculado de fato não há sucesso — sem toast falso e sem usuário órfão)
  const targetEmpresas =
    data.empresas_ids && data.empresas_ids.length > 0
      ? data.empresas_ids
      : data.empresa_id
        ? [data.empresa_id]
        : []

  if (targetEmpresas.length === 0) {
    // Sem empresa informada não há vínculo: reverter a criação para não deixar
    // usuário gravado sem empresa (estado inconsistente na listagem multiempresa)
    await pb.collection('users').delete(createdRecord.id)
    throw new UserCreateError(
      'Nenhuma empresa vinculada informada para o usuário. Selecione ao menos uma empresa e tente novamente.',
      { field: 'empresa_id' },
    )
  }

  for (const empId of targetEmpresas) {
    try {
      await pb.collection('usuarios_empresas').create({
        usuario: createdRecord.id,
        empresa: empId,
        filial_padrao: data.filial_id || '',
        ativo: true,
      })
    } catch (err: any) {
      // ROLLBACK: remover o usuário recém-criado para não deixar órfão
      // (sem vínculo com empresa o usuário ficaria inutilizável e invisível
      // nas telas com escopo multiempresa)
      try {
        await pb.collection('users').delete(createdRecord.id)
      } catch (rollbackErr) {
        console.error('[createUser] Falha ao reverter usuário órfão:', rollbackErr)
      }

      const responseData = err?.response?.data || {}
      const errMessage = String(err?.response?.message || err?.message || '')
      console.error('[createUser] Falha ao vincular usuário à empresa:', {
        empresa: empId,
        status: err?.status,
        message: errMessage,
        data: responseData,
      })

      throw new UserCreateError(
        `Usuário criado, mas o vínculo com a empresa falhou e foi revertido. ` +
          `Detalhe: ${translatePbMessage(errMessage) || errMessage || 'erro desconhecido'}. ` +
          'Tente novamente.',
        { field: 'empresa_id', response: err?.response },
      )
    }
  }
}

export async function updateUserActiveStatus(userId: string, active: boolean): Promise<void> {
  await pb.collection('users').update(userId, { active })
}

export interface UpdateUserData {
  name?: string
  email?: string
  login?: string
  role?: string
  codigo?: number
  perfil_id?: string
  perfil_acesso?: string
  cpf?: string
  password?: string
  passwordConfirm?: string
  oldPassword?: string
  avatar?: File | null
  active?: boolean
  empresa_id?: string
  empresas_ids?: string[]
  filial_id?: string
  departamento?: string
  cargo?: string
  inactivity_timeout_minutes?: number
  force_password_change?: boolean
  /** Autoriza o vendedor a vender com desconto acima do permitido (regra Gran Romano). */
  pode_desconto_acima?: boolean
  /** Marca "Liberador": usuário pode liberar pedidos na Análise Comercial (só SUP edita). */
  liberador?: boolean
  /** Tipos de liberação autorizados (json): bonificacao, consumo_proprio, desconto_acima, restricao_financeira. */
  liberador_tipos?: string
  /** Exceção: usuário pode digitar pedidos fora de "venda" (só SUP edita). */
  autorizado_digitar_pedidos?: boolean
  /** Naturezas autorizadas (json): bonificacao, consumo_proprio, compra, devolucao. */
  naturezas_autorizadas?: string
}

export class UserUpdateError extends Error {
  code?: string
  field?: string
  response?: unknown

  constructor(message: string, options?: { code?: string; field?: string; response?: unknown }) {
    super(message)
    this.name = 'UserUpdateError'
    this.code = options?.code
    this.field = options?.field
    this.response = options?.response
  }
}

export class UserCreateError extends Error {
  code?: string
  field?: string
  response?: unknown

  constructor(message: string, options?: { code?: string; field?: string; response?: unknown }) {
    super(message)
    this.name = 'UserCreateError'
    this.code = options?.code
    this.field = options?.field
    this.response = options?.response
  }
}

/**
 * Validação prévia de unicidade de login entre todas as empresas vinculadas (case-insensitive).
 * Retorna true se o login já estiver em uso por outro usuário.
 */
export async function isLoginTakenGlobally(
  login: string,
  excludeUserId?: string,
): Promise<boolean> {
  const cleanLogin = (login || '').trim().toLowerCase()
  if (!cleanLogin) return false

  try {
    const filter = excludeUserId
      ? `id != "${excludeUserId}" && login ~ "${cleanLogin}"`
      : `login ~ "${cleanLogin}"`
    const list = await pb.collection('users').getList(1, 10, {
      filter,
      fields: 'id,login',
    })
    return list.items.some(
      (u) =>
        (!excludeUserId || u.id !== excludeUserId) &&
        (u.login || '').trim().toLowerCase() === cleanLogin,
    )
  } catch (err) {
    console.warn('Erro ao verificar disponibilidade de login:', err)
    return false
  }
}

export async function updateUser(userId: string, data: UpdateUserData): Promise<void> {
  const recordData: Record<string, unknown> = {}
  if (data.name !== undefined) recordData.name = data.name
  if (data.email !== undefined) recordData.email = data.email
  if (data.login !== undefined) {
    const cleanLogin = data.login.trim().toLowerCase()
    recordData.login = cleanLogin

    // Validação preventiva global de login único entre empresas (ignorando o próprio usuário)
    if (cleanLogin) {
      const taken = await isLoginTakenGlobally(cleanLogin, userId)
      if (taken) {
        throw new UserUpdateError(
          'Este login já está em uso por outra empresa do grupo. Escolha um login diferente.',
          { field: 'login' },
        )
      }
    }
  }
  if (data.role !== undefined) recordData.role = data.role
  if (data.perfil_id !== undefined) recordData.perfil_id = data.perfil_id
  if (data.perfil_acesso !== undefined) recordData.perfil_acesso = data.perfil_acesso
  if (data.cpf !== undefined) recordData.cpf = data.cpf
  if (data.active !== undefined) recordData.active = data.active
  if (data.force_password_change !== undefined) {
    recordData.force_password_change = !!data.force_password_change
    recordData.must_change_password = !!data.force_password_change
  }
  if (data.inactivity_timeout_minutes !== undefined) {
    recordData.inactivity_timeout_minutes = data.inactivity_timeout_minutes
  }
  if (data.password) {
    recordData.password = data.password
    recordData.passwordConfirm = data.passwordConfirm || data.password
  }
  if (data.oldPassword) {
    recordData.oldPassword = data.oldPassword
  }
  if (data.avatar) {
    recordData.avatar = data.avatar
  }
  if (data.empresa_id !== undefined) recordData.empresa_id = data.empresa_id
  if (data.empresas_ids !== undefined) recordData.empresas_ids = data.empresas_ids
  if (data.filial_id !== undefined) recordData.filial_id = data.filial_id
  if (data.departamento !== undefined) recordData.departamento = data.departamento
  if (data.cargo !== undefined) recordData.cargo = data.cargo
  if (data.pode_desconto_acima !== undefined) {
    recordData.pode_desconto_acima = !!data.pode_desconto_acima
  }
  if (data.liberador !== undefined) {
    recordData.liberador = !!data.liberador
    // Sem a marca ativa, zera os tipos autorizados
    if (!data.liberador) {
      recordData.liberador_tipos = '[]'
    }
  }
  if (data.liberador_tipos !== undefined) {
    recordData.liberador_tipos = data.liberador_tipos
  }
  if (data.autorizado_digitar_pedidos !== undefined) {
    recordData.autorizado_digitar_pedidos = !!data.autorizado_digitar_pedidos
    // Sem a exceção ativa, zera as naturezas autorizadas
    if (!data.autorizado_digitar_pedidos) {
      recordData.naturezas_autorizadas = '[]'
    }
  }
  if (data.naturezas_autorizadas !== undefined) {
    recordData.naturezas_autorizadas = data.naturezas_autorizadas
  }

  try {
    await pb.collection('users').update(userId, recordData)
  } catch (err: any) {
    // Tratamento e propagação tipada sem tocar na sessão
    const responseData = err?.response?.data || {}
    const errMessage = String(err?.message || '').toLowerCase()
    const rawDataStr = JSON.stringify(responseData).toLowerCase()

    // 1. Senha atual inválida/incorreta
    if (
      responseData.oldPassword ||
      responseData.old_password ||
      rawDataStr.includes('oldpassword') ||
      rawDataStr.includes('old_password') ||
      errMessage.includes('oldpassword') ||
      errMessage.includes('old_password')
    ) {
      throw new UserUpdateError('Senha atual incorreta.', {
        field: 'oldPassword',
        response: err?.response,
      })
    }

    // 2. Duplicidade de login (global entre empresas)
    if (
      responseData.login ||
      rawDataStr.includes('"login"') ||
      errMessage.includes('login') ||
      rawDataStr.includes('validation_not_unique') ||
      rawDataStr.includes('login_already_taken') ||
      errMessage.includes('unique')
    ) {
      throw new UserUpdateError(
        'Este login já está em uso por outra empresa do grupo. Escolha um login diferente.',
        {
          field: 'login',
          response: err?.response,
        },
      )
    }

    // 3. Duplicidade de CPF
    if (responseData.cpf || rawDataStr.includes('"cpf"') || errMessage.includes('cpf')) {
      throw new UserUpdateError('CPF já cadastrado.', {
        field: 'cpf',
        response: err?.response,
      })
    }

    // 4. E-mail já cadastrado
    if (responseData.email || rawDataStr.includes('"email"') || errMessage.includes('email')) {
      throw new UserUpdateError('E-mail já cadastrado.', {
        field: 'email',
        response: err?.response,
      })
    }

    // Mensagens campo a campo traduzidas (pt-BR), com rótulo amigável — nunca texto cru
    const updateDetails: string[] = []
    let firstField: string | undefined
    if (responseData && typeof responseData === 'object') {
      for (const [fKey, fVal] of Object.entries(responseData)) {
        if (fVal && typeof fVal === 'object' && 'message' in (fVal as any)) {
          if (!firstField) firstField = fKey
          const fieldLabel = USER_FIELD_LABELS[fKey] || fKey
          const translated = translatePbMessage((fVal as any).message)
          updateDetails.push(`${fieldLabel}: ${translated}`)
        }
      }
    }

    const fallbackMsg =
      updateDetails.length > 0
        ? updateDetails.join(' | ')
        : translatePbMessage(err?.response?.message || '') ||
          err?.response?.message ||
          err?.message ||
          'Erro ao atualizar usuário. Tente novamente.'
    throw new UserUpdateError(fallbackMsg, {
      field: firstField,
      response: err?.response,
    })
  }

  // Sincronizar collection 'usuarios_empresas' se empresas_ids foi informado
  if (data.empresas_ids !== undefined) {
    try {
      const existing = await pb.collection('usuarios_empresas').getFullList({
        filter: `usuario = "${userId}"`,
      })
      const existingEmpresas = existing.map((r) => r.empresa as string)

      // Criar novos vínculos
      for (const empId of data.empresas_ids) {
        if (!existingEmpresas.includes(empId)) {
          await pb.collection('usuarios_empresas').create({
            usuario: userId,
            empresa: empId,
            filial_padrao: data.filial_id || '',
            ativo: true,
          })
        }
      }

      // Desvincular empresas removidas
      for (const rec of existing) {
        if (!data.empresas_ids.includes(rec.empresa as string)) {
          await pb.collection('usuarios_empresas').delete(rec.id)
        }
      }
    } catch {
      /* intentionally ignored */
    }
  }
}

export async function resetUserPassword(userId: string, newPassword: string): Promise<void> {
  await pb.collection('users').update(userId, {
    password: newPassword,
    passwordConfirm: newPassword,
  })
}

export async function updateAttendantStatus(userId: string, status: string): Promise<void> {
  await pb.collection('users').update(userId, { attendant_status: status })
}

export async function deleteUser(id: string): Promise<void> {
  await pb.collection('users').delete(id)
}

export interface FilialRecord {
  id: string
  name: string
  code?: string
  empresa_name?: string
  active?: boolean
}

export async function getEmpresas() {
  return pb.collection('empresas').getFullList({ sort: 'name' })
}

export async function getFiliais(empresaFilter?: string | string[]): Promise<FilialRecord[]> {
  try {
    const list = await pb.collection('filiais').getFullList<FilialRecord>({
      sort: 'name',
    })

    if (!empresaFilter) {
      return list
    }

    const filters = (Array.isArray(empresaFilter) ? empresaFilter : [empresaFilter])
      .map((item) => String(item || '').trim())
      .filter(Boolean)

    if (filters.length === 0) {
      return list
    }

    // Mapear IDs de empresas para os respectivos nomes para aceitar filtro tanto por ID quanto por nome
    const companyNamesMap: Record<string, string> = {}
    try {
      const empresas = await pb.collection('empresas').getFullList({ fields: 'id,name' })
      for (const emp of empresas) {
        if (emp.id && emp.name) {
          companyNamesMap[emp.id.toLowerCase()] = String(emp.name).trim().toLowerCase()
        }
      }
    } catch {
      /* intentionally ignored */
    }

    const targetNamesLower = new Set<string>()
    for (const f of filters) {
      const lower = f.toLowerCase()
      targetNamesLower.add(lower)
      if (companyNamesMap[lower]) {
        targetNamesLower.add(companyNamesMap[lower])
      }
    }

    return list.filter((filial) => {
      const filEmpresaLower = String(filial.empresa_name || '')
        .trim()
        .toLowerCase()
      return targetNamesLower.has(filEmpresaLower)
    })
  } catch (err) {
    console.warn('Erro ao obter filiais:', err)
    return []
  }
}
