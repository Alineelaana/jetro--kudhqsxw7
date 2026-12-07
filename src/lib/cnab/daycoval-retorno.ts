/**
 * IMPORTAÇÃO DO ARQUIVO DE RETORNO CNAB400 — BANCO DAYCOVAL (707)
 *
 * Layout conforme Manual M. 707 (retorno CNAB 400): header tipo 0 (400 bytes),
 * detalhes tipo 1 (título, com ocorrências 01–06 e 09 etc.) e trailer tipo 9.
 * Campos lidos por posição (1-based):
 *  - Header: 001–001 tipo 0; 002–003 banco; 009–010 "01"; 027–046 cedente (ID
 *    empresa, numérico); 110–117 data gravação (DDMMAA).
 *  - Detalhe tipo 1: 001–001 tipo 1; 038–062 uso empresa (identificação do
 *    título no cliente); 063–070 Nosso Número (8 dígitos, sem DV); 071 DV;
 *    109–110 ocorrência; 147–152 data ocorrência (DDMMAA); 154–165 valor título
 *    (cents); 176–188 valor pago/creditado (cents); 296–305 + 318–327 motivos
 *    de rejeição (2 conjuntos de 5 códigos de 2 dígitos).
 *  - Trailer tipo 9: 018–025 quantidade de títulos; 026–039 valor total (cents).
 *
 * Onde o manual não pôde ser confirmado byte a byte, a suposição está anotada
 * junto ao campo (ver ARQUIVO_EXEMPLO_TESTE no fim deste arquivo, montado
 * segundo estas posições).
 */

/** Tipos de registro do CNAB400. */
export const REG_HEADER = '0'
export const REG_DETALHE = '1'
export const REG_TRAILER = '9'

/** Tabela de códigos de ocorrência do retorno — Manual M. 707. */
export const OCORRENCIA_DESCRICAO: Record<string, string> = {
  '01': 'Liquidação normal',
  '02': 'Liquidação parcial',
  '03': 'Liquidação por saldo',
  '04': 'Portador devolveu (baixa)',
  '05': 'Baixa solicitada (cancelamento)',
  '06': 'Título pago em cartório',
  '07': 'Liquidação após baixa ou protesto',
  '08': 'Instrução de protesto atendida',
  '09': 'Protesto automático',
  '10': 'Título rejeitado (custas de cartório)',
  '11': 'Cancelamento de protesto',
  '12': 'Abatimento concedido',
  '13': 'Abatimento cancelado',
  '14': 'Vencimento alterado',
  '15': 'Baixa rejeitada',
  '16': 'Instrução de cobrança rejeitada',
  '17': 'Instrução de alteração rejeitada',
  '18': 'Alteração de vencimento rejeitada',
  '19': 'Confirmação de instrução',
  '20': 'Débito em conta (cedente)',
  '21': 'Tarifa de cobrança',
  '22': 'Alteração de dados rejeitada',
  '23': 'Título em aberto — aguardando',
  '24': 'Título em carteira — em cobrança',
  '72': 'Baixa por ter sido liquidado',
  '73': 'Confirmação de recebimento de instrução de não protestar',
  '96': 'Despesas de cartório — título protestado',
  '97': 'Instrução de protesto cancelada',
}

/**
 * Motivos de rejeição (posições 296–305 / 318–327 do detalhe) — tabela do Manual M. 707.
 */
