// Hooks do módulo FLEX (Saldo FLEX do RCA) — complemento do flex_api.js
// (/backend/v1/erp/flex-saldo, /backend/v1/erp/flex-movimento, /backend/v1/erp/flex-config).
//
// Regras de plataforma respeitadas (padrão focus_nfe_api.js / users_liberador_guard.js):
// - routerAdd com caminho no padrão /backend/v1/...
// - NENHUMA referência a funções/constantes de nível superior dentro dos
//   callbacks (Hook scoping error do JSVM): toda a lógica é embutida inline.
// - onRecordCreate SEMPRE chama e.next().
// - Integração Avatar FV autentica pelo header X-Avatar-Token vs secret
//   AVATARFV_API_TOKEN (mesmo padrão do avatarfv_api.js).
//
// Regra de negócio (FRENTE 2 do pedido):
//   - O saldo FLEX aplicado num pedido (pra cima OU pra baixo) não pode
//     ultrapassar 10% do valor do item; excedente → 422, nada gravado.
//   - O saldo do RCA é ÚNICO (flex_accounts.balance): o Huram expõe o saldo e
//     aceita movimentação — números consistentes entre Huram e Avatar FV.
//   - "Flex acumula" é uma flag POR EMPRESA (empresas.flex_acumula, migração
//     0383), visível/alterável SOMENTE por usuário SUP.
//
// Endpoints:
//   GET  /backend/v1/erp/flex-saldo?empresa_id=&filial_id=&rca_id=
//        { ok, balance, reserved, available, flex_acumula }
//        Autenticação: usuário logado (RCA só vê a própria conta) OU
//        X-Avatar-Token válido (integração Avatar FV).
//   POST /backend/v1/erp/flex-movimento
//        { external_id, empresa_id, filial_id, rca_id, tipo: 'credito'|'debito',
//          valor, motivo, valor_item, pedido_fv, pedido_huram, cliente_id,
//          cliente_name, produto_id, produto_descricao, quantidade,
//          preco_base, preco_negociado }
//        Valida a regra de 10% (valor <= 10% de valor_item) e o saldo
//        disponível; grava movimento em flex_movements e atualiza
//        flex_accounts de forma ATÔMICA (runInTransaction). Idempotente por
//        external_id. Se a regra de 10% estourar → 422 e nada gravado.
//   GET  /backend/v1/erp/flex-config?empresa_id=
//   POST /backend/v1/erp/flex-config  { empresa_id, flex_acumula, flex_percent_limite }
//        Consulta/altera a flag "Flex acumula" e o limite percentual de FLEX
//        por item da empresa — leitura para qualquer autenticado, gravação
//        SOMENTE SUP (403 para os demais).

