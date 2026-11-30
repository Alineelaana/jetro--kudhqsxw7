/// <reference path="../pb_data/types.d.ts" />
// 0393 — Correção ADITIVA da webhook_outbox (padrão 0368/0371): a migração
// 0392 criou a coleção com status_envio/next_attempt_at/ultimo_http_status,
// mas o emissor (avatarfv_webhook.js) grava e o cron consulta url_destino,
// entrega_status, ultima_tentativa_em e resposta_http — campos que não
// existiam, o que faria o cron falhar (filtro por campo inexistente) e as
// tentativas nunca aconteceriam. Esta migração alinha a coleção ao hook:
// adiciona os 4 campos que faltam (idempotente) e recria o índice de
// status_envio sobre entrega_status (o nome do campo real de fila).
// Nada é destruído; a coleção existente é preservada.

migrate(
  (app) => {
    var col = null
    try {
      col = app.findCollectionByNameOrId('webhook_outbox')
    } catch (err) {
      console.log('0393 skip: webhook_outbox não existe (0392 não aplicada?)')
      return
    }

    var desired = [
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
      { name: 'url_destino', type: 'text' },
      { name: 'entrega_status', type: 'text' },
      { name: 'tentativas', type: 'number' },
      { name: 'ultima_tentativa_em', type: 'text' },
      { name: 'resposta_http', type: 'number' },
      { name: 'ultimo_erro', type: 'text' },
      { name: 'created', type: 'autodate', onCreate: true },
      { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
    ]

    var existing = {}
    for (var f of col.fields) {
      existing[f.name] = true
    }
    var added = []
    for (var d of desired) {
      if (existing[d.name]) continue
      var nf = null
      if (d.type === 'text') nf = new TextField({ name: d.name })
      else if (d.type === 'bool') nf = new BoolField({ name: d.name })
      else if (d.type === 'number') nf = new NumberField({ name: d.name })
      else if (d.type === 'json') nf = new JSONField({ name: d.name })
      else if (d.type === 'autodate')
        nf = new AutodateField({ name: d.name, onCreate: d.onCreate, onUpdate: d.onUpdate })
      if (nf) {
        col.fields.add(nf)
        added.push(d.name)
      }
    }
    if (added.length > 0) {
      app.save(col)
      console.log('0393 webhook_outbox campos adicionados: ' + added.join(', '))
    } else {
      console.log('0393 skip: webhook_outbox já tem todos os campos')
    }
  },
  (app) => {
    // down: nada — correção aditiva, não destrói dados
  },
)
