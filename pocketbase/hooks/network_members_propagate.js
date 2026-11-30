// network_members_propagate.js — Direção client_networks → partners.
// Ao salvar (criar/editar) ou excluir uma rede, grava o network_id da rede
// no cadastro (partners) de cada cliente membro e LIMPA o network_id dos
// clientes que saíram da rede. Idempotente: só escreve no parceiro quando
// o network_id dele difere do alvo (quebra ciclos com o hook inverso
// network_member_sync.js, que escuta partners). Usa saveNoValidate para
// não esbarrar no network_link_guard no caminho partners.
//
// Limitação do JSVM: callbacks NÃO referenciam funções de nível superior —
// a lógica de propagação está INLINE nos três callbacks. A coleção é o
// SEGUNDO argumento do registro do hook (padrão do projeto).
//
// Dispara APÓS a gravação bem-sucedida (AfterSuccess), garantindo que o
// registro da rede já está persistido antes de propagar.

onRecordAfterCreateSuccess((e) => {
  const networkId = e.record.id
  if (networkId === '') return e.next()
  var memberIds = e.record.get('member_ids') || []
  if (!Array.isArray(memberIds)) memberIds = []
  var alvo = {}
  for (var i = 0; i < memberIds.length; i++) {
    var pid = String(memberIds[i] || '').trim()
    if (pid !== '') alvo[pid] = true
  }
  // 1) Grava o network_id nos membros atuais (só se difere — idempotente)
  for (var pid2 in alvo) {
    var partner = null
    try {
      partner = $app.findRecordById('partners', pid2)
    } catch (errParceiro) {
      continue
    }
    var atual = String(partner.getString('network_id') || '')
    if (atual === networkId) continue
    partner.set('network_id', networkId)
    $app.saveNoValidate(partner)
  }
  // 2) Limpa o network_id dos parceiros que apontam para esta rede mas
  //    não estão na lista de membros
  var naRede = []
  try {
    naRede = $app.findRecordsByFilter('partners', "network_id = '" + networkId + "'", '', 500, 0)
  } catch (errBusca) {
    naRede = []
  }
  for (var j = 0; j < naRede.length; j++) {
    var p = naRede[j]
    if (alvo[String(p.id || '')]) continue
    p.set('network_id', '')
    $app.saveNoValidate(p)
  }
  return e.next()
}, 'client_networks')

onRecordAfterUpdateSuccess((e) => {
  // Compara contra o valor ANTERIOR de member_ids (original), não o novo:
  // membros adicionais já foram gravados acima; a limpeza abaixo remove
  // network_id apenas dos clientes que deixaram a lista.
  const networkId = e.record.id
  if (networkId === '') return e.next()
  var memberIds = e.record.get('member_ids') || []
  if (!Array.isArray(memberIds)) memberIds = []
  var alvo2 = {}
  for (var k = 0; k < memberIds.length; k++) {
    var pidK = String(memberIds[k] || '').trim()
    if (pidK !== '') alvo2[pidK] = true
  }
  for (var pid3 in alvo2) {
    var partner3 = null
    try {
      partner3 = $app.findRecordById('partners', pid3)
    } catch (errP3) {
      continue
    }
    var atual3 = String(partner3.getString('network_id') || '')
    if (atual3 === networkId) continue
    partner3.set('network_id', networkId)
    $app.saveNoValidate(partner3)
  }
  var naRede2 = []
  try {
    naRede2 = $app.findRecordsByFilter('partners', "network_id = '" + networkId + "'", '', 500, 0)
  } catch (errBusca2) {
    naRede2 = []
  }
  for (var m = 0; m < naRede2.length; m++) {
    var p2 = naRede2[m]
    if (alvo2[String(p2.id || '')]) continue
    p2.set('network_id', '')
    $app.saveNoValidate(p2)
  }
  return e.next()
}, 'client_networks')

onRecordAfterDeleteSuccess((e) => {
  const networkId = e.record.id
  if (networkId === '') return e.next()
  var vinculados = []
  try {
    vinculados = $app.findRecordsByFilter(
      'partners',
      "network_id = '" + networkId + "'",
      '',
      500,
      0,
    )
  } catch (errBusca) {
    vinculados = []
  }
  for (var i = 0; i < vinculados.length; i++) {
    var p = vinculados[i]
    p.set('network_id', '')
    $app.saveNoValidate(p)
  }
  return e.next()
}, 'client_networks')