routerAdd(
  'GET',
  '/backend/v1/erp/flex-saldo',
  (e) => {
    const auth = e.requestInfo().auth
    const token = $os.getenv('AVATARFV_API_TOKEN')
    const tokenHomolog = $os.getenv('AVATARFV_API_TOKEN_HOMOLOG')
    const got = String(e.requestInfo().headers['x_avatar_token'] || '')
    const isHomolog = tokenHomolog !== '' && got === tokenHomolog
    const viaAvatar = (token !== '' && got === token) || isHomolog
    if (isHomolog) {
      console.log('[avatarfv-erp][homolog] GET /backend/v1/erp/flex-saldo')
    }
    if (!auth && !viaAvatar) {
      return e.json(401, { error: 'Autenticação obrigatória' })
    }
    const q = e.requestInfo().query || {}
    const empresaId = String(q.empresa_id || '')
    const filialId = String(q.filial_id || '')
    const rcaId = String(q.rca_id || '')
    if (empresaId === '' || rcaId === '') {
      return e.json(400, { error: 'empresa_id e rca_id são obrigatórios' })
    }
    // RCA logado consulta só a própria conta (integração Avatar FV passa livre)
    if (auth && !viaAvatar && String(auth.getString('role') || '') === 'rca' && rcaId !== auth.id) {
      return e.json(403, { error: 'RCA só pode consultar a própria conta' })
    }

    let account = null
    try {
      account = e.app.findFirstRecordByFilter(
        'flex_accounts',
        "empresa_id = '" +
          empresaId +
          "' && filial_id = '" +
          filialId +
          "' && rca_id = '" +
          rcaId +
          "'",
      )
    } catch (err) {
      account = null
    }

    // Flag "Flex acumula" + limite percentual da empresa (defaults: NÃO
    // acumula; limite 10% quando não configurado)
    let flexAcumula = false
    let flexLimite = 10
    try {
      const emp = e.app.findRecordById('empresas', empresaId)
      flexAcumula = emp.getBool('flex_acumula')
      const limiteRaw = emp.getFloat('flex_percent_limite')
      if (limiteRaw > 0) flexLimite = limiteRaw
    } catch (err) {
      flexAcumula = false
      flexLimite = 10
    }

    if (!account) {
      return e.json(200, {
        ok: true,
        account_found: false,
        balance: 0,
        reserved: 0,
        available: 0,
        flex_acumula: flexAcumula,
        flex_percent_limite: flexLimite,
      })
    }
    const balance = account.getFloat('balance')
    const reserved = account.getFloat('reserved')
    return e.json(200, {
      ok: true,
      account_found: true,
      account_id: account.id,
      balance: balance,
      reserved: reserved,
      available: balance - reserved,
      flex_acumula: flexAcumula,
      flex_percent_limite: flexLimite,
    })
  },
  (e) => {
    e.next()
  },
)

