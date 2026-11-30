// API de integração ERP Huram → AvatarFV: emissor de webhook de status.
//
// Quando um pedido muda de status (faturado/rejeitado/cortado) ou uma
// liberação comercial é decidida (aprovada/recusada), grava um evento em
// webhook_outbox e tenta entregar via POST na URL configurada (secret
// AVATARFV_WEBHOOK_URL) com header X-Webhook-Token (secret
// AVATARFV_WEBHOOK_TOKEN). Sem URL+token configurados: só grava na outbox
// (status 'pendente', nunca enviado) — nada quebra.
//
// Contrato do payload (especificação AvatarFV):
// { evento, numero_pedido, empresa_id, status, motivo, flex_ajustado,
//   liberado_por, decidido_em, id_evento }
//
// Contrato FINAL do AvatarFV: status de pedido "faturado"|"rejeitado"|
// "cortado"; decisão de liberação "aprovado"|"recusado". id_evento é gerado
// em formato UUID ($security.randomString) e é a chave de idempotência dos
// dois lados (índice único da outbox).
//
// Idempotência deles via id_evento; idempotência nossa: um evento por
// (id_evento). Retry via cron: 1min/5min/30min/2h/6h — 5 tentativas.
// Resposta 2xx = entregue; 400/403 (e qualquer 4xx exceto 429) = falha
// permanente (não reenvia, resposta registrada em resposta_http);
// 429/5xx/timeout/erro de rede = reenvia conforme backoff.
//
// AVATARFV_WEBHOOK_TOKEN: o valor é escolhido pelo usuário no painel Skip
// Cloud e comunicado ao AvatarFV fora do sistema. Enquanto o segredo não
// existir, o emissor NÃO envia nada e registra UM aviso nos logs (por rodada
// com eventos pendentes) — nunca o valor do token, e sem quebrar o cron
// nem o boot.
//
// ARQUITETURA DE ENTREGA (defeito comprovado no JSVM desta instância):
// callbacks de cronAdd NÃO têm $app nem `e` ("Cannot read property 'app' of
// undefined") — o cron NÃO consulta nem grava nada direto. Ele apenas faz um
// POST interno na rota /backend/v1/erp/webhook-flush (X-Avatar-Token), onde
// `e.app` funciona, e a rota é quem varre a outbox e entrega os eventos.
// Resposta não-2xx do flush é só log: a rodada do minuto seguinte cobre.
//
// Regras de plataforma: lógica 100% INLINE nos callbacks (Hook scoping error
// do JSVM), onRecordUpdate chama e.next() SEMPRE, cron não usa $app.

// ---------- 1. Pedidos: faturado / rejeitado / cortado ----------
onRecordUpdate((e) => {
  // Campos derivados ANTES de e.next() (depois o record já mudou de coleção
  // interna? não — mas ler antes garante os valores do evento desta rodada).
  const rec = e.record
  const before = e.record.original()
  const wasInvoiced =
    before.getBool('is_invoiced') || (before.getString('faturamento_status') || '') === 'faturado'
  const wasRejected =
    (before.getString('status') || '').toLowerCase() === 'rejeitado' ||
    (before.getString('status') || '').toLowerCase() === 'cancelado'
  const wasBalance = before.getBool('is_balance') || false
  const isInvoiced =
    rec.getBool('is_invoiced') || (rec.getString('faturamento_status') || '') === 'faturado'
  const isRejected =
    (rec.getString('status') || '').toLowerCase() === 'rejeitado' ||
    (rec.getString('status') || '').toLowerCase() === 'cancelado'
  const isBalance = rec.getBool('is_balance') || false

  const mudouParaFaturado = !wasInvoiced && isInvoiced
  const mudouParaRejeitado = !wasRejected && isRejected
  const mudouParaCorte = !wasBalance && isBalance

  if (mudouParaFaturado || mudouParaRejeitado || mudouParaCorte) {
    let evento = 'pedido.status'
    let status = 'faturado'
    if (mudouParaRejeitado) {
      status = 'rejeitado'
    } else if (mudouParaCorte) {
      status = 'cortado'
    }
    const motivoBruto = rec.getString('restricao_motivo') || rec.getString('internal_notes') || ''
    const idEvento =
      $security.randomString(8) +
      '-' +
      $security.randomString(4) +
      '-4' +
      $security.randomString(3) +
      '-' +
      $security.randomString(4) +
      '-' +
      $security.randomString(12)
    try {
      const col = e.app.findCollectionByNameOrId('webhook_outbox')
      const ev = new Record(col)
      ev.set('direcao', 'out')
      ev.set('evento', evento)
      ev.set(
        'numero_pedido',
        rec.getString('order_number') || rec.getString('integration_order_number') || '',
      )
      ev.set('empresa_id', rec.getString('empresa_id') || '')
      ev.set('status', status)
      ev.set('motivo', motivoBruto)
      ev.set('flex_ajustado', rec.getBool('is_balance'))
      ev.set('liberado_por', rec.getString('salesperson_name') || rec.getString('rca_name') || '')
      ev.set('decidido_em', new Date().toISOString())
      ev.set('id_evento', idEvento)
      ev.set('url_destino', $os.getenv('AVATARFV_WEBHOOK_URL') || '')
      ev.set('entrega_status', 'pendente')
      ev.set('tentativas', 0)
      ev.set('ultimo_erro', '')
      e.app.save(ev)
    } catch (errOutbox) {
      // Outbox indisponível não pode derrubar a atualização do pedido.
      console.log('webhook_outbox erro ao enfileirar pedido: ' + (errOutbox.message || errOutbox))
    }
  }
  e.next()
}, 'sales_orders')

