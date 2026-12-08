import pb from '@/lib/pocketbase/client'

export interface ClienteOption {
  id: string
  nome: string
  documento: string
}

/**
 * Busca clientes cadastrados (coleção partners, cliente = true) para o
 * autocomplete do modal "Novo Título a Receber". A busca é feita por nome
 * (razão social / nome fantasia / nome completo), documento (CNPJ/CPF) e
 * código oficial, já filtrada pelo tipo "Cliente".
 */
export async function searchClientesReceber(term: string, limit = 12): Promise<ClienteOption[]> {
  const t = term.trim()
  let filter = 'cliente = true'
  if (t) {
    const esc = t.replace(/"/g, '\\"')
    filter +=
      ` && (company_name ~ "${esc}" || trade_name ~ "${esc}" || full_name ~ "${esc}"` +
      ` || cnpj ~ "${esc}" || cpf ~ "${esc}" || codigo_oficial ~ "${esc}")`
  }
  try {
    const rows = (await pb.collection('partners').getList(1, limit, {
      filter,
      sort: 'company_name',
    })) as { items: Array<Record<string, unknown>> }
    return rows.items.map((r) => {
      const doc = String(r.cnpj || r.cpf || '').trim()
      return {
        id: String(r.id),
        nome: String(r.company_name || r.full_name || r.trade_name || '(sem nome)').trim(),
        documento: doc,
      }
    })
  } catch {
    return []
  }
}

/**
 * Gera o próximo número de título a receber no SERVIDOR (contador atômico em
 * numerations + dedupe), ex.: PRV-PV-000009. O campo no modal é somente
 * leitura — o número nunca é escolhido pelo usuário.
 */
export async function getNextNumeroTitulo(): Promise<string> {
  const res = (await pb.send('/backend/v1/financial/receivable-numero/next', {
    method: 'GET',
  })) as { number?: string }
  return res?.number || ''
}