routerAdd(
  'POST',
  '/backend/v1/erp/flex-movimento',
  (e) => {
    const token = $os.getenv('AVATARFV_API_TOKEN')
    const tokenHomolog = $os.getenv('AVATARFV_API_TOKEN_HOMOLOG')
    const got = String(e.requestInfo().headers['x_avatar_token'] || '')
    const isHomolog = tokenHomolog !== '' && got === tokenHomolog
    const viaAvatar = (token !== '' && got === token) || isHomolog
    if (isHomolog) {
      console.log('[avatarfv-erp][homolog] POST /backend/v1/erp/flex-movimento')
    }
    const auth = e.requestInfo().auth
    if (!auth && !viaAvatar) {
      return e.json(401, { error: 'Autenticação obrigatória' })
    }
    const body = e.requestInfo().body || {}

    const externalId = String(body.external_id || '')
    const empresaId = String(body.empresa_id || '')
    const filialId = String(body.filial_id || '')
    const rcaId = String(body.rca_id || '')
    const tipo = String(body.tipo || '')
      .trim()
      .toLowerCase()
    const valor = Math.round(Number(body.valor || 0) * 100) / 100
    const valorItem = Number(body.valor_item || 0)
    const motivo = String(body.motivo || '')
    const pedidoFv = String(body.pedido_fv || '')
    const pedidoHuram = String(body.pedido_huram || '')

    if (externalId === '' || empresaId === '' || rcaId === '') {
      return e.json(400, { error: 'external_id, empresa_id e rca_id são obrigatórios' })
    }
    if (tipo !== 'credito' && tipo !== 'debito') {
      return e.json(400, { error: "tipo deve ser 'credito' ou 'debito'" })
    }
    if (valor <= 0) {
      return e.json(400, { error: 'valor deve ser positivo' })
    }
    // Usuário logado (não-integração) não movimenta a própria conta como RCA
    if (auth && !viaAvatar && String(auth.getString('role') || '') === 'rca') {
      return e.json(403, { error: 'RCA não movimenta a própria conta FLEX' })
    }

    // --- REGRA DE LIMITE DE FLEX POR ITEM: o flex aplicado não pode
    // ultrapassar o limite percentual configurado da empresa (padrão 10),
    // pra cima OU pra baixo. Excedente → 422, nada gravado.
    let flexLimitePercent = 10
    try {
      const empMov = e.app.findRecordById('empresas', empresaId)
      const limiteRaw = empMov.getFloat('flex_percent_limite')
      if (limiteRaw > 0) flexLimitePercent = limiteRaw
    } catch (err) {
      flexLimitePercent = 10
    }
    const fatorLimite = flexLimitePercent / 100
    if (valorItem > 0 && valor > valorItem * fatorLimite + 0.009) {
      return e.json(422, {
        ok: false,
        error:
          'FLEX de ' +
          valor.toFixed(2) +
          ' ultrapassa o limite de ' +
          flexLimitePercent +
          '% do valor do item (' +
          (valorItem * fatorLimite).toFixed(2) +
          '). Movimento recusado, nada gravado.',
        limite_permitido: Math.round(valorItem * fatorLimite * 100) / 100,
        valor_item: valorItem,
        valor_solicitado: valor,
      })
    }

    // Idempotência: reenvio com mesmo external_id não duplica
    let dup = null
    try {
      dup = e.app.findFirstRecordByFilter('flex_movements', "external_id = '" + externalId + "'")
    } catch (err) {
      dup = null
    }
    if (dup) {
      return e.json(200, {
        ok: true,
        idempotent: true,
        movement_id: dup.id,
        type: dup.getString('type'),
        status: dup.getString('status'),
        balance: dup.getFloat('balance_after'),
        reserved: dup.getFloat('reserved_after'),
      })
    }

    let response = null
    e.app.runInTransaction(function (tx) {
      let account = null
      try {
        account = tx.findFirstRecordByFilter(
          'flex_accounts',
          "empresa_id = '" +
            empresaId +
            "' && filial_id = '" +
            filialId +
            "' && rca_id = '" +
            rcaId +
            "'",
        )
      } catch (err) {
        account = null
      }
      if (!account) {
        account = new Record(tx.findCollectionByNameOrId('flex_accounts'))
        account.set('empresa_id', empresaId)
        account.set('filial_id', filialId)
        account.set('rca_id', rcaId)
        account.set('balance', 0)
        account.set('reserved', 0)
        tx.save(account)
      }

      const balanceBefore = account.getFloat('balance')
      const reservedBefore = account.getFloat('reserved')
      const available = balanceBefore - reservedBefore
      let balanceAfter = balanceBefore
      let movType = ''
      let movStatus = 'efetivado'

      if (tipo === 'credito') {
        balanceAfter = balanceBefore + valor
        movType = 'credito_gerado'
      } else {
        if (valor > available + 0.009) {
          response = e.json(409, {
            ok: false,
            error: 'Saldo FLEX insuficiente',
            available: available,
            requested: valor,
          })
          return
        }
        balanceAfter = balanceBefore - valor
        movType = 'flex_gasto'
      }
      account.set('balance', balanceAfter)
      tx.save(account)

      const movement = new Record(tx.findCollectionByNameOrId('flex_movements'))
      movement.set('type', movType)
      movement.set('status', movStatus)
      movement.set('external_id', externalId)
      movement.set('empresa_id', empresaId)
      movement.set('filial_id', filialId)
      movement.set('rca_id', rcaId)
      movement.set('rca_name', String(body.rca_name || ''))
      movement.set('gerente_id', String(body.gerente_id || ''))
      movement.set('gerente_name', String(body.gerente_name || ''))
      movement.set('equipe_id', String(body.equipe_id || ''))
      movement.set('equipe_name', String(body.equipe_name || ''))
      movement.set('cliente_id', String(body.cliente_id || ''))
      movement.set('cliente_name', String(body.cliente_name || ''))
      movement.set('produto_id', String(body.produto_id || ''))
      movement.set('produto_descricao', String(body.produto_descricao || ''))
      movement.set('quantidade', Number(body.quantidade || 0))
      movement.set('preco_base', Number(body.preco_base || 0))
      movement.set('preco_negociado', Number(body.preco_negociado || 0))
      movement.set('valor_flex', valor)
      movement.set('charged_value', valorItem > 0 ? valorItem : valor)
      movement.set('pedido_fv', pedidoFv)
      movement.set('pedido_huram', pedidoHuram)
      movement.set('nf', String(body.nf || ''))
      movement.set('integration_status', 'concluida')
      movement.set(
        'reason',
        isHomolog
          ? motivo
            ? motivo + ' (homologação)'
            : 'Movimento flex via API (homologação)'
          : motivo,
      )
      movement.set('balance_before', balanceBefore)
      movement.set('balance_after', balanceAfter)
      movement.set('reserved_before', reservedBefore)
      movement.set('reserved_after', reservedBefore)
      movement.set('created_by', auth ? auth.id : 'avatar-fv')
      try {
        tx.save(movement)
      } catch (err) {
        response = e.json(409, { error: 'Movimento já registrado (external_id duplicado)' })
        throw err
      }

      response = e.json(200, {
        ok: true,
        movement_id: movement.id,
        type: movType,
        balance: balanceAfter,
        reserved: reservedBefore,
        available: balanceAfter - reservedBefore,
      })
    })
    return response
  },
  (e) => {
    e.next()
  },
)