// ---------- 2. Liberações comerciais: aprovada / recusada ----------
onRecordUpdate((e) => {
  const rec = e.record
  const before = e.record.original()
  const st = (rec.getString('status') || '').toLowerCase()
  const stBefore = (before.getString('status') || '').toLowerCase()
  if ((st === 'aprovada' || st === 'recusada') && st !== stBefore) {
    try {
      const col = e.app.findCollectionByNameOrId('webhook_outbox')
      const ev = new Record(col)
      ev.set('direcao', 'out')
      ev.set('evento', 'liberacao.comercial')
      ev.set(
        'numero_pedido',
        rec.getString('order_number') || rec.getString('integration_order_number') || '',
      )
      ev.set('empresa_id', rec.getString('empresa_id') || '')
      ev.set('status', st === 'aprovada' ? 'aprovado' : 'recusado')
      ev.set('motivo', rec.getString('notes') || rec.getString('divergences') || '')
      ev.set('flex_ajustado', false)
      ev.set(
        'liberado_por',
        rec.getString('responsavel_name') || rec.getString('requester_name') || '',
      )
      ev.set('decidido_em', new Date().toISOString())
      ev.set(
        'id_evento',
        $security.randomString(8) +
          '-' +
          $security.randomString(4) +
          '-4' +
          $security.randomString(3) +
          '-' +
          $security.randomString(4) +
          '-' +
          $security.randomString(12),
      )
      ev.set('url_destino', $os.getenv('AVATARFV_WEBHOOK_URL') || '')
      ev.set('entrega_status', 'pendente')
      ev.set('tentativas', 0)
      ev.set('ultimo_erro', '')
      e.app.save(ev)
    } catch (errOutbox) {
      console.log(
        'webhook_outbox erro ao enfileirar liberação: ' + (errOutbox.message || errOutbox),
      )
    }
  }
  e.next()
}, 'commercial_release_requests')

// ---------- 3. Cron de retry: apenas dispara o flush interno ----------
// ATENÇÃO JSVM: callback de cronAdd NÃO tem $app nem `e` — não consulta nem
// grava nada. POST na rota interna webhook-flush (X-Avatar-Token) e a rota
// entrega. Resposta não-2xx é só log (próximo minuto cobre).
cronAdd('avatarfv_webhook_retry', '* * * * *', () => {
  const urlCfg = $os.getenv('AVATARFV_WEBHOOK_URL') || ''
  if (urlCfg === '') {
    // Sem URL de destino configurada: nada a fazer; eventos aguardam na outbox.
    return
  }
  const base = $os.getenv('PB_INSTANCE_URL') || ''
  if (base === '') {
    console.log(
      'AVISO avatarfv_webhook_retry: PB_INSTANCE_URL ausente — flush interno não disparado.',
    )
    return
  }
  const apiToken = $os.getenv('AVATARFV_API_TOKEN') || ''
  if (apiToken === '') {
    console.log(
      'AVISO avatarfv_webhook_retry: AVATARFV_API_TOKEN ausente — flush interno não disparado.',
    )
    return
  }
  try {
    const resp = $http.send({
      url: base + '/backend/v1/erp/webhook-flush',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Avatar-Token': apiToken,
      },
      body: JSON.stringify({ origem: 'cron' }),
      timeout: 30,
    })
    const st = resp.statusCode || 0
    if (st < 200 || st >= 300) {
      console.log(
        'avatarfv_webhook_retry: flush interno retornou HTTP ' + st + ' — próxima rodada cobre.',
      )
    } else {
      console.log('avatarfv_webhook_retry: flush interno HTTP ' + st)
    }
  } catch (errFlush) {
    console.log('avatarfv_webhook_retry: erro no flush interno: ' + (errFlush.message || errFlush))
  }
})

