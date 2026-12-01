import pb from '@/lib/pocketbase/client'
import { mergeTenantFilter, withTenantData } from '@/lib/multitenancy'

/** Código FEBRABAN do Banco Daycoval. */
export const DAYCOVAL_BANCO_CODIGO = '707'
export const DAYCOVAL_BANCO_NOME = 'Banco Daycoval S.A.'

/** Configuração Daycoval por empresa (coleção financial_daycoval_config). */
export interface DaycovalConfig {
  id: string
  empresa: string
  empresa_nome: string
  banco_codigo: string
  banco_nome: string
  convenio: string
  agencia: string
  agencia_dv: string
  carteira: string
  conta: string
  conta_dv: string
  operacao: string
  codigo_cedente: string
  codigo_emissao_boleto: number
  multa_percentual: number
  nosso_numero_inicial: string
  nosso_numero_final: string
  nosso_numero_atual: string
  zeros_juros_protesto: boolean
  sigla_arquivo: string
  ativo: boolean
  updated?: string
  [key: string]: unknown
}

/** Título em aberto apto à remessa (espelho de financial_receivables). */
export interface TituloRemessa {
  id: string
  numero_titulo: string
  documento: string
  cliente: string
  data_vencimento: string
  valor_original: string
  valor_atualizado: string
  status: string
}

/**
 * Rascunho de remessa Daycoval (coleção financial_daycoval_remessas).
 * Etapa 1 persiste a SELEÇÃO de títulos; a geração CNAB400 é a Etapa 2.
 */
export interface DaycovalRemessaDraft {
  id: string
  empresa: string
  empresa_nome: string
  status: string
  banco_codigo: string
  titulos: TituloRemessa[]
  quantidade: number
  valor_total: number
  arquivo_nome: string
  gerada_por: string
  observacoes: string
  created?: string
  updated?: string
  [key: string]: unknown
}

const CONFIG_COLLECTION = 'financial_daycoval_config'
const REMESSA_COLLECTION = 'financial_daycoval_remessas'

/**
 * Busca a configuração Daycoval da(s) empresa(s) do usuário logado.
 * Retorna null quando a empresa logada não possui config — as telas usam
 * isso para se ocultarem (o banco está configurado somente para a GR INDÚSTRIA).
 */
export async function getDaycovalConfig(): Promise<DaycovalConfig | null> {
  const merged = mergeTenantFilter('empresa')
  const list = (await pb
    .collection(CONFIG_COLLECTION)
    .getFullList({ filter: merged || undefined, sort: '-created' })) as unknown as DaycovalConfig[]
  return list.length > 0 ? list[0] : null
}

/** Cria ou atualiza a configuração Daycoval da empresa logada (1 registro por empresa). */
export async function saveDaycovalConfig(
  data: Partial<DaycovalConfig>,
  existingId?: string,
): Promise<DaycovalConfig> {
  if (existingId) {
    return (await pb
      .collection(CONFIG_COLLECTION)
      .update(existingId, data as Record<string, unknown>)) as unknown as DaycovalConfig
  }
  const tenantData = withTenantData(
    { ...data, banco_codigo: DAYCOVAL_BANCO_CODIGO, banco_nome: DAYCOVAL_BANCO_NOME },
    'empresa',
  )
  return (await pb
    .collection(CONFIG_COLLECTION)
    .create(tenantData as Record<string, unknown>)) as unknown as DaycovalConfig
}

/**
 * Lista títulos EM ABERTO aptos à remessa Daycoval da empresa logada
 * (coleção financeira real: financial_receivables). Exclui liquidados/cancelados.
 */
export async function getTitulosParaRemessa(): Promise<TituloRemessa[]> {
  const merged = mergeTenantFilter(
    'empresa',
    "status != 'recebido' && status != 'pago' && status != 'cancelado' && status != 'liquidado'",
  )
  const list = (await pb.collection('financial_receivables').getFullList({
    filter: merged || undefined,
    sort: 'data_vencimento',
  })) as unknown as Array<Record<string, unknown>>
  return list.map((r) => ({
    id: String(r.id),
    numero_titulo: String(r.numero_titulo || ''),
    documento: String(r.numero_nota_fiscal || r.numero_pedido || r.documento_origem || ''),
    cliente: String(r.cliente || ''),
    data_vencimento: String(r.data_vencimento || ''),
    valor_original: String(r.valor_original || '0'),
    valor_atualizado: String(r.valor_atualizado || r.valor_original || '0'),
    status: String(r.status || ''),
  }))
}

/** Busca o rascunho de remessa em aberto (status 'rascunho') da empresa logada. */
export async function getDaycovalRemessaRascunho(): Promise<DaycovalRemessaDraft | null> {
  const merged = mergeTenantFilter('empresa', "status = 'rascunho'")
  const list = (await pb
    .collection(REMESSA_COLLECTION)
    .getFullList({
      filter: merged || undefined,
      sort: '-created',
    })) as unknown as DaycovalRemessaDraft[]
  return list.length > 0 ? list[0] : null
}

/** Salva a seleção de títulos como rascunho persistido da remessa Daycoval. */
export async function saveDaycovalRemessa(
  draft: Partial<DaycovalRemessaDraft>,
  existingId?: string,
): Promise<DaycovalRemessaDraft> {
  if (existingId) {
    return (await pb
      .collection(REMESSA_COLLECTION)
      .update(existingId, draft as Record<string, unknown>)) as unknown as DaycovalRemessaDraft
  }
  const tenantData = withTenantData(
    { ...draft, status: draft.status || 'rascunho', banco_codigo: DAYCOVAL_BANCO_CODIGO },
    'empresa',
  )
  return (await pb
    .collection(REMESSA_COLLECTION)
    .create(tenantData as Record<string, unknown>)) as unknown as DaycovalRemessaDraft
}

/**
 * Gera o nome do arquivo de remessa no padrão acordado com o banco:
 * sigla + DD + MM + sequência do dia (ex.: DAY18111.TXT). A Etapa 2 usa
 * este nome na geração do CNAB400.
 */
export function gerarNomeArquivoRemessa(
  sigla: string,
  sequenciaDoDia: number,
  agora = new Date(),
): string {
  const dd = String(agora.getDate()).padStart(2, '0')
  const mm = String(agora.getMonth() + 1).padStart(2, '0')
  return `${sigla}${dd}${mm}${sequenciaDoDia}.TXT`
}
