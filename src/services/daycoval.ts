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

/** Título em aberto apto à remessa (espelho de financial_receivables enriquecido). */
export interface TituloRemessa {
  id: string
  numero_titulo: string
  documento: string
  cliente: string
  data_vencimento: string
  valor_original: string
  valor_atualizado: string
  status: string
  /** Vínculo do título com o cadastro do cliente (partners). */
  client_id: string
  /** CNPJ do sacado (do cadastro do cliente, coleção partners). */
  cnpj_sacado: string
  /** Chave de acesso da NF-e (44 dígitos, extraída do texto de observacoes). */
  chave_nfe: string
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
  sequencia_dia?: number
  nosso_numero_inicial_usado?: string
  nosso_numero_final_usado?: string
  gerada_em?: string
  conteudo_arquivo?: string
  created?: string
  updated?: string
  [key: string]: unknown
}

const CONFIG_COLLECTION = 'financial_daycoval_config'
const REMESSA_COLLECTION = 'financial_daycoval_remessas'

/**
 * Extrai a chave de acesso da NF-e (44 dígitos numéricos) embutida no texto
 * livre de observações do título (ex.: "... Chave: 32261133...0487").
 * financial_receivables NÃO tem campo próprio de chave — ela vive no texto.
 */
export function extrairChaveNfe(texto: string | undefined | null): string {
  const m = String(texto || '').match(/\d{44}/)
  return m ? m[0] : ''
}

/**
 * Busca o CNPJ dos sacados na coleção de cadastro (partners) a partir dos
 * client_id gravados nos títulos. Retorna um mapa client_id → cnpj.
 * Falhas (permissão/rede) não derrubam a carga: devolve o que conseguir vazio.
 */
async function getCnpjsPorClientIds(clientIds: string[]): Promise<Record<string, string>> {
  const map: Record<string, string> = {}
  const ids = [...new Set(clientIds.filter(Boolean))]
  if (ids.length === 0) return map
  try {
    const filter = ids.map((id) => `id = "${id}"`).join(' || ')
    const recs = (await pb
      .collection('partners')
      .getFullList({ filter, fields: 'id,cnpj' })) as unknown as Array<{
      id: string
      cnpj?: string
    }>
    for (const p of recs) {
      if (p?.id) map[p.id] = String(p.cnpj || '')
    }
  } catch {
    // CNPJ fica vazio — o gerador ainda monta o arquivo e o erro claro,
    // se houver, é reportado no modal de geração.
  }
  return map
}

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
 * Enriquecido com a chave da NF-e (extraída de observacoes) e o CNPJ do
 * sacado (buscado pelo client_id na coleção partners) — ambos exigidos pelo
 * layout Daycoval CNAB400 (registro tipo 4 e posições 04–17/202–215).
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

  const clientIds = list.map((r) => String(r.client_id || ''))
  const cnpjs = await getCnpjsPorClientIds(clientIds)

  return list.map((r) => {
    const clientId = String(r.client_id || '')
    return {
      id: String(r.id),
      numero_titulo: String(r.numero_titulo || ''),
      documento: String(r.numero_nota_fiscal || r.numero_pedido || r.documento_origem || ''),
      cliente: String(r.cliente || ''),
      data_vencimento: String(r.data_vencimento || ''),
      valor_original: String(r.valor_original || '0'),
      valor_atualizado: String(r.valor_atualizado || r.valor_original || '0'),
      status: String(r.status || ''),
      client_id: clientId,
      cnpj_sacado: cnpjs[clientId] || '',
      chave_nfe: extrairChaveNfe(r.observacoes as string | undefined),
    }
  })
}

/** Busca o rascunho de remessa em aberto (status 'rascunho') da empresa logada. */
export async function getDaycovalRemessaRascunho(): Promise<DaycovalRemessaDraft | null> {
  const merged = mergeTenantFilter('empresa', "status = 'rascunho'")
  const list = (await pb.collection(REMESSA_COLLECTION).getFullList({
    filter: merged || undefined,
    sort: '-created',
  })) as unknown as DaycovalRemessaDraft[]
  return list.length > 0 ? list[0] : null
}

