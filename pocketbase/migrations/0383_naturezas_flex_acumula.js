//
// 0383 — Autorização de naturezas de pedido por usuário + flag "Flex acumula"
//
// Aditiva e idempotente:
//  - users.autorizado_digitar_pedidos (bool, default false): quando DESMARCADA,
//    o usuário só digita PEDIDO DE VENDA. Quando marcada, habilita as naturezas
//    listadas em naturezas_autorizadas. Visível/alterável SOMENTE por SUP
//    (guard users_naturezas_guard.js — mesmo padrão do pode_desconto_acima).
//  - users.naturezas_autorizadas (json): array de naturezas que o usuário pode
//    digitar: ["venda","bonificacao","consumo_proprio","compra","devolucao"].
//    "venda" é sempre autorizada a todos, mesmo sem a flag.
//  - empresas.flex_acumula (bool, default true): regra da tela FLEX — define se
//    o saldo FLEX gerado ACUMULA na conta do RCA ("acumula") ou é consumido/
//    zerado no período ("não acumula"). Visível/alterável SOMENTE por SUP.
//
migrate(
  (app) => {
    // --- users.autorizado_digitar_pedidos / users.naturezas_autorizadas ---
    var usersCol = app.findCollectionByNameOrId('users')
    if (!usersCol.fields.getByName('autorizado_digitar_pedidos')) {
      usersCol.fields.add(
        new Field({
          type: 'bool',
          name: 'autorizado_digitar_pedidos',
          required: false,
          presentable: false,
        }),
      )
    }
    if (!usersCol.fields.getByName('naturezas_autorizadas')) {
      usersCol.fields.add(
        new Field({
          type: 'json',
          name: 'naturezas_autorizadas',
          required: false,
          presentable: false,
          maxSize: 2000000,
        }),
      )
    }
    app.save(usersCol)

    // --- empresas.flex_acumula ---
    var empresasCol = app.findCollectionByNameOrId('empresas')
    if (!empresasCol.fields.getByName('flex_acumula')) {
      empresasCol.fields.add(
        new Field({
          type: 'bool',
          name: 'flex_acumula',
          required: false,
          presentable: false,
        }),
      )
    }
    app.save(empresasCol)
  },
  (app) => {
    // Down: remove os campos adicionados (idempotente)
    var usersCol = app.findCollectionByNameOrId('users')
    var f1 = usersCol.fields.getByName('autorizado_digitar_pedidos')
    if (f1) usersCol.fields.removeByName('autorizado_digitar_pedidos')
    var f2 = usersCol.fields.getByName('naturezas_autorizadas')
    if (f2) usersCol.fields.removeByName('naturezas_autorizadas')
    app.save(usersCol)

    var empresasCol = app.findCollectionByNameOrId('empresas')
    var f3 = empresasCol.fields.getByName('flex_acumula')
    if (f3) empresasCol.fields.removeByName('flex_acumula')
    app.save(empresasCol)
  },
)
