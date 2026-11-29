/// <reference path="../pb_data/types.d.ts" />
// 0379 — Corretiva ADITIVA e idempotente das Liberações Comerciais:
// a 0369 e a 0378 constavam como aplicadas mas os objetos reais não existem no
// backend (coleções commercial_release_divergences/decisions ausentes e campos
// users.pode_desconto_acima / sales_orders.restricao_* ausentes).
// Cria cada coleção/campo apenas se ainda não existir. Sem seed de dados.

migrate(
  (app) => {
    var authed = "@request.auth.id != ''"

    // ---------- 1. users.pode_desconto_acima ----------
    try {
      var usersCol = app.findCollectionByNameOrId('users')
      var temToggle = true
      try {
        usersCol.fields.getByName('pode_desconto_acima')
      } catch (err) {
        temToggle = false
      }
      if (!temToggle) {
        usersCol.fields.add(new Field({ name: 'pode_desconto_acima', type: 'bool' }))
        app.save(usersCol)
        console.log('0379 created users.pode_desconto_acima')
      } else {
        console.log('0379 skip users.pode_desconto_acima (já existe)')
      }
    } catch (err) {
      console.log('0379 aviso: users não encontrada — ' + err)
    }

    // ---------- 2. sales_orders.restricao_* ----------
    try {
      var soCol = app.findCollectionByNameOrId('sales_orders')
      var restricoes = [
        { name: 'restricao_comercial', type: 'text' },
        { name: 'restricao_motivo', type: 'text' },
        { name: 'restricao_liberado_por', type: 'text' },
        { name: 'restricao_liberado_at', type: 'text' },
      ]
      var faltam = []
      for (var i = 0; i < restricoes.length; i++) {
        var jaTem = true
        try {
          soCol.fields.getByName(restricoes[i].name)
        } catch (err) {
          jaTem = false
        }
        if (!jaTem) faltam.push(restricoes[i])
      }
      if (faltam.length > 0) {
        for (var j = 0; j < faltam.length; j++) {
          soCol.fields.add(new Field({ name: faltam[j].name, type: faltam[j].type }))
        }
        app.save(soCol)
        console.log('0379 created sales_orders.restricao_* (' + faltam.length + ' campos)')
      } else {
        console.log('0379 skip sales_orders.restricao_* (já existem)')
      }
    } catch (err) {
      console.log('0379 aviso: sales_orders não encontrada — ' + err)
    }

    // ---------- 3. commercial_release_requests (garante) ----------
    try {
      app.findCollectionByNameOrId('commercial_release_requests')
      console.log('0379 skip commercial_release_requests (já existe)')
    } catch (err) {
      app.save(
        new Collection({
          name: 'commercial_release_requests',
          type: 'base',
          listRule: authed,
          viewRule: authed,
          createRule: authed,
          updateRule: authed,
          deleteRule: null,
          fields: [
            { name: 'empresa_id', type: 'text' },
            { name: 'filial_id', type: 'text' },
            { name: 'order_id', type: 'text' },
            { name: 'order_number', type: 'text' },
            { name: 'client_id', type: 'text' },
            { name: 'client_name', type: 'text' },
            { name: 'rca_id', type: 'text' },
            { name: 'rca_name', type: 'text' },
            { name: 'requester_id', type: 'text' },
            { name: 'requester_name', type: 'text' },
            { name: 'responsavel_id', type: 'text' },
            { name: 'responsavel_name', type: 'text' },
            {
              name: 'status',
              type: 'select',
              maxSelect: 1,
              values: ['pendente', 'aprovada', 'recusada', 'cancelada'],
            },
            { name: 'negotiation_type', type: 'text' },
            { name: 'operation', type: 'text' },
            { name: 'freight_type', type: 'text' },
            { name: 'order_value', type: 'number' },
            { name: 'order_date', type: 'date' },
            { name: 'divergences_count', type: 'number' },
            { name: 'resolved_count', type: 'number' },
            { name: 'source', type: 'text' },
            { name: 'notes', type: 'text' },
            { name: 'created', type: 'autodate', onCreate: true },
            { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
          ],
          indexes: [
            'CREATE INDEX idx_crr_order ON commercial_release_requests (order_id)',
            'CREATE INDEX idx_crr_status ON commercial_release_requests (status)',
            'CREATE INDEX idx_crr_empresa ON commercial_release_requests (empresa_id)',
          ],
        }),
      )
      console.log('0379 created commercial_release_requests')
    }

    // ---------- 4. commercial_release_divergences ----------
    try {
      app.findCollectionByNameOrId('commercial_release_divergences')
      console.log('0379 skip commercial_release_divergences (já existe)')
    } catch (err) {
      app.save(
        new Collection({
          name: 'commercial_release_divergences',
          type: 'base',
          listRule: authed,
          viewRule: authed,
          createRule: authed,
          updateRule: authed,
          deleteRule: null,
          fields: [
            { name: 'request_id', type: 'text' },
            { name: 'order_id', type: 'text' },
            { name: 'order_item_id', type: 'text' },
            { name: 'product_code', type: 'text' },
            { name: 'product_description', type: 'text' },
            { name: 'quantity', type: 'number' },
            { name: 'table_price', type: 'number' },
            { name: 'requested_discount', type: 'number' },
            { name: 'discount_value', type: 'number' },
            { name: 'ipi_value', type: 'number' },
            { name: 'st_value', type: 'number' },
            { name: 'unit_with_taxes', type: 'number' },
            { name: 'rule_description', type: 'text' },
            {
              name: 'rule_type',
              type: 'select',
              maxSelect: 1,
              values: [
                'desconto_produto',
                'desconto_pedido',
                'limite_credito',
                'prazo_pagamento',
                'quantidade_minima',
                'outro',
              ],
            },
            { name: 'limit_value', type: 'number' },
            { name: 'limit_unit', type: 'select', maxSelect: 1, values: ['percent', 'real'] },
            { name: 'requested_value', type: 'number' },
            { name: 'requested_unit', type: 'select', maxSelect: 1, values: ['percent', 'real'] },
            { name: 'vendor_name', type: 'text' },
            {
              name: 'status',
              type: 'select',
              maxSelect: 1,
              values: ['pendente', 'aplicada', 'recusada'],
            },
            { name: 'decided_by', type: 'text' },
            { name: 'decided_at', type: 'date' },
            { name: 'decision_note', type: 'text' },
            { name: 'empresa_id', type: 'text' },
            { name: 'filial_id', type: 'text' },
            { name: 'created', type: 'autodate', onCreate: true },
            { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
          ],
          indexes: [
            'CREATE INDEX idx_crd_request ON commercial_release_divergences (request_id)',
            'CREATE INDEX idx_crd_status ON commercial_release_divergences (status)',
          ],
        }),
      )
      console.log('0379 created commercial_release_divergences')
    }

    // ---------- 5. commercial_release_decisions ----------
    try {
      app.findCollectionByNameOrId('commercial_release_decisions')
      console.log('0379 skip commercial_release_decisions (já existe)')
    } catch (err) {
      app.save(
        new Collection({
          name: 'commercial_release_decisions',
          type: 'base',
          listRule: authed,
          viewRule: authed,
          createRule: authed,
          updateRule: null,
          deleteRule: null,
          fields: [
            { name: 'request_id', type: 'text' },
            { name: 'divergence_id', type: 'text' },
            { name: 'order_number', type: 'text' },
            { name: 'client_name', type: 'text' },
            { name: 'rca_name', type: 'text' },
            { name: 'rule_description', type: 'text' },
            { name: 'limit_value', type: 'number' },
            { name: 'requested_value', type: 'number' },
            { name: 'decision', type: 'select', maxSelect: 1, values: ['aplicada', 'recusada'] },
            { name: 'reason', type: 'text' },
            { name: 'decided_by', type: 'text' },
            { name: 'decided_by_id', type: 'text' },
            { name: 'empresa_id', type: 'text' },
            { name: 'filial_id', type: 'text' },
            { name: 'created', type: 'autodate', onCreate: true },
          ],
          indexes: [
            'CREATE INDEX idx_crdc_request ON commercial_release_decisions (request_id)',
            'CREATE INDEX idx_crdc_divergence ON commercial_release_decisions (divergence_id)',
          ],
        }),
      )
      console.log('0379 created commercial_release_decisions')
    }
  },
  (app) => {
    // down: no-op — não destrói dados reais
  },
)
