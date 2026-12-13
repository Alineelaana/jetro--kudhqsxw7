import pb from '@/lib/pocketbase/client'
import { mergeTenantFilter, withTenantData } from '@/lib/multitenancy'
import { hashArquivoRetornoSantander } from '@/lib/cnab/santander-retorno'
import type {
  SantanderRetornoParseResult,
  SantanderRetornoDetalhe,
} from '@/lib/cnab/santander-retorno'

/** Coleção que persiste cada importação de retorno Santander (dedupe + auditoria). */
export const RETORNO_SANTANDER_COLLECTION = 'financial_santander_retornos'

const BOLETOS_COLLECTION = 'financial_santander_boletos'

/** Registro de retorno importado (espelho da coleção financial_santander_retornos — migração 0411). */
export interface SantanderRetornoImport {
  id: string
  empresa: string
  empresa_nome: string
  arquivo_nome: string
  arquivo_hash: string
  codigo_transmissao: string
  quantidade_registros: number
  liquidados: number
  baixados: number
  rejeitados: number
  nao_conciliados: number
  valor_total_liquidado: number
  importado_por: string
  resultado: unknown // resultado do processamento serializado (json)
  created?: string
  [key: string]: unknown
}

export { hashArquivoRetornoSantander }

/**
 * Verifica se o arquivo (hash SHA-256 do conteúdo; fallback: nome) já foi
 * importado pela empresa. Usado para bloquear reimportação do MESMO arquivo.
 */
