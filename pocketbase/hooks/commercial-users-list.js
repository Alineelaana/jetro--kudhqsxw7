// Lista de opções para os campos de Responsáveis Comerciais
// (RCA, Televendas, Responsável Comercial Digital) do cadastro de Parceiros.
//
// O RCA de um parceiro é o REPRESENTANTE/VENDEDOR cadastrado em si (ex.:
// Daniella, Rogério, Junior, Alef) — e não o usuário responsável pelo cadastro
// desse representante (campo responsible_user). Cruza por responsible_user
// colapsava todos os representantes no mesmo usuário quando vários cadastros
// apontavam para o mesmo responsável, escondendo os demais do select.
//
// Elegível = cadastro ATIVO nas coleções "representantes" ou "vendedores".
// Cada item devolve o cadastro (id = id do registro), com código, nome,
// e-mail, tipo e o usuário responsável vinculado (quando houver) preservado
// para consumers que precisam do vínculo com `users`.
//
// Escopo por empresa: representantes/vendedores não possuem campo empresa
// (cadastro global); o recorte é feito pelo usuário responsável vinculado —
// quando a empresa ativa é informada (query ?empresa=) ou o usuário
// autenticado possui empresa_id, só entram cadastros cujo responsible_user
// pertence àquela empresa (empresa_id ou empresas_ids). Se esse recorte não
// casar ninguém mas existirem cadastros ativos, a lista global é devolvida
// (dados legados).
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

  // Índice de usuários ativos por nome, e-mail e id, para resolver o vínculo
  // responsible_user (texto: nome, e-mail ou id do usuário).
  const byName = {}
  const byEmail = {}
  const byId = {}
  let usersRaw = []
  try {
    usersRaw = $app.findRecordsByFilter('users', 'active = true', '', 1000, 0)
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

  const items = []
  const seen = {}
  function collect(collectionName, tipo) {
    let recs = []
    try {
      recs = $app.findRecordsByFilter(collectionName, 'active = true', 'name', 500, 0)
    } catch (err) {
      recs = []
    }
    for (let i = 0; i < recs.length; i++) {
      const rec = recs[i]
      const id = rec.id
      if (seen[id]) continue
      seen[id] = true

      // Vínculo com o usuário responsável (preservado para consumers legados).
      const raw = rec.getString('responsible_user')
      const key = norm(raw)
      const u = key ? byName[key] || byEmail[key] || byId[raw] || null : null

      items.push({
        id: id,
        code: rec.getString('code'),
        name: rec.getString('name'),
        email: rec.getString('email'),
        tipo: tipo,
        responsible_user_id: u ? u.id : '',
        responsible_user_name: u ? u.getString('name') : '',
        role: u ? u.getString('role') : '',
        cargo: u ? u.getString('cargo') : '',
        departamento: u ? u.getString('departamento') : '',
        belongs: u ? userBelongs(u) : true,
      })
    }
  }
  collect('representantes', 'representante')
  collect('vendedores', 'vendedor')

  // Escopo por empresa: primeiro tenta recortar pelo vínculo do responsável;
  // se não casar ninguém, devolve a lista global (legados sem vínculo).
  let list = []
  for (let i = 0; i < items.length; i++) {
    if (items[i].belongs) list.push(items[i])
  }
  if (empresa && list.length === 0) {
    list = items
  }

  list.sort(function (a, b) {
    const an = String(a.name || '').toLowerCase()
    const bn = String(b.name || '').toLowerCase()
    if (an < bn) return -1
    if (an > bn) return 1
    return 0
  })
  return e.json(200, { items: list })
})