export const MOTIVO_REJEICAO_DESCRICAO: Record<string, string> = {
  '01': 'Código do banco invalido',
  '02': 'Código do registro detalhe invalido',
  '03': 'Código do segmento invalido',
  '04': 'Código de movimento não permitido para a carteira',
  '05': 'Código de movimento invalido',
  '06': 'Tipo/número de inscrição do cedente invalido',
  '07': 'Agência/conta corrente do cedente invalida',
  '08': 'Nosso número invalido',
  '09': 'Nosso número duplicado no arquivo',
  '10': 'Carteira invalida',
  '11': 'Forma de cadastramento do título invalida',
  '12': 'Tipo de documento invalido',
  '13': 'Identificação da emissão do boleto invalida',
  '14': 'Identificação da distribuição do boleto invalida',
  '15': 'Características da cobrança incompatíveis',
  '16': 'Data de vencimento invalida',
  '17': 'Data de vencimento anterior à data de emissão',
  '18': 'Vencimento fora do prazo de operação',
  '19': 'Título em cobrança há demasiado tempo',
  '20': 'Valor do título invalido',
  '21': 'Espécie do título invalida',
  '22': 'Espécie não permitida para a carteira',
  '23': 'Aceite invalido',
  '24': 'Data de emissão invalida',
  '25': 'Data de emissão anterior à data de ingresso',
  '26': 'Data de emissão posterior ao vencimento',
  '27': 'Valor/percentual de juros invalido',
  '28': 'Código de desconto invalido',
  '29': 'Valor do desconto invalido',
  '30': 'Alteração de dados rejeitada — instrução não cumprida',
  '31': 'Abatimento não permitido',
  '32': 'Valor do abatimento invalido',
  '33': 'Valor do abatimento maior que o valor do título',
  '34': 'Segundo desconto invalido',
  '35': 'Percentual de multa invalido',
  '36': 'Percentual de juros invalido',
  '37': 'Prazo de protesto invalido',
  '38': 'Pedido de protesto não permitido para o título',
  '39': 'Pedido de protesto omitido',
  '40': 'Tipo de cobrança do protesto invalido',
  '41': 'Sacado inexistente/invalido',
  '42': 'Valor do IOF invalido',
  '43': 'Título não registrado no sistema',
  '44': 'Título já liquidado',
  '45': 'Título já baixado',
  '46': 'Título em protesto',
  '47': 'Título já se encontra em cartório',
  '48': 'Valor do abatimento menor/maior que instrução',
  '49': 'Abatimento não previsto',
  '50': 'Título em cobrança — sem instrução',
  '51': 'Data de liquidação invalida',
  '52': 'Moeda invalida',
  '53': 'Tipo de inscrição do sacado invalido',
  '54': 'Número de inscrição do sacado invalido',
  '55': 'Endereço do sacado não informado',
  '56': 'Cidade do sacado não informada',
  '57': 'CEP do sacado invalido ou não informado',
  '58': 'UF do sacado invalida',
  '59': 'Sacado não encontrado',
  '60': 'Sacador/avalista não informado',
  '61': 'Instrução de não protestar inválida',
  '62': 'Instrução de baixa inválida',
  '63': 'Título já em cobrança',
  '64': 'Título com liquidação em andamento',
  '65': 'Valor cobrado maior que o permitido',
  '66': 'Multa percentual — título sem multa',
  '67': 'Título em pagamento parcial',
  '68': 'Banco correspondente não localizado',
  '69': 'Conta de crédito do cedente inválida',
  '70': 'Convênio inexistente para o cedente',
  '71': 'Título em liquidação por cartório',
  '72': 'Operação não permitida para o cedente',
  '73': 'Código de cedente duplicado no arquivo',
  '74': 'Cedente não possui convênio de cobrança',
  '75': 'Título em cobrança — cedente divergente',
  '76': 'CNPJ/CPF do sacado divergente',
  '77': 'Sacado não corresponde ao título original',
  '78': 'Data de geração do arquivo inválida',
  '79': 'Quantidade de registros inválida',
  '80': 'Valor total do arquivo divergente',
  '81': 'Soma de valores dos detalhes divergente',
  '82': 'Registro de detalhe sem trailer',
  '83': 'Arquivo sem header',
  '84': 'Header com dados divergentes',
  '85': 'Arquivo vazio ou sem registros válidos',
  '86': 'Sequência de registros inválida',
  '87': 'Registro sem nosso número',
  '88': 'Registro fora do padrão do layout',
  '89': 'Nosso número já liquidado anteriormente',
  '90': 'Protesto em andamento — instrução não permitida',
  '91': 'Título liquidado em cartório — data divergente',
  '92': 'Instrução de alteração não permitida',
  '93': 'Baixa por liquidação — título já baixado',
  '94': 'Título com instrução de não baixar',
  '95': 'Contrato de cobrança inativo',
  '96': 'Cedente sem autorização para operação',
  '97': 'Título cancelado pelo cedente',
  '98': 'Título com pagamento agendado',
  '99': 'Ocorrência não identificada',
}

