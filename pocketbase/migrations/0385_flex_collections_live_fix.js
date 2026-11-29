/// <reference path="../pb_data/types.d.ts" />
///
/// Migração 0385 — Corretiva FLEX: cria flex_accounts e flex_movements no vivo
///
/// A 0370 registrou aplicação sem criar as coleções; a 0371 corretiva não
/// chegou a rodar no backend ativo (verificação por db_describe_object em
/// 2026-11-29 mostrou as duas ausentes). Esta migração é idempotente: se a
/// coleção já existe, é no-op. flex_movements já nasce com marca/fornecedor
/// (requisito do Relatório de FLEX). new Collection({...}) LITERAL inline —
/// spec em variável falha na validação (convenção do projeto).
///
migrate(
  (app) => {
    // ---------- 1. Conta do representante (empresa+filial+RCA única) ----------
    let accExists = false
    try {
      app.findCollectionByNameOrId('flex_accounts')
      accExists = true
      console.log('0385 skip flex_accounts (já existe)')
    } catch (err) {
      accExists = false
    }
    if (!accExists) {
      app.save(
        new Collection({
          name: 'flex_accounts',
          type: 'base',
          listRule: '',
          viewRule: '',
          createRule: '',
          updateRule: '',
          deleteRule: '',
          fields: [
            { name: 'empresa_id', type: 'text' },
            { name: 'filial_id', type: 'text' },
            { name: 'rca_id', type: 'text' },
            { name: 'rca_name', type: 'text' },
            { name: 'gerente_id', type: 'text' },
            { name: 'gerente_name', type: 'text' },
            { name: 'equipe_id', type: 'text' },
            { name: 'equipe_name', type: 'text' },
            { name: 'balance', type: 'number' },
            { name: 'reserved', type: 'number' },
          ],
          indexes: [
            'CREATE UNIQUE INDEX idx_flex_accounts_scope ON flex_accounts (empresa_id, filial_id, rca_id)',
          ],
        }),
      )
      console.log('0385 created flex_accounts')
    }

    // ---------- 2. Ledger de movimentos (append-only) ----------
    let movCol = null
    let movExists = false
    try {
      movCol = app.findCollectionByNameOrId('flex_movements')
      movExists = true
      console.log('0385 skip flex_movements (já existe)')
    } catch (err) {
      movExists = false
    }
    if (!movExists) {
      app.save(
        new Collection({
          name: 'flex_movements',
          type: 'base',
          listRule: '',
          viewRule: '',
          createRule: '',
          updateRule: '',
          deleteRule: '',
          fields: [
            {
              name: 'type',
              type: 'select',
              values: [
                'credito_gerado',
                'credito_liberado',
                'reserva',
                'flex_gasto',
                'liberacao_reserva',
                'estorno',
                'ajuste',
              ],
              maxSelect: 1,
            },
            {
              name: 'status',
              type: 'select',
              values: ['efetivado', 'reservado', 'cancelado', 'estornado'],
              maxSelect: 1,
            },
            {
              name: 'external_id',
              type: 'text',
            },
            { name: 'empresa_id', type: 'text' },
            { name: 'filial_id', type: 'text' },
            { name: 'rca_id', type: 'text' },
            { name: 'rca_name', type: 'text' },
            { name: 'gerente_id', type: 'text' },
            { name: 'gerente_name', type: 'text' },
            { name: 'equipe_id', type: 'text' },
            { name: 'equipe_name', type: 'text' },
            { name: 'cliente_id', type: 'text' },
            { name: 'cliente_name', type: 'text' },
            { name: 'produto_id', type: 'text' },
            { name: 'produto_descricao', type: 'text' },
            { name: 'marca', type: 'text' },
            { name: 'fornecedor', type: 'text' },
            { name: 'quantidade', type: 'number' },
            { name: 'preco_base', type: 'number' },
            { name: 'preco_negociado', type: 'number' },
            { name: 'valor_flex', type: 'number' },
            { name: 'charged_value', type: 'number' },
            { name: 'pedido_fv', type: 'text' },
            { name: 'pedido_huram', type: 'text' },
            { name: 'nf', type: 'text' },
            { name: 'integration_status', type: 'text' },
            { name: 'link_type', type: 'text' },
            { name: 'link_id', type: 'text' },
            { name: 'link_cliente_id', type: 'text' },
            { name: 'link_cliente_name', type: 'text' },
            { name: 'reason', type: 'text' },
            { name: 'balance_before', type: 'number' },
            { name: 'balance_after', type: 'number' },
            { name: 'reserved_before', type: 'number' },
            { name: 'reserved_after', type: 'number' },
            { name: 'created_by', type: 'text' },
          ],
          indexes: [
            'CREATE UNIQUE INDEX idx_flex_mov_external ON flex_movements (external_id) WHERE external_id != ""',
            'CREATE INDEX idx_flex_mov_scope ON flex_movements (empresa_id, filial_id, rca_id)',
          ],
        }),
      )
      console.log('0385 created flex_movements (com marca/fornecedor)')
    }
  },
  (app) => {
    // rollback: remove as coleções se existirem (idempotente)
    try {
      const mv = app.findCollectionByNameOrId('flex_movements')
      if (mv) app.delete(mv)
    } catch (err) {}
    try {
      const acc = app.findCollectionByNameOrId('flex_accounts')
      if (acc) app.delete(acc)
    } catch (err) {}
  },
)
