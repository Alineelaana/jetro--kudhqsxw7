// Lista de usuários elegíveis para os campos de Responsáveis Comerciais
// (RCA, Televendas, Responsável Comercial Digital) do cadastro de Parceiros.
//
// Elegível = usuário ATIVO vinculado (campo responsible_user, por nome, e-mail
// ou id) a pelo menos um registro ATIVO nas coleções "representantes" ou
// "vendedores". Usuários comuns (PADRAO, FINANCEIRO etc.) sem esse vínculo
// NÃO aparecem. Representantes/vendedores não são escopados por empresa
// (não possuem campo empresa), então o escopo por empresa é aplicado sobre
// os usuários vinculados: quando a empresa ativa é informada (query ?empresa=)
// ou o usuário autenticado possui empresa_id, apenas usuários daquela empresa
// são retornados; se o vínculo empresa não casar ninguém mas existirem
// elegíveis globais, a lista global é devolvida (dados legados).
routerAdd('GET', '/backend/v1/commercial-users', (e) => {
  const info = e.requestInfo()
  const auth = e.auth
  if (!auth) {
    return e.json(401, { error: 'Não autenticado' })
  }

  let empresa = ''
  if (info && info.query && info.query.empresa) empresa = String(info.query.empresa)
  if (!empresa) empresa = auth.getString('empresa_id')

  function norm(s) {
    return String(s || '')
      .trim()
      .toLowerCase()
  }

  const byName = {}
  const byEmail = {}
  const byId = {}
  let usersRaw = []
  try {
    usersRaw = $app.findRecordsByFilter('users', 'active = true', 'name', 1000, 0)
  } catch (err) {
    usersRaw = []
  }
  for (let i = 0; i < usersRaw.length; i++) {
    const u = usersRaw[i]
    byId[u.id] = u
    byName[norm(u.getString('name'))] = u
    byEmail[norm(u.getString('email'))] = u
  }

  function userBelongs(u) {
    if (!empresa) return true
    if (u.getString('empresa_id') === empresa) return true
    const list = u.getString('empresas_ids')
    if (list && list.indexOf(empresa) !== -1) return true
    return false
  }

  const matched = []
  const seen = {}
  function collect(collectionName) {
    let recs = []
    try {
      recs = $app.findRecordsByFilter(collectionName, 'active = true', '', 500, 0)
    } catch (err) {
      recs = []
    }
    for (let i = 0; i < recs.length; i++) {
      const raw = recs[i].getString('responsible_user')
      const key = norm(raw)
      if (!key) continue
      const u = byName[key] || byEmail[key] || byId[raw] || null
      if (!u) continue
      const id = u.id
      if (seen[id]) continue
      seen[id] = true
      matched.push({ user: u, belongs: userBelongs(u) })
    }
  }
  collect('representantes')
  collect('vendedores')

  let list = []
  for (let i = 0; i < matched.length; i++) {
    if (matched[i].belongs) list.push(matched[i].user)
  }
  if (list.length === 0) {
    for (let i = 0; i < matched.length; i++) list.push(matched[i].user)
  }

  const items = []
  for (let i = 0; i < list.length; i++) {
    const u = list[i]
    items.push({
      id: u.id,
      name: u.getString('name') || u.getString('email'),
      email: u.getString('email'),
      role: u.getString('role'),
      cargo: u.getString('cargo'),
      departamento: u.getString('departamento'),
    })
  }
  items.sort(function (a, b) {
    const an = String(a.name || '').toLowerCase()
    const bn = String(b.name || '').toLowerCase()
    if (an < bn) return -1
    if (an > bn) return 1
    return 0
  })
  return e.json(200, { items: items })
})