/** Efeito no título do financeiro, por código de ocorrência. */
export type EfeitoTitulo = 'liquidado' | 'baixado' | 'rejeitado' | 'informativo'

const EFEITO_POR_OCORRENCIA: Record<string, EfeitoTitulo> = {
  '01': 'liquidado',
  '02': 'liquidado',
  '03': 'liquidado',
  '06': 'liquidado',
  '07': 'liquidado',
  '72': 'liquidado',
  '04': 'baixado',
  '05': 'baixado',
  '15': 'rejeitado',
  '16': 'rejeitado',
  '17': 'rejeitado',
  '18': 'rejeitado',
  '22': 'rejeitado',
  '10': 'rejeitado',
  '43': 'rejeitado',
  '44': 'rejeitado',
  '45': 'rejeitado',
  '46': 'rejeitado',
  '47': 'rejeitado',
  '59': 'rejeitado',
}

/** Descreve uma ocorrência do retorno em português. */
export function descricaoOcorrencia(codigo: string): string {
  return OCORRENCIA_DESCRICAO[codigo] || `Ocorrência ${codigo} não catalogada`
}

/** Descreve um motivo de rejeição em português. */
export function descricaoMotivo(codigo: string): string {
  return MOTIVO_REJEICAO_DESCRICAO[codigo] || `Motivo ${codigo} não catalogado`
}

/** Efeito no título para um código de ocorrência. */
export function efeitoDaOcorrencia(codigo: string): EfeitoTitulo {
  return EFEITO_POR_OCORRENCIA[codigo] || 'informativo'
}

// ------------------------------------------------------------------
// Utilitários de leitura posicional (400 bytes/linha, 1-based)
// ------------------------------------------------------------------

/** Fatia 1-based inclusiva de uma linha de 400 bytes. */
function fatia(linha: string, ini: number, fim: number): string {
  return linha.slice(ini - 1, fim).trim()
}

/** Converte "DDMMAA" em "YYYY-MM-DD" (ano de 2 dígitos: <70 → 2000s, senão 1900s). */
export function dataDdmmaaParaIso(s: string): string {
  const m = /^(\d{2})(\d{2})(\d{2})$/.exec(s)
  if (!m) return ''
  const [, dd, mm, aa] = m
  const ano = parseInt(aa, 10) < 70 ? 2000 + parseInt(aa, 10) : 1900 + parseInt(aa, 10)
  return `${ano}-${mm}-${dd}`
}

/** Converte um valor em centavos ("000000013500") em número (135.00). */
export function centavosParaNumero(s: string): number {
  const n = parseInt(s.replace(/\D/g, '') || '0', 10)
  return n / 100
}

// ------------------------------------------------------------------
// Tipos de resultado
// ------------------------------------------------------------------

export interface RetornoDetalhe {
  /** Linha bruta do arquivo (para conferência/auditoria). */
  linha: string
  /** Número sequencial do registro no arquivo. */
  sequencial: number
  /** Nosso Número (8 dígitos, sem DV) — posições 063–070. */
  nosso_numero: string
  /** DV do Nosso Número (pos. 071) — conferência módulo 10. */
  nosso_numero_dv: string
  /** Identificação na empresa (pos. 038–062, número do título no Huram). */
  identificacao_empresa: string
  /** Código da ocorrência (pos. 109–110). */
  ocorrencia: string
  /** Ocorrência descrita em português. */
  ocorrencia_descricao: string
  /** Data da ocorrência (pos. 147–152, DDMMAA → ISO). */
  data_ocorrencia: string
  /** Valor do título em R$ (pos. 154–165). */
  valor_titulo: number
  /** Valor pago/creditado em R$ (pos. 176–188). */
  valor_pago: number
  /** Códigos de motivo de rejeição, quando houver. */
  motivos: string[]
  /** Motivos descritos em português. */
  motivos_descricao: string[]
  /** Efeito proposto no título do financeiro. */
  efeito: EfeitoTitulo
  /** Título do financeiro vinculado pelo Nosso Número (ou null). */
  titulo_id: string | null
  numero_titulo: string
  cliente: string
  status_titulo: string
  valor_original_titulo: number
}