routerAdd(
  'GET',
  '/backend/v1/erp/flex-config',
  (e) => {
    const auth = e.requestInfo().auth
    if (!auth) {
      return e.json(401, { error: 'Autenticação obrigatória' })
    }
    const q = e.requestInfo().query || {}
    const empresaId = String(q.empresa_id || '')
    if (empresaId === '') {
      return e.json(400, { error: 'empresa_id é obrigatório' })
    }
    let flexAcumula = false
    let flexLimite = 10
    try {
      const emp = e.app.findRecordById('empresas', empresaId)
      flexAcumula = emp.getBool('flex_acumula')
      const limiteRaw = emp.getFloat('flex_percent_limite')
      if (limiteRaw > 0) flexLimite = limiteRaw
    } catch (err) {
      flexAcumula = false
      flexLimite = 10
    }
    return e.json(200, {
      ok: true,
      empresa_id: empresaId,
      flex_acumula: flexAcumula,
      flex_percent_limite: flexLimite,
    })
  },
  (e) => {
    e.next()
  },
)

routerAdd(
  'POST',
  '/backend/v1/erp/flex-config',
  (e) => {
    const auth = e.requestInfo().auth
    if (!auth) {
      return e.json(401, { error: 'Autenticação obrigatória' })
    }
    // Flag exclusiva de SUP (mesmo padrão do pode_desconto_acima): 403 para
    // qualquer outro perfil.
    if (String(auth.getString('role') || '').toUpperCase() !== 'SUP') {
      return e.json(403, { error: 'Somente usuário SUP pode alterar a flag Flex acumula' })
    }
    const body = e.requestInfo().body || {}
    const empresaId = String(body.empresa_id || '')
    const flexAcumula = body.flex_acumula === true
    const rawLimite = Number(body.flex_percent_limite)
    const flexLimite = isNaN(rawLimite) || rawLimite <= 0 ? 10 : rawLimite
    if (empresaId === '') {
      return e.json(400, { error: 'empresa_id é obrigatório' })
    }
    let emp = null
    try {
      emp = e.app.findRecordById('empresas', empresaId)
    } catch (err) {
      return e.json(404, { error: 'Empresa não encontrada' })
    }
    emp.set('flex_acumula', flexAcumula)
    emp.set('flex_percent_limite', flexLimite)
    e.app.save(emp)
    return e.json(200, {
      ok: true,
      empresa_id: empresaId,
      flex_acumula: flexAcumula,
      flex_percent_limite: flexLimite,
    })
  },
  (e) => {
    e.next()
  },
)
