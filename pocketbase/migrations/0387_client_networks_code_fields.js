// Migration 0387 — Redes de Clientes: ampliação da coleção client_networks
// (criada na 0155) com os campos que a tela "Redes de Clientes" usa:
//   - code: código sequencial de 4 dígitos, gerado pelo backend, único
//   - manager_ids: gerentes/supervisores/coordenadores responsáveis (multi)
//   - purchase_contacts: responsáveis por compras (json: nome/telefone/email)
//   - price_table_ids: tabelas de preço disponíveis para a rede (multi)
// Idempotente: só adiciona campo que não existir. Não toca em regras/índices
// existentes da 0155 (network_restriction_* em partners permanece).
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('client_networks')

    if (!col.fields.getByName('code')) {
      col.fields.add(new TextField({ name: 'code', max: 10 }))
    }
    if (!col.fields.getByName('manager_ids')) {
      col.fields.add(
        new RelationField({
          name: 'manager_ids',
          collectionId: '_pb_users_auth_',
          maxSelect: 20,
          cascadeDelete: false,
        }),
      )
    }
    if (!col.fields.getByName('purchase_contacts')) {
      col.fields.add(new JSONField({ name: 'purchase_contacts', maxSize: 2000000 }))
    }
    if (!col.fields.getByName('price_table_ids')) {
      col.fields.add(
        new RelationField({
          name: 'price_table_ids',
          collectionId: app.findCollectionByNameOrId('price_tables').id,
          maxSelect: 50,
          cascadeDelete: false,
        }),
      )
    }

    // Índice único do código da rede (código sequencial, nunca repetido).
    try {
      col.addIndex('idx_client_networks_code_unique', true, 'code', '')
    } catch (_) {}
    try {
      col.addIndex('idx_client_networks_price_tables', false, 'price_table_ids', '')
    } catch (_) {}

    app.save(col)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('client_networks')
      try {
        col.removeIndex('idx_client_networks_code_unique')
      } catch (_) {}
      try {
        col.removeIndex('idx_client_networks_price_tables')
      } catch (_) {}
      const names = ['code', 'manager_ids', 'purchase_contacts', 'price_table_ids']
      for (let i = 0; i < names.length; i++) {
        const f = col.fields.getByName(names[i])
        if (f) col.fields.remove(f)
      }
      app.save(col)
    } catch (_) {}
  },
)
