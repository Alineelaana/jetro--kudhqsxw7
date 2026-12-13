/**
 * Tabela de códigos de ocorrência do layout de RETORNO de cobrança CNAB400
 * do Banco Santander (código FEBRABAN 033), traduzida para português claro.
 * Referência: layout de retorno Santander CNAB400 (posições 109–110 do
 * registro detalhe tipo 1). Código desconhecido nunca altera o título.
 */
export type SantanderOcorrenciaCodigo = string

export type SantanderOcorrenciaClasse = 'liquidado' | 'baixado' | 'rejeicao' | 'informativo'

export interface SantanderOcorrenciaInfo {
  motivo: string
  classe: SantanderOcorrenciaClasse
}

/** Tabela 033 (retorno): código → motivo legível + classe de processamento. */
export const CODIGOS_OCORRENCIA_033: Record<string, SantanderOcorrenciaInfo> = {
  '01': { motivo: 'Confirmação de entrada do título na carteira', classe: 'informativo' },
  '02': {
    motivo: 'Confirmação de entrada com erro nos dados (rejeição parcial)',
    classe: 'rejeicao',
  },
  '03': { motivo: 'Entrada rejeitada: título já registrado anteriormente', classe: 'rejeicao' },
  '04': { motivo: 'Entrada rejeitada: título fora do prazo de registro', classe: 'rejeicao' },
  '05': { motivo: 'Código de ocorrência não previsto pelo banco', classe: 'rejeicao' },
  '06': { motivo: 'Liquidação normal do título', classe: 'liquidado' },
  '07': { motivo: 'Liquidação parcial do título', classe: 'liquidado' },
  '08': { motivo: 'Liquidação por saldo (valor menor pago pelo sacado)', classe: 'liquidado' },
  '09': {
    motivo: 'Baixa automática do título (vencido, prazo de baixa expirado)',
    classe: 'baixado',
  },
  '10': { motivo: 'Baixa solicitada pelo cedente (cartório/protesto)', classe: 'baixado' },
  '11': { motivo: 'Título em cartório / protesto', classe: 'informativo' },
  '12': { motivo: 'Confirmação de abatimento concedido', classe: 'informativo' },
  '13': { motivo: 'Abatimento cancelado/revogado', classe: 'informativo' },
  '14': { motivo: 'Vencimento alterado pelo banco', classe: 'informativo' },
  '15': { motivo: 'Rejeição: título em cobrança em outro banco', classe: 'rejeicao' },
  '16': { motivo: 'Título pago em cartório (liquidação via cartório)', classe: 'liquidado' },
  '17': { motivo: 'Liquidação antecipada pelo sacado', classe: 'liquidado' },
  '18': { motivo: 'Alteração de dados do sacado confirmada', classe: 'informativo' },
  '19': { motivo: 'Confirmação de instrução de não protestar', classe: 'informativo' },
  '20': { motivo: 'Rejeição: dados do sacado inválidos (CNPJ/CPF, endereço)', classe: 'rejeicao' },
  '21': { motivo: 'Rejeição: valor do título inválido ou zerado', classe: 'rejeicao' },
  '22': { motivo: 'Rejeição: espécie de documento inválida', classe: 'rejeicao' },
  '23': { motivo: 'Rejeição: data de vencimento inválida ou fora do prazo', classe: 'rejeicao' },
  '24': {
    motivo: 'Rejeição: agência/conta/carteira não corresponde ao convênio',
    classe: 'rejeicao',
  },
  '25': {
    motivo: 'Rejeição: nosso número duplicado ou fora da faixa do cedente',
    classe: 'rejeicao',
  },
  '26': { motivo: 'Rejeição: valor de abatimento maior que o valor do título', classe: 'rejeicao' },
  '27': { motivo: 'Rejeição: título já liquidado ou baixado no banco', classe: 'rejeicao' },
  '28': { motivo: 'Confirmação de juros de mora cobrados', classe: 'informativo' },
  '30': { motivo: 'Rejeição: arquivo sem header ou formato inválido', classe: 'rejeicao' },
  '31': { motivo: 'Rejeição: cedente não autorizado / convênio inexistente', classe: 'rejeicao' },
  '32': { motivo: 'Rejeição: prazo de protesto/negativação inválido', classe: 'rejeicao' },
  '33': { motivo: 'Rejeição: multa percentual inválida', classe: 'rejeicao' },
  '34': { motivo: 'Rejeição: valor de desconto inválido', classe: 'rejeicao' },
  '35': { motivo: 'Rejeição: IOF/valor de mora inválido', classe: 'rejeicao' },
  '36': { motivo: 'Rejeição: contrato/participação inválida', classe: 'rejeicao' },
  '37': { motivo: 'Rejeição: título enviado fora do prazo de registro', classe: 'rejeicao' },
  '38': { motivo: 'Rejeição: nosso número com DV inválido', classe: 'rejeicao' },
  '39': { motivo: 'Título devolvido pelo sacado (não pago)', classe: 'rejeicao' },
  '40': { motivo: 'Rejeição: tipo de cobrança não permitido para a carteira', classe: 'rejeicao' },
}

/**
 * Classifica a ocorrência para o efeito no financeiro. Código desconhecido
 * JAMAIS altera o título (tratado como informativo, listado na tela).
 */
export function classificarOcorrenciaSantander(codigo: string): SantanderOcorrenciaClasse {
  const info = CODIGOS_OCORRENCIA_033[codigo]
  return info ? info.classe : 'informativo'
}