// ---------- 4. Rota de teste (autenticada pelo mesmo token) ----------
// GET /backend/v1/erp/webhook-test?empresa_id=X — cria UM evento de teste na
// outbox (entrega_status 'pendente'); o flush do cron entrega no destino.
// Ferramenta operacional: não roda sozinha, só quando chamada explicitamente
// (via curl/Painel Skip Cloud com o header X-Avatar-Token).
routerAdd('GET', '/backend/v1/erp/webhook-test', (e) => {
  const token = $os.getenv('AVATARFV_API_TOKEN')
  const got = String(e.requestInfo().headers['x_avatar_token'] || '')
  if (token === '' || got !== token) {
    return e.json(401, { error: 'Token inválido ou ausente (header X-Avatar-Token)' })
  }
  const q = e.requestInfo().query || {}
  const empresa = String(q.empresa_id || 'TESTE-SANDBOX')
  const idEvento = 'test-' + Date.now() + '-' + $security.randomString(5)
  try {
    const col = e.app.findCollectionByNameOrId('webhook_outbox')
    const ev = new Record(col)
    ev.set('direcao', 'outbound')
    ev.set('evento', 'pedido.status')
    ev.set('numero_pedido', 'TESTE-WEBHOOK')
    ev.set('empresa_id', empresa)
    ev.set('status', 'faturado')
    ev.set('motivo', 'Evento de teste do emissor de webhook (rota webhook-test)')
    ev.set('flex_ajustado', false)
    ev.set('liberado_por', 'webhook-test')
    ev.set('decidido_em', new Date().toISOString())
    ev.set('id_evento', idEvento)
    ev.set('url_destino', $os.getenv('AVATARFV_WEBHOOK_URL') || '')
    ev.set('entrega_status', 'pendente')
    ev.set('tentativas', 0)
    ev.set('ultimo_erro', '')
    e.app.save(ev)
    return e.json(200, { ok: true, id_evento: idEvento, empresa_id: empresa })
  } catch (errEv) {
    return e.json(500, { error: 'erro ao enfileirar evento de teste: ' + (errEv.message || errEv) })
  }
})
routerAdd('GET', '/backend/v1/erp/webhook-config', (e) => {
  const token = $os.getenv('AVATARFV_API_TOKEN')
  const got = String(e.requestInfo().headers['x_avatar_token'] || '')
  if (token === '' || got !== token) {
    return e.json(401, { error: 'Token inválido ou ausente (header X-Avatar-Token)' })
  }
  let pend = 0
  let entregues = 0
  let falhas = 0
  try {
    const all = e.app.findRecordsByFilter('webhook_outbox', '', '-created', 500, 0)
    for (const r of all) {
      const s = r.getString('entrega_status') || ''
      if (s === 'entregue') entregues++
      else if (s === 'falhou') falhas++
      else pend++
    }
  } catch (err) {
    /* coleção ainda não migrada: zeros */
  }
  return e.json(200, {
    ok: true,
    webhook_url_configurada: ($os.getenv('AVATARFV_WEBHOOK_URL') || '') !== '',
    webhook_token_configurado: ($os.getenv('AVATARFV_WEBHOOK_TOKEN') || '') !== '',
    fila: { pendente: pend, entregue: entregues, falhou: falhas },
  })
})

