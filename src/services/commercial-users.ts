import pb from '@/lib/pocketbase/client'

export interface CommercialUser {
  id: string
  name: string
  email: string
  role: string
  cargo: string
  departamento: string
}

/**
 * Usuários elegíveis a Responsáveis Comerciais (RCA / Televendas / Digital).
 *
 * Fonte: coleções `representantes` e `vendedores` — só são elegíveis os
 * usuários vinculados ao campo `responsible_user` de um registro ATIVO
 * dessas coleções. Nunca lista a coleção `users` inteira.
 *
 * A correspondência é feita pelo nome do usuário (`responsible_user` é um
 * campo de texto com o nome, ex.: "Aline Lana"), resolvendo os nomes via
 * rota de servidor autenticada `/backend/v1/commercial-users`, que cruza
 * as duas coleções e só devolve os vinculados.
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
      name: u.name || u.email || '',
      email: u.email || '',
      role: u.role || '',
      cargo: u.cargo || '',
      departamento: u.departamento || '',
    }
  } catch {
    return null
  }
}
