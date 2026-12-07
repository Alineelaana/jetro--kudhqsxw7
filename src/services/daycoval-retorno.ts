import pb from '@/lib/pocketbase/client'
import { mergeTenantFilter, withTenantData } from '@/lib/multitenancy'
import type { DaycovalConfig } from './daycoval'

/** Coleção que persiste cada importação de retorno Daycoval (dedupe + auditoria). */
export const RETORNO_COLLECTION = 'financial_daycoval_retornos'

/** Registro de retorno importado (espelho da coleção financial_daycoval_retornos). */
export interface DaycovalRetornoImport {
  id: string
  empresa: string
  empresa_nome: string
  arquivo_nome: string
  arquivo_hash: string
  banco_codigo: string
  quantidade_registros: number
  valor_total: number
  liquidados: number
  baixados: number
  rejeitados: number
  nao_conciliados: number
  importado_por: string
  resultado: unknown // DaycovalRetornoResultado serializado
  created?: string
  [key: string]: unknown
}

/** Hash FNV-1a 32 bits em hexadecimal — identifica o conteúdo do arquivo. */
export function hashConteudoArquivo(texto: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < texto.length; i++) {
    hash ^= texto.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

/**
 * Verifica se o arquivo (nome + conteúdo) já foi importado pela empresa.
 * Usado para bloquear reimportação do MESMO arquivo.
 */
export async function findRetornoJaImportado(
  arquivoNome: string,
  arquivoHash: string,
): Promise<DaycovalRetornoImport | null> {
  const merged = mergeTenantFilter('empresa', `arquivo_hash = '${arquivoHash.replace(/'/g, '')}'`)
  const list = (await pb.collection(RETORNO_COLLECTION).getFullList({
    filter: merged || undefined,
    sort: '-created',
  })) as unknown as DaycovalRetornoImport[]
  const porHash = list.find((r) => r.arquivo_hash === arquivoHash)
  if (porHash) return porHash
  // Fallback histórico: mesmo nome de arquivo já importado
  const nome = arquivoNome.replace(/'/g, '')
  const mergedNome = mergeTenantFilter('empresa', `arquivo_nome = '${nome}'`)
  const porNome = (await pb.collection(RETORNO_COLLECTION).getFullList({
    filter: mergedNome || undefined,
    sort: '-created',
  })) as unknown as DaycovalRetornoImport[]
  return porNome.length > 0 ? porNome[0] : null
}

/** Persiste a importação do retorno (auditoria + dedupe de reimportação). */
export async function saveRetornoImport(
  data: Omit<DaycovalRetornoImport, 'id'>,
): Promise<DaycovalRetornoImport> {
  const tenantData = withTenantData(data as Record<string, unknown>, 'empresa')
  return (await pb
    .collection(RETORNO_COLLECTION)
    .create(tenantData as Record<string, unknown>)) as unknown as DaycovalRetornoImport
}

/** Lista as importações de retorno da empresa (mais recentes primeiro). */
export async function getRetornosImportados(): Promise<DaycovalRetornoImport[]> {
  const merged = mergeTenantFilter('empresa')
  return (await pb.collection(RETORNO_COLLECTION).getFullList({
    filter: merged || undefined,
    sort: '-created',
  })) as unknown as DaycovalRetornoImport[]
}

/** Título financeiro (financial_receivables) com o Nosso Número atribuído na remessa. */
export interface TituloParaRetorno {
  id: string
  numero_titulo: string
  cliente: string
  data_vencimento: string
  valor_original: string
  valor_recebido: string
  status: string
  nosso_numero: string
  [key: string]: unknown
}

/**
 * Busca os títulos da empresa (financial_receivables) que possuem Nosso Número
 * Daycoval (pos. 63–70 do detalhe da remessa = número do título no Huram).
 */
export async function getTitulosComNossoNumero(): Promise<TituloParaRetorno[]> {
  const merged = mergeTenantFilter('empresa')
  const list = (await pb.collection('financial_receivables').getFullList({
    filter: merged || undefined,
    sort: '-created',
  })) as unknown as Array<Record<string, unknown>>
  return list
    .map((r) => ({
      id: String(r.id),
      numero_titulo: String(r.numero_titulo || ''),
      cliente: String(r.cliente || ''),
      data_vencimento: String(r.data_vencimento || ''),
      valor_original: String(r.valor_original || '0'),
      valor_recebido: String(r.valor_recebido || '0'),
      status: String(r.status || ''),
      nosso_numero: String(r.numero_titulo || '').replace(/\D/g, ''),
      raw: r,
    }))
    .filter((t) => t.nosso_numero.length >= 6)
}

/** Aplica a baixa/liquidação/rejeição em um título (financial_receivables). */
export async function aplicarEfeitoNoTitulo(
  tituloId: string,
  efeito: 'liquidado' | 'baixado' | 'rejeitado',
  campos: Record<string, unknown>,
): Promise<void> {
  await pb.collection('financial_receivables').update(tituloId, campos as Record<string, unknown>)
}

/** Config Daycoval (reexport tipado para a tela de retorno). */
export type { DaycovalConfig }

/** Config carregada da empresa logada (null quando não há convênio Daycoval). */
export async function carregarConfig(): Promise<DaycovalConfig | null> {
  return getDaycovalConfig()
}

import { getDaycovalConfig } from './daycoval'