// ---------- 5. Rota interna de flush da fila (chamada pelo cron) ----------
// POST /backend/v1/erp/webhook-flush — varre webhook_outbox e entrega os
// eventos pendentes/tentando respeitando backoff e política 400/403
// definitivo. Aqui `e.app` FUNCIONA (diferença-chave vs cronAdd callback).
// Lógica inline (scoping do JSVM).
routerAdd('POST', '/backend/v1/erp/webhook-flush', (e) => {
  const token = $os.getenv('AVATARFV_API_TOKEN')
  const got = String(e.requestInfo().headers['x_avatar_token'] || '')
  if (token === '' || got !== token) {
    return e.json(401, { error: 'Token inválido ou ausente (header X-Avatar-Token)' })
  }
  const urlCfg = $os.getenv('AVATARFV_WEBHOOK_URL') || ''
  if (urlCfg === '') {
    return e.json(200, { ok: true, processados: 0, motivo: 'AVATARFV_WEBHOOK_URL ausente' })
  }
  const tokenCfg = $os.getenv('AVATARFV_WEBHOOK_TOKEN') || ''
  if (tokenCfg === '') {
    return e.json(200, { ok: true, processados: 0, motivo: 'AVATARFV_WEBHOOK_TOKEN ausente' })
  }
  const BACKOFFS = [60, 300, 1800, 7200, 21600] // segundos: 1min 5min 30min 2h 6h
  let pendentes = []
  try {
    pendentes = e.app.findRecordsByFilter(
      'webhook_outbox',
      "entrega_status = 'pendente' || entrega_status = 'tentando'",
      '-created',
      100,
      0,
    )
  } catch (errQ) {
    return e.json(500, { error: 'erro na consulta da outbox: ' + (errQ.message || errQ) })
  }
  if (pendentes.length === 0) {
    return e.json(200, { ok: true, processados: 0, motivo: 'fila vazia' })
  }
  const agoraUnix = Math.floor(Date.now() / 1000)
  let processados = 0
  for (const ev of pendentes) {
    const tentativas = ev.getInt('tentativas') || 0
    if (tentativas >= 5) {
      ev.set('entrega_status', 'falhou')
      ev.set('ultimo_erro', 'Excedidas 5 tentativas de entrega')
      e.app.save(ev)
      continue
    }
    // Backoff: tentativa N só depois de BACKOFFS[N-1] segundos da anterior
    const lastTry = ev.getString('ultima_tentativa_em') || ''
    if (lastTry !== '') {
      const lastUnix = Math.floor(new Date(lastTry).getTime() / 1000)
      const espera = BACKOFFS[Math.min(Math.max(tentativas - 1, 0), BACKOFFS.length - 1)]
      if (!isNaN(lastUnix) && agoraUnix - lastUnix < espera) continue
    }
    ev.set('ultima_tentativa_em', new Date().toISOString())
    ev.set('tentativas', tentativas + 1)
    let statusHttp = 0
    let corpoResp = ''
    try {
      const resp = $http.send({
        url: urlCfg,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Token': tokenCfg,
        },
        body: JSON.stringify({
          evento: ev.getString('evento') || '',
          numero_pedido: ev.getString('numero_pedido') || '',
          empresa_id: ev.getString('empresa_id') || '',
          status: ev.getString('status') || '',
          motivo: ev.getString('motivo') || '',
          flex_ajustado: ev.getBool('flex_ajustado'),
          liberado_por: ev.getString('liberado_por') || '',
          decidido_em: ev.getString('decidido_em') || '',
          id_evento: ev.getString('id_evento') || '',
        }),
        timeout: 15,
      })
      statusHttp = resp.statusCode || 0
      corpoResp = String(resp.body || '')
    } catch (errHttp) {
      statusHttp = 0
      corpoResp = String(errHttp.message || errHttp)
    }
    processados++
    console.log(
      'avatarfv_webhook_flush: id_evento=' +
        (ev.getString('id_evento') || '') +
        ' HTTP=' +
        statusHttp +
        ' corpo=' +
        corpoResp.slice(0, 300),
    )
    if (statusHttp >= 200 && statusHttp < 300) {
      ev.set('entrega_status', 'entregue')
      ev.set('ultimo_erro', '')
      ev.set('resposta_http', statusHttp)
      e.app.save(ev)
    } else if (statusHttp >= 400 && statusHttp < 500 && statusHttp !== 429) {
      // 4xx (exceto 429): falha permanente, não reenvia.
      ev.set('entrega_status', 'falhou')
      ev.set(
        'ultimo_erro',
        'HTTP ' + statusHttp + ' — falha permanente: ' + corpoResp.slice(0, 300),
      )
      ev.set('resposta_http', statusHttp)
      e.app.save(ev)
    } else {
      // 429, 5xx, timeout/erro de rede: reenvia conforme backoff.
      ev.set('entrega_status', 'tentando')
      ev.set(
        'ultimo_erro',
        'HTTP ' + (statusHttp || 'timeout/erro') + ': ' + corpoResp.slice(0, 300),
      )
      ev.set('resposta_http', statusHttp)
      e.app.save(ev)
    }
  }
  return e.json(200, { ok: true, processados: processados, total_fila: pendentes.length })
})
