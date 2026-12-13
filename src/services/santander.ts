import pb from '@/lib/pocketbase/client'
import { mergeTenantFilter, withTenantData } from '@/lib/multitenancy'
import { generateSantanderCnab400Baixa } from '@/lib/cnab/santander400-baixa'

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
  cnpj_cedente?: string
  updated?: string
  [key: string]: unknown
}

/** Título em aberto apto à remessa (espelho de financial_receivables enriquecido). */
export interface TituloRemessaSantander {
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
 * Rascunho/remessa Santander (coleção financial_santander_remessas).
 * Etapa 1 persiste a SELEÇÃO de títulos; a geração CNAB400 é a Etapa 2.
 */
export interface SantanderRemessaDraft {
  id: string
  empresa: string
  empresa_nome: string
  status: string
  banco_codigo: string
  titulos: TituloRemessaSantander[]
  quantidade: number
  valor_total: number
  arquivo_nome: string
  sequencia_dia?: number
  nosso_numero_inicial_usado?: string
  nosso_numero_final_usado?: string
  gerada_em?: string
  gerada_por: string
  observacoes: string
  conteudo_arquivo?: string
  transmitida_em?: string
  transmitida_por?: string
  baixa_arquivo_nome?: string
  baixa_sequencia_dia?: number
  baixa_gerada_em?: string
  baixa_gerada_por?: string
  baixa_quantidade?: number
  baixa_valor_total?: number
  cancelada_em?: string
  cancelada_por?: string
  cancelamento_motivo?: string
  created?: string
  updated?: string
  [key: string]: unknown
}

/**
 * Boleto gerado (coleção financial_santander_boletos) para a tela de impressão.
 */
export interface SantanderBoleto {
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

const CONFIG_COLLECTION = 'financial_santander_config'
const REMESSA_COLLECTION = 'financial_santander_remessas'
const BOLETOS_COLLECTION = 'financial_santander_boletos'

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

/**
 * Extrai a chave de acesso da NF-e (44 dígitos numéricos) embutida no texto
 * livre de observações do título (ex.: "... Chave: 32261133...0487").
 * Mesma regra do fluxo Daycoval (financial_receivables não tem campo próprio).
 */
export function extrairChaveNfeSantander(texto: string | undefined | null): string {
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
 * IDs dos títulos que estão em remessas Santander ATIVAS (status 'gerada' ou
 * 'transmitida') da empresa logada — esses títulos ficam FORA da seleção da
 * tela de remessa (não podem ser cobrados duas vezes). Títulos de remessas
 * CANCELADAS NÃO entram aqui: cancelar devolve o título à disponibilidade.
 */
async function getTitulosEmRemessaAtivaSantander(): Promise<Set<string>> {
  try {
    const merged = mergeTenantFilter('empresa', "status = 'gerada' || status = 'transmitida'")
    const [remessas, boletos] = await Promise.all([
      pb.collection(REMESSA_COLLECTION).getFullList({
        filter: merged || undefined,
        fields: 'titulos',
      }) as unknown as Promise<Array<{ id?: string; titulos?: Array<{ id?: string }> }>>,
      pb.collection(BOLETOS_COLLECTION).getFullList({
        filter: mergeTenantFilter('empresa', "status = 'rejeitado'") || undefined,
        fields: 'remessa_id,titulo_id',
      }) as unknown as Promise<Array<{ remessa_id?: string; titulo_id?: string }>>,
    ])
    // Remessas ativas: boletos REJEITADOS pelo retorno não seguram mais a
    // remessa — o título volta à seleção para nova remessa.
    const remessasRejeitadas = new Set(
      (boletos || []).filter((b) => b?.remessa_id).map((b) => String(b.remessa_id)),
    )
    const ids = new Set<string>()
    for (const r of remessas || []) {
      if (r?.id && remessasRejeitadas.has(String(r.id))) continue
      for (const t of r.titulos || []) {
        if (t?.id) ids.add(String(t.id))
      }
    }
    return ids
  } catch {
    // Falha ao carregar vínculos não derruba a carga da tela: lista tudo em aberto.
    return new Set<string>()
  }
}

/**
 * IDs dos títulos cujo boleto Santander foi ENCERRADO pelo retorno CNAB
 * (liquidado ou baixado) — saem da seleção da remessa; e dos títulos cujo
 * boleto foi REJEITADO — voltam à seleção para nova remessa (o banco nunca
 * registrou a cobrança). Usado por getTitulosParaRemessaSantander.
 */
async function getTitulosRetornoEncerradosSantander(): Promise<{
  liquidadosBaixados: Set<string>
}> {
  const liquidadosBaixados = new Set<string>()
  try {
    const merged = mergeTenantFilter('empresa', "status = 'liquidado' || status = 'baixado'")
    const list = (await pb.collection(BOLETOS_COLLECTION).getFullList({
      filter: merged || undefined,
      fields: 'titulo_id,status',
    })) as unknown as Array<{ titulo_id?: string; status?: string }>
    for (const b of list || []) {
      const tid = String(b.titulo_id || '')
      if (!tid) continue
      if (b.status === 'liquidado' || b.status === 'baixado') liquidadosBaixados.add(tid)
    }
  } catch {
    // Falha ao carregar boletos não derruba a carga da tela: lista tudo em aberto.
  }
  return { liquidadosBaixados }
}

/**
 * Lista títulos EM ABERTO aptos à remessa Santander da empresa logada
 * (coleção financeira real: financial_receivables). Exclui liquidados/cancelados
 * e os títulos já inclusos em remessa ATIVA (gerada/transmitida) — os de remessa
 * CANCELADA e os de boleto REJEITADO no retorno voltam a aparecer.
 * Enriquecido com a chave da NF-e (extraída de
 * observacoes) e o CNPJ do sacado (buscado pelo client_id na coleção partners) —
 * MESMO fluxo validado pelo usuário no Daycoval (registro tipo 1 posições 183–196 e tipo 4).
 */
export async function getTitulosParaRemessaSantander(): Promise<TituloRemessaSantander[]> {
  const merged = mergeTenantFilter(
    'empresa',
    "status != 'recebido' && status != 'pago' && status != 'cancelado' && status != 'liquidado'",
  )
  // Boletos liquidados/baixados/rejeitados pelo retorno CNAB: os títulos dos
  // LIQUIDADOS e BAIXADOS saem da seleção (recebível já em 'recebido' ou
  // boleto encerrado); os dos REJEITADOS voltam a ser selecionáveis.
  const ocupadosRetorno = await getTitulosRetornoEncerradosSantander()
  const [list, ocupados] = await Promise.all([
    pb.collection('financial_receivables').getFullList({
      filter: merged || undefined,
      sort: 'data_vencimento',
    }) as unknown as Promise<Array<Record<string, unknown>>>,
    getTitulosEmRemessaAtivaSantander(),
  ])

  const clientIds = list.map((r) => String(r.client_id || ''))
  const cnpjs = await getCnpjsPorClientIds(clientIds)

  return list
    .filter((r) => !ocupados.has(String(r.id)))
    .filter((r) => !ocupadosRetorno.liquidadosBaixados.has(String(r.id)))
    .map((r) => {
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
        chave_nfe: extrairChaveNfeSantander(r.observacoes as string | undefined),
      }
    })
}

/** Busca o rascunho de remessa em aberto (status 'rascunho') da empresa logada. */
export async function getSantanderRemessaRascunho(): Promise<SantanderRemessaDraft | null> {
  const merged = mergeTenantFilter('empresa', "status = 'rascunho'")
  const list = (await pb.collection(REMESSA_COLLECTION).getFullList({
    filter: merged || undefined,
    sort: '-created',
  })) as unknown as SantanderRemessaDraft[]
  return list.length > 0 ? list[0] : null
}

/** Salva a seleção de títulos como rascunho persistido da remessa Santander. */
export async function saveSantanderRemessa(
  draft: Partial<SantanderRemessaDraft>,
  existingId?: string,
): Promise<SantanderRemessaDraft> {
  if (existingId) {
    return (await pb
      .collection(REMESSA_COLLECTION)
      .update(existingId, draft as Record<string, unknown>)) as unknown as SantanderRemessaDraft
  }
  const tenantData = withTenantData(
    { ...draft, status: draft.status || 'rascunho', banco_codigo: SANTANDER_BANCO_CODIGO },
    'empresa',
  )
  return (await pb
    .collection(REMESSA_COLLECTION)
    .create(tenantData as Record<string, unknown>)) as unknown as SantanderRemessaDraft
}

/**
 * Gera o nome do arquivo de remessa no padrão acordado com o banco:
 * sigla + DD + MM + sequência do dia (ex.: SAN18111.TXT). A Etapa 2 usa
 * este nome na geração do CNAB400 (mesma regra do Daycoval DAYDDMMS.TXT).
 */
export function gerarNomeArquivoRemessaSantander(
  sigla: string,
  sequenciaDoDia: number,
  agora = new Date(),
): string {
  const dd = String(agora.getDate()).padStart(2, '0')
  const mm = String(agora.getMonth() + 1).padStart(2, '0')
  return `${sigla}${dd}${mm}${sequenciaDoDia}.TXT`
}

/** Próxima sequência do dia (S de SANDDMMS.TXT) já usada hoje, para continuar a numeração. */
export async function getProximaSequenciaSantander(
  sigla: string,
  agora = new Date(),
): Promise<number> {
  const dd = String(agora.getDate()).padStart(2, '0')
  const mm = String(agora.getMonth() + 1).padStart(2, '0')
  const prefixo = `${sigla}${dd}${mm}`
  const merged = mergeTenantFilter('empresa', `arquivo_nome ~ "${prefixo}"`)
  const list = (await pb.collection(REMESSA_COLLECTION).getList(1, 50, {
    filter: merged || undefined,
    sort: '-sequencia_dia',
  })) as unknown as { items: SantanderRemessaDraft[] }
  let max = 0
  for (const r of list.items) {
    const s = Number(r.sequencia_dia ?? 0)
    if (Number.isFinite(s) && s > max) max = s
  }
  return max + 1
}

/** Consome a faixa de Nosso Número: retorna o primeiro número disponível após 'atual'. */
export function reservarFaixaNossoNumeroSantander(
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

/**
 * Cancela uma remessa Santander gerada (nunca apaga o registro — rastro/auditoria):
 * marca a remessa como 'cancelada' com data, autor e motivo, marca os boletos
 * da remessa como 'cancelado' (coleção financial_santander_boletos) e devolve
 * os títulos à disponibilidade — os títulos aptos são os EM ABERTO, e como a
 * geração NUNCA altera o status do título em financial_receivables, eles
 * voltam a aparecer naturalmente na seleção da tela de remessa.
 */
/**
 * Marca a remessa como TRANSMITIDA ao banco (data + autor). A transmissão é
 * feita no Internet Banking Santander; o ERP grava o rastro para saber se a
 * baixa (ocorrência 02) se aplica quando a remessa for cancelada.
 */
export async function marcarRemessaTransmitidaSantander(
  remessaId: string,
  transmitidaPor: string,
): Promise<void> {
  await pb.collection(REMESSA_COLLECTION).update(remessaId, {
    transmitida_em: new Date().toISOString(),
    transmitida_por: transmitidaPor,
  })
}

/** Remessa cancelada cujos títulos JÁ FORAM transmitidos ao banco → exige arquivo de baixa. */
export function remessaExigeArquivoBaixa(
  remessa: Pick<SantanderRemessaDraft, 'status' | 'transmitida_em'>,
): boolean {
  return remessa.status === 'cancelada' && Boolean(remessa.transmitida_em)
}

/**
 * Busca os boletos CANCELADOS de uma remessa cancelada que foi transmitida —
 * são os títulos que EXISTEM na carteira do banco e precisam da baixa.
 * Usa os dados GRAVADOS (Nosso Número, DV, valor, vencimento) — nunca recalcula.
 */
export async function getBoletosParaBaixaSantander(remessaId: string): Promise<SantanderBoleto[]> {
  const merged = mergeTenantFilter('empresa', `remessa_id = "${remessaId}" && status = 'cancelado'`)
  return (await pb.collection(BOLETOS_COLLECTION).getFullList({
    filter: merged || undefined,
    sort: 'nosso_numero',
  })) as unknown as SantanderBoleto[]
}

/**
 * Próxima sequência do dia para o arquivo DE BAIXA — numeração independente
 * da das remessas de entrada (prefixo {sigla}{DD}{MM} nos dois casos, onde a
 * sigla da baixa é a da remessa com sufixo "B", ex.: SANB18111).
 */
export async function getProximaSequenciaBaixaSantander(
  siglaBaixa: string,
  agora = new Date(),
): Promise<number> {
  const dd = String(agora.getDate()).padStart(2, '0')
  const mm = String(agora.getMonth() + 1).padStart(2, '0')
  const prefixo = `${siglaBaixa}${dd}${mm}`
  const merged = mergeTenantFilter('empresa', `baixa_arquivo_nome ~ "${prefixo}"`)
  const list = (await pb.collection(REMESSA_COLLECTION).getList(1, 50, {
    filter: merged || undefined,
    sort: '-baixa_sequencia_dia',
  })) as unknown as { items: SantanderRemessaDraft[] }
  let max = 0
  for (const r of list.items) {
    const s = Number(r.baixa_sequencia_dia ?? 0)
    if (Number.isFinite(s) && s > max) max = s
  }
  return max + 1
}

/**
 * Gera o conteúdo do ARQUIVO DE BAIXA (CNAB 400, ocorrência 02) para uma
 * remessa cancelada que já foi transmitida: busca os boletos cancelados
 * gravados, monta as linhas pelo gerador santander400-baixa e devolve o
 * conteúdo + o nome do arquivo, pronto para o download TXT.
 * NÃO altera nenhum registro — o arquivo é gerado a partir do histórico.
 */
export async function gerarArquivoBaixaSantander(
  remessa: SantanderRemessaDraft,
  config: SantanderConfig,
  agora = new Date(),
): Promise<{ content: string; filename: string; quantidade: number; valorTotal: number }> {
  if (remessa.status !== 'cancelada') {
    throw new Error('Somente remessas canceladas geram arquivo de baixa.')
  }
  if (!remessa.transmitida_em) {
    throw new Error(
      'Esta remessa nunca foi transmitida ao banco — os títulos não existem lá e a baixa não se aplica.',
    )
  }
  const boletos = await getBoletosParaBaixaSantander(remessa.id)
  const aptos = boletos
    .filter((b) => String(b.nosso_numero || '').trim() !== '')
    .map((b) => ({
      nosso_numero: b.nosso_numero,
      nosso_numero_dv: b.nosso_numero_dv,
      numero_titulo: b.numero_titulo,
      data_vencimento: b.data_vencimento,
      valor: String(b.valor_atualizado ?? b.valor ?? '0'),
    }))
  if (aptos.length === 0) {
    throw new Error(
      'Nenhum boleto cancelado com Nosso Número gravado foi encontrado para esta remessa.',
    )
  }
  const siglaBaixa = `${config.sigla_arquivo || 'SAN'}B`
  const sequencia = await getProximaSequenciaBaixaSantander(siglaBaixa, agora)
  const { content, filename, quantidadeBoletos, valorTotal } = generateSantanderCnab400Baixa(
    config,
    aptos,
    sequencia,
    agora,
  )
  // Rastro da baixa gravado na remessa (auditoria; nada é apagado).
  await pb.collection(REMESSA_COLLECTION).update(remessa.id, {
    baixa_arquivo_nome: filename,
    baixa_sequencia_dia: sequencia,
    baixa_gerada_em: new Date().toISOString(),
    baixa_gerada_por: String(
      (pb.authStore.record as Record<string, unknown> | null)?.email || 'desconhecido',
    ),
    baixa_quantidade: quantidadeBoletos,
    baixa_valor_total: valorTotal,
  })
  return { content, filename, quantidade: quantidadeBoletos, valorTotal }
}

export async function cancelarRemessaSantander(
  remessaId: string,
  dados: { cancelada_por: string; cancelamento_motivo?: string },
): Promise<void> {
  await pb.collection(REMESSA_COLLECTION).update(remessaId, {
    status: 'cancelada',
    cancelada_em: new Date().toISOString(),
    cancelada_por: dados.cancelada_por,
    cancelamento_motivo: dados.cancelamento_motivo || '',
  })
  // Boletos da remessa passam a 'cancelado' (mantidos no histórico, não apagados).
  const merged = mergeTenantFilter('empresa', `remessa_id = "${remessaId}"`)
  const boletos = (await pb.collection(BOLETOS_COLLECTION).getFullList({
    filter: merged || undefined,
    fields: 'id',
  })) as unknown as Array<{ id: string }>
  for (const b of boletos) {
    await pb.collection(BOLETOS_COLLECTION).update(b.id, { status: 'cancelado' })
  }
}

/** Finaliza a remessa: persiste status 'gerada', arquivo, sequência e faixa de Nosso Número. */
export async function finalizarRemessaGeradaSantander(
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

/** Persiste os boletos gerados de uma remessa Santander (tela de impressão). */
export async function salvarBoletosGeradosSantander(
  boletos: Array<Omit<SantanderBoleto, 'id'>>,
): Promise<SantanderBoleto[]> {
  const salvos: SantanderBoleto[] = []
  for (const b of boletos) {
    const tenantData = withTenantData(b as Record<string, unknown>, 'empresa')
    const rec = (await pb
      .collection(BOLETOS_COLLECTION)
      .create(tenantData)) as unknown as SantanderBoleto
    salvos.push(rec)
  }
  return salvos
}

/** Lista boletos já gerados da empresa logada (para reimpressão). */
export async function getBoletosGeradosSantander(): Promise<SantanderBoleto[]> {
  const merged = mergeTenantFilter('empresa')
  return (await pb.collection(BOLETOS_COLLECTION).getFullList({
    filter: merged || undefined,
    sort: '-created',
  })) as unknown as SantanderBoleto[]
}

/** Remessas finalizadas (status 'gerada') e CANCELADAS para o Histórico de Remessas Santander. */
export async function getRemessasGeradasSantander(): Promise<SantanderRemessaDraft[]> {
  const merged = mergeTenantFilter('empresa', "status = 'gerada' || status = 'cancelada'")
  return (await pb.collection(REMESSA_COLLECTION).getFullList({
    filter: merged || undefined,
    sort: '-gerada_em',
  })) as unknown as SantanderRemessaDraft[]
}
