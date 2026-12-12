// 0409 — Santander: cancelamento de remessas (ADITIVA e idempotente)
// Adiciona em financial_santander_remessas os campos de auditoria do
// cancelamento (status 'cancelada' já era previsto na 0404):
//   cancelada_em  — data/hora ISO do cancelamento
//   cancelada_por — nome/e-mail de quem cancelou
// Os boletos (financial_santander_boletos) já possuem o campo status,
// usado para marcar 'cancelado' sem apagar o registro.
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

    if (!hasField('cancelada_em')) {
      col.fields.add(
        new TextField({
          name: 'cancelada_em',
          max: 0,
        }),
      )
    }
    if (!hasField('cancelada_por')) {
      col.fields.add(
        new TextField({
          name: 'cancelada_por',
          max: 0,
        }),
      )
    }
    if (!hasField('cancelamento_motivo')) {
      col.fields.add(
        new TextField({
          name: 'cancelamento_motivo',
          max: 0,
        }),
      )
    }

    app.save(col)
    console.log('0409: campos de cancelamento garantidos em financial_santander_remessas')
  },
  (app) => {
    const col = app.findCollectionByNameOrId('financial_santander_remessas')
    for (const name of ['cancelada_em', 'cancelada_por', 'cancelamento_motivo']) {
      try {
        col.fields.removeByName(name)
      } catch (_) {}
    }
    app.save(col)
  },
)
