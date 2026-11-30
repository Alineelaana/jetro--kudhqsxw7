// Migration 0390 — Tabela de preço exclusiva por rede.
// Cria o campo network_id (texto, opcional) na coleção price_tables.
// Uma tabela com network_id preenchido fica EXCLUSIVA daquela rede: só pode
// ser usada em pedidos de clientes (partners.network_id) da mesma rede.
// A gravação do vínculo é feita pela tela "Redes de Clientes" ao marcar a
// tabela; validações no editor de pedidos e no POST /pedidos (AvatarFV).
// Idempotente: só adiciona o campo/índice que não existir.
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('price_tables')

    if (!col.fields.getByName('network_id')) {
      col.fields.add(new TextField({ name: 'network_id', max: 30 }))
    }

    // Consulta por rede (não único: várias tabelas podem ser da mesma rede).
    try {
      col.addIndex('idx_price_tables_network_id', false, 'network_id', '')
    } catch (_) {}

    app.save(col)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('price_tables')
      try {
        col.removeIndex('idx_price_tables_network_id')
      } catch (_) {}
      const f = col.fields.getByName('network_id')
      if (f) col.fields.remove(f)
      app.save(col)
    } catch (_) {}
  },
)