/** Boleto gerado (coleção financial_daycoval_boletos) para a tela de impressão. */
export interface DaycovalBoleto {
  id: string
  empresa: string
  empresa_nome: string
  remessa_id: string
  titulo_id: string
  numero_titulo: string
  cliente: string
  cnpj_sacado: string
  nosso_numero: string
  nosso_numero_dv: string
  linha_digitavel: string
  codigo_barras: string
  valor: number
  data_emissao: string
  data_vencimento: string
  multa_percentual: number
  chave_nfe: string
  arquivo_nome: string
  status: string
  [key: string]: unknown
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

/** Próxima sequência do dia (S de DAYDDMMS.TXT) já usada hoje, para continuar a numeração. */
export async function getProximaSequenciaDia(sigla: string, agora = new Date()): Promise<number> {
  const dd = String(agora.getDate()).padStart(2, '0')
  const mm = String(agora.getMonth() + 1).padStart(2, '0')
  const prefixo = `${sigla}${dd}${mm}`
  const merged = mergeTenantFilter('empresa', `arquivo_nome ~ "${prefixo}"`)
  const list = (await pb.collection(REMESSA_COLLECTION).getList(1, 50, {
    filter: merged || undefined,
    sort: '-sequencia_dia',
  })) as unknown as { items: DaycovalRemessaDraft[] }
  let max = 0
  for (const r of list.items) {
    const s = Number(r.sequencia_dia ?? 0)
    if (Number.isFinite(s) && s > max) max = s
  }
  return max + 1
}

/** Consome a faixa de Nosso Número: retorna o primeiro número disponível após 'atual'. */
export function reservarFaixaNossoNumero(
  atual: string,
  quantidade: number,
  inicial: string,
  final: string,
): { primeiro: string; ultimo: string; proximo: string } {
  const toNum = (s: string) => Number(s.replace(/\D/g, '') || '0')
  const pad = (n: number) => String(n).padStart(8, '0')
  const ini = toNum(inicial) || 1
  const fim = toNum(final) || 99999999
  let next = Math.max(toNum(atual), ini)
  const primeiro = pad(next)
  const ultimo = pad(Math.min(next + Math.max(quantidade, 1) - 1, fim))
  next = toNum(ultimo) + 1
  if (next > fim) next = fim // faixa de testes esgotada — mantém no limite
  return { primeiro, ultimo, proximo: pad(next) }
}

/** Finaliza a remessa: persiste status 'gerada', arquivo, sequência e faixa de Nosso Número. */
export async function finalizarRemessaGerada(
  remessaId: string,
  dados: {
    arquivo_nome: string
    sequencia_dia: number
    nosso_numero_inicial_usado: string
    nosso_numero_final_usado: string
    gerada_por: string
    gerada_em?: string
    conteudo_arquivo?: string
  },
): Promise<void> {
  await pb.collection(REMESSA_COLLECTION).update(remessaId, {
    ...dados,
    status: 'gerada',
  })
}

/** Persiste os boletos gerados de uma remessa (tela de impressão da Etapa 3). */
export async function salvarBoletosGerados(
  boletos: Array<Omit<DaycovalBoleto, 'id'>>,
): Promise<DaycovalBoleto[]> {
  const salvos: DaycovalBoleto[] = []
  for (const b of boletos) {
    const tenantData = withTenantData(b as Record<string, unknown>, 'empresa')
    const rec = (await pb
      .collection('financial_daycoval_boletos')
      .create(tenantData)) as unknown as DaycovalBoleto
    salvos.push(rec)
  }
  return salvos
}

/** Lista boletos já gerados da empresa logada (para reimpressão). */
export async function getBoletosGerados(): Promise<DaycovalBoleto[]> {
  const merged = mergeTenantFilter('empresa')
  return (await pb.collection('financial_daycoval_boletos').getFullList({
    filter: merged || undefined,
    sort: '-created',
  })) as unknown as DaycovalBoleto[]
}

/** Remessas já finalizadas (status 'gerada') para o Histórico de Remessas Daycoval. */
export async function getRemessasGeradas(): Promise<DaycovalRemessaDraft[]> {
  const merged = mergeTenantFilter('empresa', "status = 'gerada'")
  return (await pb.collection(REMESSA_COLLECTION).getFullList({
    filter: merged || undefined,
    sort: '-gerada_em',
  })) as unknown as DaycovalRemessaDraft[]
}
