// Guard backend: flag "Autorizado a digitar pedidos" + naturezas_autorizadas
// são exclusivas do usuário SUP (mesmo padrão de users_discount_flag_guard.js /
// users_liberador_guard.js — flag pode_desconto_acima).
//
// Padrão do projeto: lógica inline dentro dos callbacks (o JSVM não resolve
// funções de topo dentro de routerAdd/onRecordCreate) e e.next() sempre
// chamado; resposta 403 sem alterar o registro.

onRecordUpdate((e) => {
  const auth = e.requestInfo().auth
  const isSup = auth && String(auth.getString('role') || '').toUpperCase() === 'SUP'

  if (!isSup) {
    const nextAuthFlag = e.record.getBool('autorizado_digitar_pedidos')
    const origAuthFlag = e.record.original().getBool('autorizado_digitar_pedidos')
    const nextNats = String(JSON.stringify(e.record.get('naturezas_autorizadas') || []))
    const origNats = String(JSON.stringify(e.record.original().get('naturezas_autorizadas') || []))

    if (nextAuthFlag !== origAuthFlag || nextNats !== origNats) {
      return e.json(403, {
        error: 'Somente usuário SUP pode autorizar naturezas de pedido',
      })
    }
  }

  e.next()
}, 'users')

onRecordCreate((e) => {
  const auth = e.requestInfo().auth
  const isSup = auth && String(auth.getString('role') || '').toUpperCase() === 'SUP'

  if (!isSup) {
    const authFlag = e.record.getBool('autorizado_digitar_pedidos')
    const nats = e.record.get('naturezas_autorizadas')
    const hasNats = nats && nats.length > 0
    if (authFlag || hasNats) {
      return e.json(403, {
        error: 'Somente usuário SUP pode autorizar naturezas de pedido',
      })
    }
  }

  e.next()
}, 'users')