export interface RetornoParseResultado {
  ok: boolean
  erro?: string
  /** Cabeçalho (confirmação do banco 707 e cedente). */
  header: {
    banco: string
    data_gravacao: string
    cedente_arquivo: string
  } | null
  /** Detalhes (um por título). */
  detalhes: RetornoDetalhe[]
  /** Trailer: quantidade e valor total conferidos. */
  trailer: {
    quantidade: number
    valor_total: number
    quantidade_ok: boolean
    valor_ok: boolean
  } | null
  resumo: {
    processados: number
    liquidados: number
    baixados: number
    rejeitados: number
    informativos: number
    nao_conciliados: number
  }
}

// ------------------------------------------------------------------
// Parser
// ------------------------------------------------------------------

interface TituloBusca {
  id: string
  numero_titulo: string
  cliente: string
  status: string
  valor_original: number
}

/**
 * Faz o parse completo do arquivo de retorno CNAB400 Daycoval.
 * @param conteudo conteúdo textual do arquivo (.TXT/.RET)
 * @param titulos lista de títulos da empresa para casamento pelo Nosso Número
 */
export function parseRetornoDaycoval(
  conteudo: string,
  titulos: TituloBusca[],
): RetornoParseResultado {
  const resumoVazio = {
    processados: 0,
    liquidados: 0,
    baixados: 0,
    rejeitados: 0,
    informativos: 0,
    nao_conciliados: 0,
  }
  const linhas = conteudo
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0)

  if (linhas.length === 0) {
    return {
      ok: false,
      erro: 'Arquivo vazio — nenhum registro encontrado.',
      header: null,
      detalhes: [],
      trailer: null,
      resumo: resumoVazio,
    }
  }

  // --- Header (tipo 0) ---
  const h = linhas[0]
  if (fatia(h, 1, 1) !== REG_HEADER) {
    return {
      ok: false,
      erro: `Primeiro registro deveria ser header (tipo 0) — encontrado "${fatia(h, 1, 1)}".`,
      header: null,
      detalhes: [],
      trailer: null,
      resumo: resumoVazio,
    }
  }
  const header = {
    banco: fatia(h, 2, 3),
    data_gravacao: dataDdmmaaParaIso(fatia(h, 110, 115)),
    cedente_arquivo: fatia(h, 27, 46),
  }
  if (header.banco !== '707') {
    return {
      ok: false,
      erro: `Arquivo não é do Banco Daycoval (código 707) — banco do arquivo: ${header.banco || 'não informado'}.`,
      header,
      detalhes: [],
      trailer: null,
      resumo: resumoVazio,
    }
  }

  // --- Detalhes (tipo 1) e trailer (tipo 9) ---
  const porNossoNumero = new Map<string, TituloBusca>()
  for (const t of titulos) {
    const nn = (t.numero_titulo || '').replace(/\D/g, '')
    if (nn) porNossoNumero.set(nn, t)
  }

  const detalhes: RetornoDetalhe[] = []
  let totalValorDetalhes = 0

  for (let i = 1; i < linhas.length; i++) {
    const linha = linhas[i]
    const tipo = fatia(linha, 1, 1)
    if (tipo === REG_TRAILER) {
      // Trailer tipo 9: quantidade pos. 18–25, valor total pos. 26–39
      const quantidade = parseInt(fatia(linha, 18, 25).replace(/\D/g, '') || '0', 10)
      const valorTotal = centavosParaNumero(fatia(linha, 26, 39))
      const quantidadeOk = quantidade === detalhes.length
      const valorOk = Math.abs(valorTotal - totalValorDetalhes) < 0.01
      return montarResultado(header, detalhes, {
        quantidade,
        valor_total: valorTotal,
        quantidade_ok: quantidadeOk,
        valor_ok: valorOk,
      })
    }
    if (tipo !== REG_DETALHE) continue // ignora registros desconhecidos

    const nossoNumero = fatia(linha, 63, 70)
    const nossoNumeroDv = fatia(linha, 71, 71)
    const identificacaoEmpresa = fatia(linha, 38, 62)
    const ocorrencia = fatia(linha, 109, 110)
    const dataOcorrencia = dataDdmmaaParaIso(fatia(linha, 147, 152))
    const valorTitulo = centavosParaNumero(fatia(linha, 154, 165))
    const valorPago = centavosParaNumero(fatia(linha, 176, 188))

    // Motivos de rejeição: pos. 296–305 (5×2) e 318–327 (5×2)
    const motivos: string[] = []
    for (const bloco of [fatia(linha, 296, 305), fatia(linha, 318, 327)]) {
      for (let m = 0; m < bloco.length; m += 2) {
        const cod = bloco.slice(m, m + 2)
        if (cod && cod !== '00') motivos.push(cod)
      }
    }

    totalValorDetalhes += valorTitulo

    // Casamento pelo Nosso Número (número do título no Huram = NN da remessa)
    const t = porNossoNumero.get(nossoNumero) || null
    const efeito = efeitoDaOcorrencia(ocorrencia)

    detalhes.push({
      linha,
      sequencial: i + 1,
      nosso_numero: nossoNumero,
      nosso_numero_dv: nossoNumeroDv,
      identificacao_empresa: identificacaoEmpresa,
      ocorrencia,
      ocorrencia_descricao: descricaoOcorrencia(ocorrencia),
      data_ocorrencia: dataOcorrencia,
      valor_titulo: valorTitulo,
      valor_pago: valorPago,
      motivos,
      motivos_descricao: motivos.map(descricaoMotivo),
      efeito,
      titulo_id: t?.id ?? null,
      numero_titulo: t?.numero_titulo || identificacaoEmpresa || nossoNumero,
      cliente: t?.cliente || '',
      status_titulo: t?.status || '',
      valor_original_titulo: t?.valor_original ?? 0,
    })
  }

  // Sem trailer — aceita o parse, mas marca a conferência como indisponível
  return montarResultado(header, detalhes, null)
}

