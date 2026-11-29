/// <reference path="../pb_data/types.d.ts" />
// 0380 — Garantia ID aditiva e idempotente do controle de desconto comercial
// por vendedor (regra Gran Romano). Repete o conteúdo da 0379 (corretiva) e da
// 0378 porque ambas constam como aplicadas mas os objetos NÃO existem no
// backend desta cópia: users.pode_desconto_acima, sales_orders.restricao_* e as
// 3 coleções commercial_release_*. Cria cada item se ainda não existir.
// Padrão dos campos: classes tipadas (TextField/BoolField) — o `new Field({
// name, type })` genérico não persiste neste backend. Sem seed de dados.

migrate(
  (app) => {
    var authed = "@request.auth.id != ''"

    // ---------- 1. users.pode_desconto_acima ----------
    try {
      var usersCol = app.findCollectionByNameOrId('users')
      if (!usersCol.fields.getByName('pode_desconto_acima')) {
        usersCol.fields.add(new BoolField({ name: 'pode_desconto_acima' }))
        app.save(usersCol)
        console.log('0380 created users.pode_desconto_acima')
      } else {
        console.log('0380 skip users.pode_desconto_acima (já existe)')
      }
    } catch (err) {
      console.log('0380 aviso: users — ' + err)
    }

    // ---------- 2. sales_orders.restricao_* ----------
    try {
      var soCol = app.findCollectionByNameOrId('sales_orders')
      var restricoes = [
        'restricao_comercial',
        'restricao_motivo',
        'restricao_liberado_por',
        'restricao_liberado_at',
      ]
      var faltam = []
      for (var i = 0; i < restricoes.length; i++) {
        if (!soCol.fields.getByName(restricoes[i])) faltam.push(restricoes[i])
      }
      if (faltam.length > 0) {
        for (var j = 0; j < faltam.length; j++) {
          soCol.fields.add(new TextField({ name: faltam[j] }))
        }
        app.save(soCol)
        console.log('0380 created sales_orders.restricao_* (' + faltam.length + ' campos)')
      } else {
        console.log('0380 skip sales_orders.restricao_* (já existem)')
      }
    } catch (err) {
      console.log('0380 aviso: sales_orders — ' + err)
    }

    // ---------- 3. commercial_release_requests ----------
    try {
      app.findCollectionByNameOrId('commercial_release_requests')
      console.log('0380 skip commercial_release_requests (já existe)')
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
            new TextField({ name: 'empresa_id' }),
            new TextField({ name: 'filial_id' }),
            new TextField({ name: 'order_id' }),
            new TextField({ name: 'order_number' }),
            new TextField({ name: 'client_id' }),
            new TextField({ name: 'client_name' }),
            new TextField({ name: 'rca_id' }),
            new TextField({ name: 'rca_name' }),
            new TextField({ name: 'requester_id' }),
            new TextField({ name: 'requester_name' }),
            new TextField({ name: 'responsavel_id' }),
            new TextField({ name: 'responsavel_name' }),
            new SelectField({
              name: 'status',
              maxSelect: 1,
              values: ['pendente', 'aprovada', 'recusada', 'cancelada'],
            }),
            new TextField({ name: 'negotiation_type' }),
            new TextField({ name: 'operation' }),
            new TextField({ name: 'freight_type' }),
            new NumberField({ name: 'order_value' }),
            new DateField({ name: 'order_date' }),
            new NumberField({ name: 'divergences_count' }),
            new NumberField({ name: 'resolved_count' }),
            new TextField({ name: 'source' }),
            new TextField({ name: 'notes' }),
            new AutodateField({ name: 'created', onCreate: true }),
            new AutodateField({ name: 'updated', onCreate: true, onUpdate: true }),
          ],
          indexes: [
            'CREATE INDEX idx_crr_order ON commercial_release_requests (order_id)',
            'CREATE INDEX idx_crr_status ON commercial_release_requests (status)',
            'CREATE INDEX idx_crr_empresa ON commercial_release_requests (empresa_id)',
          ],
        }),
      )
      console.log('0380 created commercial_release_requests')
    }

    // ---------- 4. commercial_release_divergences ----------
    try {
      app.findCollectionByNameOrId('commercial_release_divergences')
      console.log('0380 skip commercial_release_divergences (já existe)')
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
            new TextField({ name: 'request_id' }),
            new TextField({ name: 'order_id' }),
            new TextField({ name: 'order_item_id' }),
            new TextField({ name: 'product_code' }),
            new TextField({ name: 'product_description' }),
            new NumberField({ name: 'quantity' }),
            new NumberField({ name: 'table_price' }),
            new NumberField({ name: 'requested_discount' }),
            new NumberField({ name: 'discount_value' }),
            new NumberField({ name: 'ipi_value' }),
            new NumberField({ name: 'st_value' }),
            new NumberField({ name: 'unit_with_taxes' }),
            new TextField({ name: 'rule_description' }),
            new SelectField({
              name: 'rule_type',
              maxSelect: 1,
              values: [
                'desconto_produto',
                'desconto_pedido',
                'limite_credito',
                'prazo_pagamento',
                'quantidade_minima',
                'outro',
              ],
            }),
            new NumberField({ name: 'limit_value' }),
            new SelectField({ name: 'limit_unit', maxSelect: 1, values: ['percent', 'real'] }),
            new NumberField({ name: 'requested_value' }),
            new SelectField({ name: 'requested_unit', maxSelect: 1, values: ['percent', 'real'] }),
            new TextField({ name: 'vendor_name' }),
            new SelectField({
              name: 'status',
              maxSelect: 1,
              values: ['pendente', 'aplicada', 'recusada'],
            }),
            new TextField({ name: 'decided_by' }),
            new DateField({ name: 'decided_at' }),
            new TextField({ name: 'decision_note' }),
            new TextField({ name: 'empresa_id' }),
            new TextField({ name: 'filial_id' }),
            new AutodateField({ name: 'created', onCreate: true }),
            new AutodateField({ name: 'updated', onCreate: true, onUpdate: true }),
          ],
          indexes: [
            'CREATE INDEX idx_crd_request ON commercial_release_divergences (request_id)',
            'CREATE INDEX idx_crd_status ON commercial_release_divergences (status)',
          ],
        }),
      )
      console.log('0380 created commercial_release_divergences')
    }

    // ---------- 5. commercial_release_decisions ----------
    try {
      app.findCollectionByNameOrId('commercial_release_decisions')
      console.log('0380 skip commercial_release_decisions (já existe)')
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
            new TextField({ name: 'request_id' }),
            new TextField({ name: 'divergence_id' }),
            new TextField({ name: 'order_number' }),
            new TextField({ name: 'client_name' }),
            new TextField({ name: 'rca_name' }),
            new TextField({ name: 'rule_description' }),
            new NumberField({ name: 'limit_value' }),
            new NumberField({ name: 'requested_value' }),
            new SelectField({
              name: 'decision',
              maxSelect: 1,
              values: ['aplicada', 'recusada'],
            }),
            new TextField({ name: 'reason' }),
            new TextField({ name: 'decided_by' }),
            new TextField({ name: 'decided_by_id' }),
            new TextField({ name: 'empresa_id' }),
            new TextField({ name: 'filial_id' }),
            new AutodateField({ name: 'created', onCreate: true }),
          ],
          indexes: [
            'CREATE INDEX idx_crdc_request ON commercial_release_decisions (request_id)',
            'CREATE INDEX idx_crdc_divergence ON commercial_release_decisions (divergence_id)',
          ],
        }),
      )
      console.log('0380 created commercial_release_decisions')
    }
  },
  (app) => {
    // down: no-op — não destrói dados reais
  },
)
