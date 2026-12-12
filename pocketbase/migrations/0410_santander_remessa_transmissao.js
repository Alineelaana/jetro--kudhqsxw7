// 0410 — Santander: controle de TRANSMISSÃO da remessa (ADITIVA e idempotente)
// O arquivo de baixa (CNAB 400, ocorrência 02) só se aplica quando a remessa
// cancelada já foi TRANSMITIDA ao banco — os títulos existem na carteira do
// banco e precisam ser baixados. Se a remessa nunca foi transmitida (só gerada),
// os títulos não existem no banco e a baixa não se aplica.
// Novos campos em financial_santander_remessas:
//   transmitida_em  — data/hora ISO em que o operador marcou a transmissão
//   transmitida_por — nome/e-mail de quem marcou
// E o rastro do ARQUIVO DE BAIXA (CNAB 400, ocorrência 02) gerado após o
// cancelamento de uma remessa transmitida:
//   baixa_arquivo_nome   — nome do TXT de baixa (ex.: SANB18111.TXT)
//   baixa_sequencia_dia  — sequência do dia da baixa (numeração própria)
//   baixa_gerada_em      — data/hora da geração do arquivo de baixa
//   baixa_gerada_por     — quem gerou
//   baixa_quantidade     — nº de títulos (registros tipo 1 ocorrência 02)
//   baixa_valor_total    — valor total dos títulos baixados
// Nenhum dado existente é alterado ou destruído.
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('financial_santander_remessas')

    const hasField = (name) => {
      try {
        col.fields.getByName(name)
        return true
      } catch (_) {
        return false
      }
    }

    if (!hasField('transmitida_em')) {
      col.fields.add(
        new TextField({
          name: 'transmitida_em',
        }),
      )
    }
    if (!hasField('transmitida_por')) {
      col.fields.add(
        new TextField({
          name: 'transmitida_por',
        }),
      )
    }

    const textFields = ['baixa_arquivo_nome', 'baixa_gerada_em', 'baixa_gerada_por']
    for (const name of textFields) {
      if (!hasField(name)) {
        col.fields.add(new TextField({ name }))
      }
    }
    const numberFields = ['baixa_sequencia_dia', 'baixa_quantidade', 'baixa_valor_total']
    for (const name of numberFields) {
      if (!hasField(name)) {
        col.fields.add(new NumberField({ name }))
      }
    }

    app.save(col)
    console.log('0410: campos de transmissão e baixa garantidos em financial_santander_remessas')
  },
  (app) => {
    const col = app.findCollectionByNameOrId('financial_santander_remessas')
    for (const name of [
      'transmitida_em',
      'transmitida_por',
      'baixa_arquivo_nome',
      'baixa_gerada_em',
      'baixa_gerada_por',
      'baixa_sequencia_dia',
      'baixa_quantidade',
      'baixa_valor_total',
    ]) {
      try {
        col.fields.removeByName(name)
      } catch (_) {}
    }
    app.save(col)
  },
)
