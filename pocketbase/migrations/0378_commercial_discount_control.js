/// <reference path="../pb_data/types.d.ts" />
// 0378 — Controle de desconto por vendedor (Liberações Comerciais):
// - users: `pode_desconto_acima` (bool) — marca o RCA/vendedor autorizado a
//   enviar pedidos com desconto acima do limite permitido.
// - sales_orders: campos de restrição de análise comercial:
//   `restricao_comercial` (text: '' | 'pendente_analise' | 'liberado' | 'recusado'),
//   `restricao_motivo` (text), `restricao_liberado_por` (text),
//   `restricao_liberado_at` (text).
// Migração ADITIVA e idempotente: só adiciona o campo se ele ainda não existir.

migrate(
  (app) => {
    // ---------- users.pode_desconto_acima ----------
    try {
      var usersCol = app.findCollectionByNameOrId('users')
    } catch (err) {
      throw new Error('0378: coleção users não encontrada')
    }
    var temToggle = false
    try {
      usersCol.fields.getByName('pode_desconto_acima')
      temToggle = true
      console.log('0378 skip users.pode_desconto_acima (já existe)')
    } catch (err) {
      temToggle = false
    }
    if (!temToggle) {
      usersCol.fields.add(
        new Field({
          name: 'pode_desconto_acima',
          type: 'bool',
        }),
      )
      app.save(usersCol)
      console.log('0378 created users.pode_desconto_acima')
    }

    // ---------- sales_orders.restricao_* ----------
    try {
      var soCol = app.findCollectionByNameOrId('sales_orders')
    } catch (err) {
      throw new Error('0378: coleção sales_orders não encontrada')
    }
    var novos = [
      { name: 'restricao_comercial', type: 'text' },
      { name: 'restricao_motivo', type: 'text' },
      { name: 'restricao_liberado_por', type: 'text' },
      { name: 'restricao_liberado_at', type: 'text' },
    ]
    for (var i = 0; i < novos.length; i++) {
      var jaTem = false
      try {
        soCol.fields.getByName(novos[i].name)
        jaTem = true
        console.log('0378 skip sales_orders.' + novos[i].name + ' (já existe)')
      } catch (err) {
        jaTem = false
      }
      if (!jaTem) {
        soCol.fields.add(
          new Field({
            name: novos[i].name,
            type: novos[i].type,
          }),
        )
        console.log('0378 created sales_orders.' + novos[i].name)
      }
    }
    app.save(soCol)
  },
  (app) => {
    // down: no-op — não destrói dados reais
  },
)
