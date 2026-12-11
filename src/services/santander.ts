import pb from '@/lib/pocketbase/client'
import { mergeTenantFilter, withTenantData } from '@/lib/multitenancy'

/** Código FEBRABAN do Banco Santander. */
export const SANTANDER_BANCO_CODIGO = '033'
export const SANTANDER_BANCO_NOME = 'Banco Santander (Brasil) S.A.'

/** Configuração Santander por empresa (coleção financial_santander_config). */
export interface SantanderConfig {
  id: string
  empresa: string
  empresa_nome: string
  banco_codigo: string
  banco_nome: string
  convenio: string
  codigo_transmissao: string
  complemento: string
  agencia: string
  agencia_dv: string
  carteira: string
  carteira_alternativa: string
  conta: string
  conta_dv: string
  codigo_emissao_boleto: number
  multa_percentual: number
  nosso_numero_inicial: string
  nosso_numero_final: string
  nosso_numero_atual: string
  sigla_arquivo: string
  observacoes: string
  ativo: boolean
  updated?: string
  [key: string]: unknown
}

/**
 * Rascunho/remessa Santander (coleção financial_santander_remessas).
 * Etapa 1 persiste a SELEÇÃO de títulos; a geração CNAB400 é a Etapa 2.
 */
export interface SantanderRemessaDraft {
  id: string
  empresa: string
  empresa_nome: string
  status: string
  banco_codigo: string
  titulos: Array<Record<string, unknown>>
  quantidade: number
  valor_total: number
  arquivo_nome: string
  sequencia_dia?: number
  conteudo_arquivo?: string
  gerada_em?: string
  gerada_por: string
  observacoes: string
  created?: string
  updated?: string
  [key: string]: unknown
}

const CONFIG_COLLECTION = 'financial_santander_config'
const REMESSA_COLLECTION = 'financial_santander_remessas'

/**
 * Busca a configuração Santander da(s) empresa(s) do usuário logado.
 * Retorna null quando a empresa logada não possui config — as telas usam
 * isso para se ocultarem (o banco está configurado somente para a GR INDÚSTRIA).
 */
export async function getSantanderConfig(): Promise<SantanderConfig | null> {
  const merged = mergeTenantFilter('empresa')
  const list = (await pb
    .collection(CONFIG_COLLECTION)
    .getFullList({ filter: merged || undefined, sort: '-created' })) as unknown as SantanderConfig[]
  return list.length > 0 ? list[0] : null
}

/** Cria ou atualiza a configuração Santander da empresa logada (1 registro por empresa). */
export async function saveSantanderConfig(
  data: Partial<SantanderConfig>,
  existingId?: string,
): Promise<SantanderConfig> {
  if (existingId) {
    return (await pb
      .collection(CONFIG_COLLECTION)
      .update(existingId, data as Record<string, unknown>)) as unknown as SantanderConfig
  }
  const tenantData = withTenantData(
    { ...data, banco_codigo: SANTANDER_BANCO_CODIGO, banco_nome: SANTANDER_BANCO_NOME },
    'empresa',
  )
  return (await pb
    .collection(CONFIG_COLLECTION)
    .create(tenantData as Record<string, unknown>)) as unknown as SantanderConfig
}

/** Remessas já finalizadas (status 'gerada') para o Histórico de Remessas Santander. */
export async function getRemessasGeradasSantander(): Promise<SantanderRemessaDraft[]> {
  const merged = mergeTenantFilter('empresa', "status = 'gerada'")
  return (await pb.collection(REMESSA_COLLECTION).getFullList({
    filter: merged || undefined,
    sort: '-gerada_em',
  })) as unknown as SantanderRemessaDraft[]
}
