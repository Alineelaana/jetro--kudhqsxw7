/// <reference path="../pb_data/types.d.ts" />
// 0392 — Webhook emitter Huram → AvatarFV: fila de saída (outbox) para os
// eventos "pedido.status" e "liberacao.comercial", com retry/backoff.
// Migração ADITIVA e idempotente: cria a coleção apenas se ela não existir.
// A coleção serve TAMBÉM como registro de recebimento (direcao='in') dos
// testes do AvatarFV em POST /backend/v1/huram/webhook — o índice único de
// id_evento garante a idempotência nos dois sentidos.

migrate(
  (app) => {
    var authed = "@request.auth.id != ''"

    try {
      app.findCollectionByNameOrId('webhook_outbox')
      console.log('0392 skip webhook_outbox (já existe)')
    } catch (err) {
      app.save(
        new Collection({
          name: 'webhook_outbox',
          type: 'base',
          listRule: authed,
          viewRule: authed,
          createRule: authed,
          updateRule: authed,
          deleteRule: null,
          fields: [
            // 'out' = evento emitido pelo Huram; 'in' = evento recebido no
            // endpoint de teste /backend/v1/huram/webhook
            { name: 'direcao', type: 'text' },
            { name: 'evento', type: 'text' },
            { name: 'numero_pedido', type: 'text' },
            { name: 'empresa_id', type: 'text' },
            { name: 'status', type: 'text' },
            { name: 'motivo', type: 'text' },
            { name: 'flex_ajustado', type: 'bool' },
            { name: 'liberado_por', type: 'text' },
            { name: 'decidido_em', type: 'text' },
            { name: 'id_evento', type: 'text' },
            { name: 'payload', type: 'json' },
            {
              // tentativa = na fila para envio/reenvio; entregue = 2xx;
              // falhou = 4xx (exceto 429) ou 5 tentativas esgotadas
              name: 'status_envio',
              type: 'select',
              maxSelect: 1,
              values: ['tentativa', 'entregue', 'falhou'],
            },
            { name: 'tentativas', type: 'number' },
            { name: 'next_attempt_at', type: 'date' },
            { name: 'ultimo_http_status', type: 'number' },
            { name: 'ultimo_erro', type: 'text' },
            { name: 'created', type: 'autodate', onCreate: true },
            { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
          ],
          indexes: [
            'CREATE UNIQUE INDEX idx_wo_id_evento ON webhook_outbox (id_evento)',
            'CREATE INDEX idx_wo_envio ON webhook_outbox (status_envio)',
            'CREATE INDEX idx_wo_pedido ON webhook_outbox (numero_pedido)',
          ],
        }),
      )
      console.log('0392 created webhook_outbox')
    }
  },
  (app) => {
    // down: nada — correção aditiva, não destrói dados
  },
)
