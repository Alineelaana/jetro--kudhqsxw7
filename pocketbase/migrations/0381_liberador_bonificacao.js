//
// 0381 — Flag "Liberador" + vínculo de bonificação (regra enviada pelo usuário ao AvatarFV)
//
// Aditiva e idempotente:
//  - users.liberador (bool, default false): habilita o usuário a liberar pedidos
//    pendentes de análise comercial, conforme os tipos marcados.
//  - users.liberador_tipos (json): array de tipos que o liberador pode liberar.
//    Estrutura extensível: ["bonificacao","consumo_proprio","desconto_acima","restricao_financeira"].
//  - sales_orders.bonificacao_pedido_venda (text): número do pedido de venda vinculado
//    exigido em todo pedido de bonificação.
//  - sales_orders.bonificacao_vinculo_validado (text): resultado da validação do vínculo
//    (ex.: "venda 1234 mesmo dia/rede") para auditoria.
// Edição dos campos de usuário fica restrita a SUP pelo guard users_liberador_guard.js
// (mesmo padrão do pode_desconto_acima — guard users_discount_flag_guard.js).
//
migrate(
  (app) => {
    // --- users.liberador / users.liberador_tipos ---
    var usersCol = app.findCollectionByNameOrId('users')
    if (!usersCol.fields.getByName('liberador')) {
      usersCol.fields.add(
        new Field({
          type: 'bool',
          name: 'liberador',
          required: false,
          presentable: false,
        }),
      )
    }
    if (!usersCol.fields.getByName('liberador_tipos')) {
      usersCol.fields.add(
        new Field({
          type: 'json',
          name: 'liberador_tipos',
          required: false,
          presentable: false,
          maxSize: 2000000,
        }),
      )
    }
    app.save(usersCol)

    // --- sales_orders.bonificacao_pedido_venda / bonificacao_vinculo_validado ---
    var ordersCol = app.findCollectionByNameOrId('sales_orders')
    if (!ordersCol.fields.getByName('bonificacao_pedido_venda')) {
      ordersCol.fields.add(
        new Field({
          type: 'text',
          name: 'bonificacao_pedido_venda',
          required: false,
          presentable: false,
          max: 40,
        }),
      )
    }
    if (!ordersCol.fields.getByName('bonificacao_vinculo_validado')) {
      ordersCol.fields.add(
        new Field({
          type: 'text',
          name: 'bonificacao_vinculo_validado',
          required: false,
          presentable: false,
          max: 200,
        }),
      )
    }
    app.save(ordersCol)
  },
  (app) => {
    // Down: remove os campos adicionados (idempotente)
    var usersCol = app.findCollectionByNameOrId('users')
    var f1 = usersCol.fields.getByName('liberador')
    if (f1) usersCol.fields.removeByName('liberador')
    var f2 = usersCol.fields.getByName('liberador_tipos')
    if (f2) usersCol.fields.removeByName('liberador_tipos')
    app.save(usersCol)

    var ordersCol = app.findCollectionByNameOrId('sales_orders')
    var f3 = ordersCol.fields.getByName('bonificacao_pedido_venda')
    if (f3) ordersCol.fields.removeByName('bonificacao_pedido_venda')
    var f4 = ordersCol.fields.getByName('bonificacao_vinculo_validado')
    if (f4) ordersCol.fields.removeByName('bonificacao_vinculo_validado')
    app.save(ordersCol)
  },
)
