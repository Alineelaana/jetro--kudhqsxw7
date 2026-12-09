import pb from '@/lib/pocketbase/client'

export interface CommercialUser {
  /** Id do REGISTRO em `representantes` ou `vendedores` (não de `users`). */
  id: string
  code: string
  name: string
  email: string
  /** 'representante' | 'vendedor' */
  tipo: string
  /** Vínculo com `users` preservado quando existir (responsible_user). */
  responsible_user_id: string
  responsible_user_name: string
  role: string
  cargo: string
  departamento: string
}

/**
 * Cadastros elegíveis a Responsáveis Comerciais (RCA / Televendas / Digital).
 *
 * Fonte: os registros ATIVOS das coleções `representantes` e `vendedores` em
 * si — o RCA de um parceiro é o representante/vendedor cadastrado (ex.:
 * Daniella, Rogério), e não o usuário responsável pelo cadastro dele. Nunca
 * lista a coleção `users` inteira.
 *
 * A rota autenticada `/backend/v1/commercial-users` (hook
 * pocketbase/hooks/commercial-users-list.js) devolve cada cadastro com o
 * vínculo com `users` (responsible_user) resolvido quando existir, e aplica
 * o escopo da empresa ativa.
 */
export async function getCommercialUsers(empresaId?: string): Promise<CommercialUser[]> {
  try {
    const query = empresaId ? `?empresa=${encodeURIComponent(empresaId)}` : ''
    const res = await pb.send<{ items: CommercialUser[] }>(`/backend/v1/commercial-users${query}`, {
      method: 'GET',
    })
    return res?.items ?? []
  } catch {
    // Fallback defensivo: se a rota não responder, lista vazia em vez de
    // expor todos os usuários (comportamento anterior, incorreto).
    return []
  }
}

export async function getUserById(id: string): Promise<CommercialUser | null> {
  try {
    const u = await pb.collection('users').getOne(id)
    return {
      id: u.id,
      code: '',
      name: u.name || u.email || '',
      email: u.email || '',
      tipo: '',
      responsible_user_id: '',
      responsible_user_name: '',
      role: u.role || '',
      cargo: u.cargo || '',
      departamento: u.departamento || '',
    }
  } catch {
    return null
  }
}
