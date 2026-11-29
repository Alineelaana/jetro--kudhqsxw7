// Hooks de Controle de Desconto por Vendedor — /backend/v1/commercial-approvals
//
// Regras de plataforma respeitadas:
// - routerAdd no padrão /backend/v1/...
// - NENHUMA referência a funções/constantes de nível superior dentro dos
//   callbacks (Hook scoping error do JSVM): toda a lógica é embutida inline.
// - Secret lido via $os.getenv (AVATARFV_API_TOKEN para a rota serviço-serviço).
//
// Endpoints:
//   GET  /backend/v1/commercial-approvals/config            (sessão SPA)
//        { ok, desconto_maximo_percent, pode_desconto_acima, pode_analisar }
//   POST /backend/v1/commercial-approvals/config            (sessão SPA, SUP)
//        { desconto_maximo_percent } — grava o limite default global
//   GET  /backend/v1/commercial-approvals/vendor-flags      (token AvatarFV v1)
//        { ok, vendedores: [{ id, name, pode_desconto_acima }] }
//
// LIMITE PADRÃO: 5% (percentual máximo de desconto por pedido/item).
// Valor configurável na coleção system_parameters (module='Vendas',
// key='max_discount') e, sem registro, cai no default 5.

routerAdd(
  'GET',
  '/backend/v1/commercial-approvals/config',
  (e) => {
    const auth = e.requestInfo().auth
    if (!auth) {
      return e.json(401, { error: 'Autenticação obrigatória' })
    }

    var limite = 5.0
    try {
      var params = e.app.findRecordsByFilter(
        'system_parameters',
        "module = 'Vendas' && key = 'max_discount'",
        '',
        1,
        0,
      )
      if (params.length > 0) {
        limite = params[0].getFloat('value')
      }
    } catch (err) {
      // sem registro → 5%
    }

    var podeDescontoAcima = false
    try {
      podeDescontoAcima = auth.getBool('pode_desconto_acima')
    } catch (err) {
      podeDescontoAcima = false
    }

    var perfil = String(auth.getString('perfil_acesso') || '')
    var role = String(auth.getString('role') || '')
    var podeAnalisar = role === 'SUP' || perfil === 'SUP' || perfil === 'COMERCIAL'

    return e.json(200, {
      ok: true,
      desconto_maximo_percent: limite,
      pode_desconto_acima: podeDescontoAcima,
      pode_analisar: podeAnalisar,
    })
  },
  (e) => {
    e.next()
  },
)

routerAdd(
  'POST',
  '/backend/v1/commercial-approvals/config',
  (e) => {
    const auth = e.requestInfo().auth
    if (!auth) {
      return e.json(401, { error: 'Autenticação obrigatória' })
    }
    var role = String(auth.getString('role') || '')
    var perfil = String(auth.getString('perfil_acesso') || '')
    if (role !== 'SUP' && perfil !== 'SUP') {
      return e.json(403, { error: 'Somente administrador pode alterar o limite de desconto' })
    }

    const body = e.requestInfo().body || {}
    var novoLimite = 0
    try {
      novoLimite = Number(body.desconto_maximo_percent)
    } catch (err) {
      novoLimite = 0
    }
    if (isNaN(novoLimite) || novoLimite < 0 || novoLimite > 100) {
      return e.json(400, { error: 'desconto_maximo_percent deve estar entre 0 e 100' })
    }

    var registro = null
    try {
      registro = e.app.findFirstRecordByFilter(
        'system_parameters',
        "module = 'Vendas' && key = 'max_discount'",
      )
    } catch (err) {
      registro = null
    }
    if (registro) {
      registro.set('value', String(novoLimite))
      e.app.save(registro)
    } else {
      var col = e.app.findCollectionByNameOrId('system_parameters')
      var novo = new Record(col)
      novo.set('module', 'Vendas')
      novo.set('key', 'max_discount')
      novo.set('label', 'Desconto máximo permitido (%)')
      novo.set('value', String(novoLimite))
      novo.set('value_type', 'number')
      e.app.save(novo)
    }

    return e.json(200, { ok: true, desconto_maximo_percent: novoLimite })
  },
  (e) => {
    e.next()
  },
)

routerAdd(
  'GET',
  '/backend/v1/commercial-approvals/vendor-flags',
  (e) => {
    // Serviço-para-serviço (AvatarFV): token no header X-Avatar-Token
    const got = String(e.requestInfo().headers['x_avatar_token'] || '')
    const secret = $os.getenv('AVATARFV_API_TOKEN')
    if (secret === '') {
      return e.json(500, { error: 'AVATARFV_API_TOKEN não configurado no backend' })
    }
    if (got !== secret) {
      return e.json(401, { error: 'Token inválido ou ausente (header X-Avatar-Token)' })
    }

    const records = e.app.findRecordsByFilter(
      'users',
      'pode_desconto_acima = true',
      '-created',
      500,
      0,
    )
    const out = []
    for (let i = 0; i < records.length; i++) {
      out.push({
        id: records[i].id,
        name: records[i].getString('name'),
        pode_desconto_acima: true,
      })
    }
    return e.json(200, { ok: true, vendedores: out })
  },
  (e) => {
    e.next()
  },
)
