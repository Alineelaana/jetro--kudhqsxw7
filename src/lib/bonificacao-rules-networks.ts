/**
 * bonificacao-rules.ts — extensão REDES DE CLIENTES (coleção client_networks).
 * Mantém a regra matriz/filial existente (rede_clientes_id + CNPJ raiz) e
 * passa a aceitar como "mesma rede" clientes vinculados à mesma rede da
 * feature "Redes de Clientes" (member_ids de client_networks).
 */
import { sameNetwork } from './bonificacao-rules'
import type { SalesOrderRecord } from './sales-types'

export interface ClientNetworkLite {
  id: string
  member_ids: string[]
}

/**
 * Resolve o id da rede (feature Redes de Clientes) de um cliente.
 * `networks` = redes carregadas de client_networks.
 */
export function resolveClientNetworkId(
  partnerId: string | undefined | null,
  networks: ClientNetworkLite[],
): string {
  const pid = String(partnerId || '')
  if (!pid) return ''
  const hit = networks.find((n) => (n.member_ids || []).includes(pid))
  return hit ? hit.id : ''
}

/**
 * Mesma rede considerando client_networks:
 * 1) mesma rede_clientes_id (legado, matriz/filial);
 * 2) mesmo CNPJ raiz (legado);
 * 3) ambos membros da MESMA rede em client_networks.
 */
export function sameNetworkExtended(
  a: { id?: string; rede_clientes_id?: unknown; customer_cnpj?: unknown },
  b: { id?: string; rede_clientes_id?: unknown; customer_cnpj?: unknown },
  networks: ClientNetworkLite[],
): boolean {
  const legado = sameNetwork(
    { rede_clientes_id: a.rede_clientes_id, customer_cnpj: a.customer_cnpj },
    { rede_clientes_id: b.rede_clientes_id, customer_cnpj: b.customer_cnpj },
  )
  if (legado) return true
  const netA = resolveClientNetworkId(a.id, networks)
  const netB = resolveClientNetworkId(b.id, networks)
  return netA !== '' && netA === netB
}
