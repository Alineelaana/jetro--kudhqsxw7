// TEMPORÁRIO (E2E): driver da porta de teste do emissor de webhook.
// NÃO é ferramenta operacional — existe só para esta rodada de teste
// ponta a ponta e será REMOVIDA antes do commit.
//
// GET /backend/v1/erp/webhook-e2e — sem segredo no caminho, só ID do evento:
// enfileira o evento de teste (mesmo formato da rota webhook-test, token lido
// dentro do runtime) e dispara o flush interno exatamente como o cron faria.
// O resultado da entrega fica no registro da outbox (resposta_http).
routerAdd('GET', '/backend/v1/erp/webhook-e2e', (e) => {
  const urlCfg = $os.getenv('AVATARFV_WEBHOOK_URL') || ''
  const tokenCfg = $os.getenv('AVATARFV_WEBHOOK_TOKEN') || ''
  const apiToken = $os.getenv('AVATARFV_API_TOKEN') || ''
  if (urlCfg === '' || tokenCfg === '' || apiToken === '') {
    return e.json(500, {
      error: 'segredo ausente no runtime',
      AVATARFV_WEBHOOK_URL: urlCfg !== '',
      AVATARFV_WEBHOOK_TOKEN: tokenCfg !== '',
      AVATARFV_API_TOKEN: apiToken !== '',
    })
  }
  const q = e.requestInfo().query || {}
  const noFlush = String(q.noflush || '') === '1'
  const idEvento = 'test-' + Date.now() + '-' + $security.randomString(5)
  try {
    const col = e.app.findCollectionByNameOrId('webhook_outbox')
    const ev = new Record(col)
    ev.set('direcao', 'outbound')
    ev.set('evento', 'pedido.status')
    ev.set('numero_pedido', 'TESTE-WEBHOOK')
    ev.set('empresa_id', 'TESTE-SANDBOX')
    ev.set('status', 'faturado')
    ev.set('motivo', 'Evento de teste do emissor de webhook (rota webhook-test)')
    ev.set('flex_ajustado', false)
    ev.set('liberado_por', 'webhook-test')
    ev.set('decidido_em', new Date().toISOString())
    ev.set('id_evento', idEvento)
    ev.set('url_destino', urlCfg)
    ev.set('entrega_status', 'pendente')
    ev.set('tentativas', 0)
    ev.set('ultimo_erro', '')
    e.app.save(ev)
    if (noFlush) {
      // Deixa o cron avatarfv_webhook_retry (roda a cada minuto) entregar.
      return e.json(200, { ok: true, id_evento: idEvento, modo: 'aguardando cron' })
    }
    // Flush interno, exatamente como o cron faz (POST + X-Avatar-Token).
    const resp = $http.send({
      url: ($os.getenv('PB_INSTANCE_URL') || '') + '/backend/v1/erp/webhook-flush',
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Avatar-Token': apiToken },
      body: JSON.stringify({ origem: 'e2e-driver' }),
      timeout: 30,
    })
    return e.json(200, {
      ok: true,
      id_evento: idEvento,
      flush_status: resp.statusCode || 0,
      flush_body: String(resp.body || '').slice(0, 500),
    })
  } catch (err) {
    return e.json(500, { error: 'erro no driver E2E: ' + (err.message || err) })
  }
})