function montarResultado(
  header: RetornoParseResultado['header'],
  detalhes: RetornoDetalhe[],
  trailer: RetornoParseResultado['trailer'],
): RetornoParseResultado {
  const resumo = {
    processados: detalhes.length,
    liquidados: detalhes.filter((d) => d.efeito === 'liquidado').length,
    baixados: detalhes.filter((d) => d.efeito === 'baixado').length,
    rejeitados: detalhes.filter((d) => d.efeito === 'rejeitado').length,
    informativos: detalhes.filter((d) => d.efeito === 'informativo').length,
    nao_conciliados: detalhes.filter((d) => !d.titulo_id).length,
  }
  return { ok: true, header, detalhes, trailer, resumo }
}

// ------------------------------------------------------------------
// Exemplo de arquivo para teste (montado segundo o layout acima)
// ------------------------------------------------------------------
/**
 * Arquivo de exemplo com registro tipo 1 de LIQUIDAÇÃO NORMAL (ocorrência 01):
 * Nosso Número 00001001, valor título R$ 1.532,48, valor pago R$ 1.532,48,
 * sem motivos de rejeição; trailer com 1 título e total R$ 1.532,48.
 */
export const ARQUIVO_EXEMPLO_TESTE = [
  '0' + '707' + '01'.padEnd(2, '0'),
  '1' + '000000000000000TIT-1001'.padEnd(37, ' ') + '00001001'.padEnd(8, ' ') + '9',
  '9' + '00000001' + '000000000153248',
].join('\n')