export async function findRetornoJaImportado(
  arquivoNome: string,
  arquivoHash: string,
): Promise<SantanderRetornoImport | null> {
  const hashLimpo = arquivoHash.replace(/'/g, '')
  const merged = mergeTenantFilter('empresa', `arquivo_hash = '${hashLimpo}'`)
  const list = (await pb.collection(RETORNO_SANTANDER_COLLECTION).getFullList({
    filter: merged || undefined,
    sort: '-created',
  })) as unknown as SantanderRetornoImport[]
  const porHash = list.find((r) => r.arquivo_hash === arquivoHash)
  if (porHash) return porHash
  // Fallback histórico: mesmo nome de arquivo já importado
  const nome = arquivoNome.replace(/'/g, '')
  const mergedNome = mergeTenantFilter('empresa', `arquivo_nome = '${nome}'`)
  const porNome = (await pb.collection(RETORNO_SANTANDER_COLLECTION).getFullList({
    filter: mergedNome || undefined,
    sort: '-created',
  })) as unknown as SantanderRetornoImport[]
  return porNome.length > 0 ? porNome[0] : null
}

/** Persiste a importação do retorno (auditoria + dedupe de reimportação). */
export async function saveRetornoImport(
  data: Omit<SantanderRetornoImport, 'id'>,
): Promise<SantanderRetornoImport> {
  const tenantData = withTenantData(data as Record<string, unknown>, 'empresa')
  return (await pb
    .collection(RETORNO_SANTANDER_COLLECTION)
    .create(tenantData as Record<string, unknown>)) as unknown as SantanderRetornoImport
}

/** Lista as importações de retorno da empresa (mais recentes primeiro). */
export async function getRetornosImportados(): Promise<SantanderRetornoImport[]> {
  const merged = mergeTenantFilter('empresa')
  return (await pb.collection(RETORNO_SANTANDER_COLLECTION).getFullList({
    filter: merged || undefined,
    sort: '-created',
  })) as unknown as SantanderRetornoImport[]
}

/**
 * Boletos Santander gravados da empresa ativa (coleção financial_santander_boletos).
 * O retorno casa pelo NOSSO NÚMERO GRAVADO (pad 8, SEM recalcular DV).
 */
export async function getBoletosParaRetornoSantander(): Promise<
  Array<{
    id: string
    nosso_numero: string
    numero_titulo: string
    cliente: string
    titulo_id: string
    valor: number
    status: string
    [key: string]: unknown
  }>
> {
  const merged = mergeTenantFilter('empresa')
  const list = (await pb.collection(BOLETOS_COLLECTION).getFullList({
    filter: merged || undefined,
    sort: 'nosso_numero',
  })) as unknown as Array<Record<string, unknown>>
  return list.map((b) => ({
    id: String(b.id),
    nosso_numero: String(b.nosso_numero || '')
      .replace(/\D/g, '')
      .padStart(8, '0'),
    numero_titulo: String(b.numero_titulo || ''),
    cliente: String(b.cliente || ''),
    titulo_id: String(b.titulo_id || ''),
    valor: Number(b.valor_atualizado ?? b.valor ?? 0),
    status: String(b.status || ''),
    raw: b,
  }))
}

/** Linha do retorno já processada (para o json de auditoria e a tela). */
export interface SantanderRetornoAplicacaoDetalhe extends SantanderRetornoDetalhe {
  titulo_encontrado: boolean
  boleto_id?: string
  boleto_status_anterior?: string
  titulo_id?: string
}

/** Resumo do processamento do retorno (gravado em `resultado` e mostrado na tela). */
export interface SantanderRetornoAplicacaoResumo {
  processadas: number
  liquidados: number
  baixados: number
  rejeitados: number
  informativos: number
  naoConciliados: number
  valorTotalLiquidado: number
  detalhes: SantanderRetornoAplicacaoDetalhe[]
}

/** Data/hora ISO do momento (rastro de quando o efeito foi aplicado). */
function agoraIso(): string {
  return new Date().toISOString()
}

/**
 * Aplica o efeito de uma ocorrência de liquidação (06/07/08/16/17):
 * boleto → status 'liquidado' + data_liquidacao/valor_pago/liquidado_em e
 * recebível vinculado (financial_receivables) → baixa completa
 * (status 'recebido', valor_recebido, data_recebimento, forma_recebimento
 * 'Boleto Santander' — mesmo fluxo do Daycoval).
 */
async function aplicarLiquidacao(
  boleto: { id: string; titulo_id: string; status: string },
  d: SantanderRetornoDetalhe,
  hash: string,
): Promise<void> {
  if (boleto.status === 'liquidado') return // idempotente: já liquidado antes
  const dataLiquidacao = d.dataCredito || d.dataOcorrencia || ''
  const valorPago = d.valorPago || d.valorTitulo
  await pb.collection(BOLETOS_COLLECTION).update(boleto.id, {
    status: 'liquidado',
    data_liquidacao: dataLiquidacao,
    valor_pago: valorPago,
    liquidado_em: agoraIso(),
    retorno_arquivo_hash: hash,
  })
  if (boleto.titulo_id) {
    await pb.collection('financial_receivables').update(boleto.titulo_id, {
      status: 'recebido',
      valor_recebido: String(valorPago),
      data_recebimento: dataLiquidacao,
      forma_recebimento: 'Boleto Santander',
    })
  }
}

/** Baixa do título no banco (09/10): boleto → status 'baixado' + baixado_em. */
async function aplicarBaixa(boleto: { id: string; status: string }, hash: string): Promise<void> {
  if (boleto.status === 'baixado' || boleto.status === 'liquidado') return
  await pb.collection(BOLETOS_COLLECTION).update(boleto.id, {
    status: 'baixado',
    baixado_em: agoraIso(),
    retorno_arquivo_hash: hash,
  })
}

/**
 * Rejeição da entrada pelo banco: boleto → status 'rejeitado' +
 * rejeicao_motivo/rejeitado_em. O título volta a ficar APTO para remessa
 * (getTitulosParaRemessaSantander exclui apenas boletos em remessa ativa que
 * não estejam rejeitados).
 */
async function aplicarRejeicao(
  boleto: { id: string; status: string },
  motivo: string,
  hash: string,
): Promise<void> {
  if (boleto.status === 'liquidado' || boleto.status === 'baixado') return
  await pb.collection(BOLETOS_COLLECTION).update(boleto.id, {
    status: 'rejeitado',
    rejeicao_motivo: motivo,
    rejeitado_em: agoraIso(),
    retorno_arquivo_hash: hash,
  })
}

/**
 * Processa (aplica) o retorno Santander já parseado:
 * 1. bloqueia reimportação do mesmo arquivo (hash SHA-256) — idempotência;
 * 2. casa cada detalhe pelo nosso número GRAVADO nos boletos (pad 8, sem DV);
 * 3. aplica liquidação (boleto + recebível), baixa e rejeição;
 * 4. grava a auditoria em financial_santander_retornos.
 * Nunca altera título por ocorrência informativa ou código desconhecido.
 */
export async function processarRetornoSantander(
  parsed: SantanderRetornoParseResult,
): Promise<SantanderRetornoAplicacaoResumo> {
  if (parsed.erro) throw new Error(parsed.erro)
  const jaImportado = await findRetornoJaImportado(parsed.arquivoNome, parsed.hash)
  if (jaImportado) {
    throw new Error(
      `Este arquivo já foi importado em ${
        jaImportado.created
          ? new Date(jaImportado.created).toLocaleString('pt-BR')
          : 'data desconhecida'
      }. A importação não é repetida (idempotência por hash).`,
    )
  }

  const boletos = await getBoletosParaRetornoSantander()
  const porNossoNumero = new Map(boletos.map((b) => [b.nosso_numero, b]))

  const resumo: SantanderRetornoAplicacaoResumo = {
    processadas: parsed.totalRegistros,
    liquidados: 0,
    baixados: 0,
    rejeitados: 0,
    informativos: 0,
    naoConciliados: 0,
    valorTotalLiquidado: 0,
    detalhes: [],
  }

  for (const d of parsed.detalhes) {
    const boleto = d.nossoNumero ? porNossoNumero.get(d.nossoNumero) : undefined
    const detalhe: SantanderRetornoAplicacaoDetalhe = {
      ...d,
      titulo_encontrado: Boolean(boleto),
      boleto_id: boleto?.id,
      boleto_status_anterior: boleto?.status,
      titulo_id: boleto?.titulo_id,
    }

    if (d.classificacao === 'informativo') {
      resumo.informativos++
      resumo.detalhes.push(detalhe)
      continue
    }
    if (!boleto) {
      resumo.naoConciliados++
      resumo.detalhes.push(detalhe)
      continue
    }

    if (d.classificacao === 'liquidado') {
      await aplicarLiquidacao(boleto, d, parsed.hash)
      resumo.liquidados++
      resumo.valorTotalLiquidado += d.valorPago || d.valorTitulo
    } else if (d.classificacao === 'baixado') {
      await aplicarBaixa(boleto, parsed.hash)
      resumo.baixados++
    } else if (d.classificacao === 'rejeicao') {
      await aplicarRejeicao(boleto, d.motivo, parsed.hash)
      resumo.rejeitados++
    }
    resumo.detalhes.push(detalhe)
  }

  const usuario = String(
    (pb.authStore.record as Record<string, unknown> | null)?.email || 'desconhecido',
  )
  await saveRetornoImport({
    empresa: '',
    empresa_nome: '',
    arquivo_nome: parsed.arquivoNome,
    arquivo_hash: parsed.hash,
    codigo_transmissao: parsed.codigoTransmissaoHeader,
    quantidade_registros: parsed.totalRegistros,
    liquidados: resumo.liquidados,
    baixados: resumo.baixados,
    rejeitados: resumo.rejeitados,
    nao_conciliados: resumo.naoConciliados,
    valor_total_liquidado: resumo.valorTotalLiquidado,
    importado_por: usuario,
    resultado: {
      header: parsed.headerOk,
      banco_detectado: parsed.bancoDetectado,
      data_geracao: parsed.dataGeracao,
      sequencial_trailer: parsed.sequencialTrailer,
      detalhes: resumo.detalhes,
    },
  })

  return resumo
}

/** Resumo de PRÉVIA (sem gravar nada) para conferência na tela antes de confirmar. */
export function resumirRetornoSantander(
  parsed: SantanderRetornoParseResult,
  boletos: Awaited<ReturnType<typeof getBoletosParaRetornoSantander>>,
): SantanderRetornoAplicacaoResumo {
  const porNossoNumero = new Map(boletos.map((b) => [b.nosso_numero, b]))
  const resumo: SantanderRetornoAplicacaoResumo = {
    processadas: parsed.totalRegistros,
    liquidados: 0,
    baixados: 0,
    rejeitados: 0,
    informativos: 0,
    naoConciliados: 0,
    valorTotalLiquidado: 0,
    detalhes: [],
  }
  for (const d of parsed.detalhes) {
    const boleto = d.nossoNumero ? porNossoNumero.get(d.nossoNumero) : undefined
    resumo.detalhes.push({
      ...d,
      titulo_encontrado: Boolean(boleto),
      boleto_id: boleto?.id,
      boleto_status_anterior: boleto?.status,
      titulo_id: boleto?.titulo_id,
    })
    if (d.classificacao === 'informativo') {
      resumo.informativos++
    } else if (!boleto) {
      resumo.naoConciliados++
    } else if (d.classificacao === 'liquidado') {
      resumo.liquidados++
      resumo.valorTotalLiquidado += d.valorPago || d.valorTitulo
    } else if (d.classificacao === 'baixado') {
      resumo.baixados++
    } else if (d.classificacao === 'rejeicao') {
      resumo.rejeitados++
    }
  }
  return resumo
}
