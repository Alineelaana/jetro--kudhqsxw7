//
// 0386 — Limite percentual de FLEX configurável por empresa
//
// Aditiva e idempotente (nunca editar migração já aplicada):
//  - empresas.flex_percent_limite (number, default 10): limite percentual de
//    FLEX por item (pra cima OU pra baixo, |flex| <= limite% do valor do
//    item). Usado no POST /pedidos do Avatar FV, no POST /flex-movimento e na
//    digitação interna de pedidos. Fallback 10 quando não configurado.
//    Visível/alterável SOMENTE por usuário SUP (mesmo molde do flex_acumula).
//
migrate(
  (app) => {
    var empresasCol = app.findCollectionByNameOrId('empresas')
    if (!empresasCol.fields.getByName('flex_percent_limite')) {
      empresasCol.fields.add(
        new Field({
          type: 'number',
          name: 'flex_percent_limite',
          required: false,
          presentable: false,
        }),
      )
    }
    app.save(empresasCol)

    // Backfill idempotente: empresas sem valor configurado recebem 10.
    var empresas = app.findRecordsByFilter(
      'empresas',
      'flex_percent_limite = "" || flex_percent_limite = 0',
      '',
      0,
      0,
    )
    for (var i = 0; i < empresas.length; i++) {
      var emp = empresas[i]
      emp.set('flex_percent_limite', 10)
      app.save(emp)
    }
  },
  (app) => {
    // Down: remove o campo adicionado (idempotente)
    var empresasCol = app.findCollectionByNameOrId('empresas')
    var f = empresasCol.fields.getByName('flex_percent_limite')
    if (f) empresasCol.fields.removeByName('flex_percent_limite')
    app.save(empresasCol)
  },
)
