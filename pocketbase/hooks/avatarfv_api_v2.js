// API de integração ERP ↔ AvatarFV (força de vendas) — rotas adicionais
// /backend/v1/erp/... (parte 2). Mesmo contrato do avatarfv_api.js:
// header X-Avatar-Token contra o secret AVATARFV_API_TOKEN ($os.getenv),
// toda a lógica INLINE no callback do routerAdd (Hook scoping error do JSVM),
// dado inexistente responde [] em vez de erro, resposta sempre JSON.
//
// Rotas deste arquivo:
//   GET  /backend/v1/erp/tabelas-preco?empresa_id=&cliente_id=&somente_liberadas=
//   GET  /backend/v1/erp/condicoes-pagamento?empresa_id=&cliente_id=
//   GET  /backend/v1/erp/pedidos?rca_id=&empresa_id=
//   GET  /backend/v1/erp/comissoes?rca_id=&data_de=&data_ate=
//   GET  /backend/v1/erp/metas?rca_id=&periodo=
//   POST /backend/v1/erp/cadastros
//   GET  /backend/v1/erp/cadastros?status=&rca_id=
//
// Vocabulário de status de pedido pedido pelo usuário (rota de status está no
// avatarfv_api.js, ajustada lá): pendente_liberacao, rejeitado, liberado,
// faturado, pedido_corte.

routerAdd(
  'GET',
  '/backend/v1/erp/tabelas-preco',
  (e) => {
    const token = $os.getenv('AVATARFV_API_TOKEN')
    const got = String(e.requestInfo().headers['x_avatar_token'] || '')
    if (token === '' || got !== token) {
      return e.json(401, { error: 'Token inválido ou ausente (header X-Avatar-Token)' })
    }
    const q = e.requestInfo().query || {}
    const empresaId = String(q.empresa_id || '')
    const clienteId = String(q.cliente_id || '')
    const somenteLiberadas = String(q.somente_liberadas || '') === 'true'

    let filter = "status = 'ativa' && active = true"
    let rows = []
    try {
      rows = e.app.findRecordsByFilter('price_tables', filter, 'prioridade', 500, 0)
    } catch (err) {
      rows = []
    }

    // Filtragem por empresa em memória (campo empresa é texto livre)
    let tabelaRows = []
    for (let i = 0; i < rows.length; i++) {
      const emp = String(rows[i].getString('empresa') || '')
      if (empresaId !== '' && emp !== '' && emp !== empresaId) continue
      tabelaRows.push(rows[i])
    }

    // Liberações por cliente (regras json na própria tabela ou vínculo no
    // cadastro do cliente): se o cliente tem vínculo explícito, filtra;
    // sem vínculo nenhum, devolve todas as ativas vigentes.
    const hoje = new Date().toISOString().slice(0, 10)
    const liberadas = []
    for (let i = 0; i < tabelaRows.length; i++) {
      const t = tabelaRows[i]
      const di = String(t.getString('data_inicial') || '')
      const df = String(t.getString('data_final') || '')
      if (di !== '' && di > hoje) continue
      if (df !== '' && df < hoje) continue
      let liberada = true
      if (clienteId !== '') {
        try {
          const rules = t.get('rules') || {}
          const clientIds =
            (rules && (rules.cliente_ids || rules.clientes || rules.partner_ids)) || []
          const allowed = Array.isArray(clientIds) && clientIds.length > 0
          if (allowed) {
            liberada = clientIds.indexOf(clienteId) !== -1
          }
        } catch (err) {
          liberada = true
        }
      }
      if (somenteLiberadas && !liberada) continue
      liberadas.push({
        id: t.id,
        codigo: t.getString('code') || '',
        tabela: t.getString('table_name') || '',
        tipo: t.getString('table_type') || '',
        descricao: t.getString('description') || '',
        empresa: t.getString('empresa') || '',
        filial: t.getString('filial') || '',
        moeda: t.getString('moeda') || 'BRL',
        data_inicial: t.getString('data_inicial') || '',
        data_final: t.getString('data_final') || '',
        prioridade: t.getInt('prioridade'),
        status: t.getString('status') || '',
        liberada_para_cliente: liberada,
      })
    }
    return e.json(200, { ok: true, total: liberadas.length, tabelas_preco: liberadas })
  },
  (e) => {
    e.next()
  },
)

routerAdd(
  'GET',
  '/backend/v1/erp/condicoes-pagamento',
  (e) => {
    const token = $os.getenv('AVATARFV_API_TOKEN')
    const got = String(e.requestInfo().headers['x_avatar_token'] || '')
    if (token === '' || got !== token) {
      return e.json(401, { error: 'Token inválido ou ausente (header X-Avatar-Token)' })
    }
    const q = e.requestInfo().query || {}
    const empresaId = String(q.empresa_id || '')
    const clienteId = String(q.cliente_id || '')

    // Condições de pagamento REAIS do Huram: coleção condicoes_pagamento
    // (campos: code, name, parcelas number, intervalo, entrada, active).
    let rows = []
    const colName = 'condicoes_pagamento'
    try {
      rows = e.app.findRecordsByFilter('condicoes_pagamento', 'active = true', '-created', 500, 0)
    } catch (err) {
      rows = []
    }

    const result = []
    const agora = new Date()
    for (let i = 0; i < rows.length; i++) {
      const c = rows[i]
      const emp = String(c.getString('empresa') || c.getString('empresa_id') || '')
      if (empresaId !== '' && emp !== '' && emp !== empresaId) continue
      const ativo = c.getBool('active')
      if (!ativo) continue
      result.push({
        id: c.id,
        codigo: c.getString('code') || '',
        nome: c.getString('name') || '',
        forma_pagamento: '',
        quantidade_parcelas: c.getInt('parcelas') || 1,
        parcelas: [],
        prazo_dias: c.getString('intervalo') || '',
        entrada: c.getBool('entrada'),
        desconto_percent: 0,
        juros_percent: 0,
        empresa: emp,
        observacoes: '',
      })
    }
    return e.json(200, {
      ok: true,
      total: result.length,
      fonte: colName,
      condicoes_pagamento: result,
    })
  },
  (e) => {
    e.next()
  },
)

routerAdd(
  'GET',
  '/backend/v1/erp/pedidos',
  (e) => {
    const token = $os.getenv('AVATARFV_API_TOKEN')
    const got = String(e.requestInfo().headers['x_avatar_token'] || '')
    if (token === '' || got !== token) {
      return e.json(401, { error: 'Token inválido ou ausente (header X-Avatar-Token)' })
    }
    const q = e.requestInfo().query || {}
    const rcaId = String(q.rca_id || '')
    const empresaId = String(q.empresa_id || '')
    if (rcaId === '') {
      return e.json(400, { error: 'rca_id é obrigatório (carteira por vendedor)' })
    }

    // Carteira do RCA: pedidos vendidos POR ele (rca_id) OU da carteira
    // de clientes dele (client_id ∈ clientes do RCA) — cobre os pedidos
    // digitados internamente no Huram (rca_id vazio mas client_id da carteira).
    let clientsOfRca = []
    try {
      clientsOfRca = e.app.findRecordsByFilter(
        'partners',
        "partner_type = 'cliente' && rca_id = '" + rcaId.replace(/'/g, "''") + "'",
        '',
        500,
        0,
      )
    } catch (err) {
      clientsOfRca = []
    }
    let clientFilter = ''
    for (let i = 0; i < clientsOfRca.length; i++) {
      clientFilter += (i === 0 ? '' : ' || ') + "client_id = '" + clientsOfRca[i].id + "'"
    }
    let filter = "rca_id = '" + rcaId.replace(/'/g, "''") + "'"
    if (clientFilter !== '') {
      filter = '(' + filter + ' || ' + clientFilter + ')'
    }

    let rows = []
    try {
      rows = e.app.findRecordsByFilter('sales_orders', filter, '-created', 300, 0)
    } catch (err) {
      rows = []
    }

    const agora = new Date()
    const result = []
    for (const o of rows) {
      if (
        empresaId !== '' &&
        o.getString('empresa_id') !== '' &&
        o.getString('empresa_id') !== empresaId
      ) {
        continue
      }
      const stage = o.getString('order_stage') || ''
      const status = o.getString('status') || ''
      const isRejected =
        status.toLowerCase() === 'rejeitado' || status.toLowerCase() === 'cancelado'
      const isInvoiced =
        o.getBool('is_invoiced') || (o.getString('faturamento_status') || '') === 'faturado'
      const isBalance = o.getBool('is_balance') || false
      let situacao = 'pendente_liberacao'
      if (isRejected) {
        situacao = 'rejeitado'
      } else if (isInvoiced) {
        situacao = 'faturado'
      } else if (isBalance) {
        situacao = 'pedido_corte'
      } else if (stage === 'pedido') {
        // order_stage 'pedido' = pedido aprovado/confirmado no ERP
        situacao = 'liberado'
      }
      result.push({
        id: o.id,
        numero_pedido: o.getString('order_number') || '',
        integration_order_number: o.getString('integration_order_number') || '',
        origem: o.getString('sales_channel') || '',
        client_id: o.getString('client_id') || '',
        client_name: o.getString('client_name') || '',
        rca_id: o.getString('rca_id') || '',
        rca_name: o.getString('rca_name') || '',
        empresa_id: o.getString('empresa_id') || '',
        filial_id: o.getString('filial_id') || '',
        total_value: Number(o.getString('total_value') || 0),
        status_erp: status,
        order_stage: stage,
        situacao_app: situacao,
        situacao_legivel: situacao
          .replace('pendente_liberacao', 'Pendente de liberação')
          .replace('rejeitado', 'Rejeitado')
          .replace('liberado', 'Liberado')
          .replace('faturado', 'Faturado')
          .replace('pedido_corte', 'Pedido de corte (saldo)'),
        criado_em: o.getString('created') || '',
        atualizado_em: o.getString('updated') || '',
      })
    }
    return e.json(200, { ok: true, total: result.length, pedidos: result })
  },
  (e) => {
    e.next()
  },
)

routerAdd(
  'GET',
  '/backend/v1/erp/comissoes',
  (e) => {
    const token = $os.getenv('AVATARFV_API_TOKEN')
    const got = String(e.requestInfo().headers['x_avatar_token'] || '')
    if (token === '' || got !== token) {
      return e.json(401, { error: 'Token inválido ou ausente (header X-Avatar-Token)' })
    }
    const q = e.requestInfo().query || {}
    const rcaId = String(q.rca_id || '')
    const dataDe = String(q.data_de || '')
    const dataAte = String(q.data_ate || '')
    if (rcaId === '') {
      return e.json(400, { error: 'rca_id é obrigatório' })
    }

    // Fonte real do ERP: commission_apurations (migrações 0106/0254/0255 —
    // apuração analítica de comissão; o campo de vendedor é vendedor_id,
    // e o valor vem de base_value/commission_value com situacao).
    let rows = []
    let fonteApuracao = 'commission_apurations'
    try {
      let f = "vendedor_id = '" + rcaId.replace(/'/g, "''") + "'"
      if (dataDe !== '') f += " && created >= '" + dataDe + " 00:00:00'"
      if (dataAte !== '') f += " && created <= '" + dataAte + " 23:59:59'"
      rows = e.app.findRecordsByFilter('commission_apurations', f, '-created', 500, 0)
    } catch (err) {
      rows = []
    }

    const itens = []
    for (const r of rows) {
      const baseV = Number(r.getString('base_value') || 0)
      const comV = Number(r.getString('commission_value') || 0)
      itens.push({
        pedido_numero: '',
        competencia: r.getString('competencia') || '',
        produto_codigo: '',
        produto_descricao: r.getString('rule_name') || '',
        quantidade: 0,
        valor_venda: baseV,
        percentual_comissao: baseV > 0 ? (comV * 100) / baseV : 0,
        valor_comissao: comV,
        situacao: r.getString('situacao') || '',
        data: r.getString('payment_date') || r.getString('created') || '',
      })
    }
    if (itens.length > 0) {
      return e.json(200, {
        ok: true,
        fonte: fonteApuracao,
        total: itens.length,
        comissoes: itens,
      })
    }

    // Dados brutos: itens dos pedidos do RCA no período × commission do produto
    let orders = []
    try {
      let f = "rca_id = '" + rcaId.replace(/'/g, "''") + "' && is_balance != true"
      if (dataDe !== '') f += " && created >= '" + dataDe + " 00:00:00'"
      if (dataAte !== '') f += " && created <= '" + dataAte + " 23:59:59'"
      orders = e.app.findRecordsByFilter('sales_orders', f, '-created', 200, 0)
    } catch (err) {
      orders = []
    }
    const comissaoPorCodigo = {}
    try {
      const prods = e.app.findRecordsByFilter('products', 'active = true', '', 500, 0)
      for (const p of prods) {
        const c = p.getString('commission') || ''
        if (c !== '') comissaoPorCodigo[p.getString('code') || ''] = Number(c)
      }
    } catch (err) {
      /* sem produtos: comissão sai 0 */
    }
    for (const o of orders) {
      let items = []
      try {
        items = o.get('items') || []
      } catch (err) {
        items = []
      }
      if (!Array.isArray(items)) continue
      for (const it of items) {
        const pc = String(it.product_code || it.produto_codigo || '')
        const qtd = Number(it.quantity || it.quantidade || 0)
        const preco = Number(it.unit_price || it.preco || 0)
        const pct =
          Number(it.commission_percent || it.percentual_comissao || 0) || comissaoPorCodigo[pc] || 0
        itens.push({
          pedido_numero: o.getString('order_number') || '',
          produto_codigo: pc,
          produto_descricao: String(it.product_name || it.descricao || ''),
          quantidade: qtd,
          valor_venda: qtd * preco,
          percentual_comissao: pct,
          valor_comissao: (qtd * preco * pct) / 100,
          situacao: o.getString('status') || '',
          data: o.getString('created') || '',
        })
      }
    }
    return e.json(200, {
      ok: true,
      fonte: 'bruto_pedidos',
      total: itens.length,
      comissoes: itens,
    })
  },
  (e) => {
    e.next()
  },
)

routerAdd(
  'GET',
  '/backend/v1/erp/metas',
  (e) => {
    const token = $os.getenv('AVATARFV_API_TOKEN')
    const got = String(e.requestInfo().headers['x_avatar_token'] || '')
    if (token === '' || got !== token) {
      return e.json(401, { error: 'Token inválido ou ausente (header X-Avatar-Token)' })
    }
    const q = e.requestInfo().query || {}
    const rcaId = String(q.rca_id || '')
    const periodo = String(q.periodo || '')
    if (rcaId === '') {
      return e.json(400, { error: 'rca_id é obrigatório' })
    }

    // Fonte real do ERP: sales_goals (migração 0106 — metas por hierarquia,
    // inclusive hierarchy_level='rca'; campos rca, competencia, goal_type,
    // target_value, realized_value, status, start_date/end_date).
    let rows = []
    try {
      let f = "rca = '" + rcaId.replace(/'/g, "''") + "'"
      if (periodo !== '') {
        f += " && competencia = '" + periodo.replace(/'/g, "''") + "'"
      }
      rows = e.app.findRecordsByFilter('sales_goals', f, '-created', 100, 0)
    } catch (err) {
      rows = []
    }
    const metas = []
    for (const m of rows) {
      metas.push({
        id: m.id,
        rca_id: m.getString('rca') || '',
        periodo: m.getString('competencia') || '',
        tipo: m.getString('goal_type') || '',
        valor_meta: Number(m.getString('target_value') || 0),
        valor_realizado: Number(m.getString('realized_value') || 0),
        descricao: m.getString('name') || m.getString('description') || '',
        status: m.getString('status') || '',
        data_inicial: m.getString('start_date') || '',
        data_final: m.getString('end_date') || '',
      })
    }
    return e.json(200, { ok: true, fonte: 'sales_goals', total: metas.length, metas: metas })
  },
  (e) => {
    e.next()
  },
)

routerAdd(
  'POST',
  '/backend/v1/erp/cadastros',
  (e) => {
    const token = $os.getenv('AVATARFV_API_TOKEN')
    const got = String(e.requestInfo().headers['x_avatar_token'] || '')
    if (token === '' || got !== token) {
      return e.json(401, { error: 'Token inválido ou ausente (header X-Avatar-Token)' })
    }
    const body = e.requestInfo().body || {}
    const rcaId = String(body.rca_id || '')
    const razao = String(body.razao_social || body.nome || '')
    const cnpjCpf = String(body.cnpj_cpf || body.cnpj || body.cpf || '')
    if (rcaId === '') {
      return e.json(400, { error: 'rca_id é obrigatório' })
    }
    if (razao === '') {
      return e.json(400, { error: 'razao_social é obrigatória' })
    }

    // Idempotência: mesmo documento + mesmo RCA pendente não entra duas vezes.
    if (cnpjCpf !== '') {
      let dup = null
      try {
        dup = e.app.findFirstRecordByFilter(
          'avatar_cadastros',
          "cnpj_cpf = '" +
            cnpjCpf.replace(/'/g, "''") +
            "' && rca_id = '" +
            rcaId.replace(/'/g, "''") +
            "' && status = 'pendente'",
        )
      } catch (err) {
        dup = null
      }
      if (dup) {
        return e.json(200, {
          ok: true,
          idempotent: true,
          cadastro_id: dup.id,
          status: dup.getString('status') || 'pendente',
        })
      }
    }

    const col = e.app.findCollectionByNameOrId('avatar_cadastros')
    const rec = new Record(col)
    rec.set('empresa_id', String(body.empresa_id || ''))
    rec.set('filial_id', String(body.filial_id || ''))
    rec.set('rca_id', rcaId)
    rec.set('rca_nome', String(body.rca_nome || ''))
    rec.set('razao_social', razao)
    rec.set('nome_fantasia', String(body.nome_fantasia || ''))
    rec.set('tipo_documento', String(body.tipo_documento || (cnpjCpf.length > 11 ? 'cnpj' : 'cpf')))
    rec.set('cnpj_cpf', cnpjCpf)
    rec.set('ie', String(body.ie || ''))
    rec.set('telefone', String(body.telefone || ''))
    rec.set('email', String(body.email || ''))
    rec.set('endereco', String(body.endereco || ''))
    rec.set('numero', String(body.numero || ''))
    rec.set('bairro', String(body.bairro || ''))
    rec.set('cidade', String(body.cidade || ''))
    rec.set('uf', String(body.uf || ''))
    rec.set('cep', String(body.cep || ''))
    rec.set('observacoes', String(body.observacoes || ''))
    rec.set('status', 'pendente')
    try {
      e.app.save(rec)
    } catch (err) {
      return e.json(500, {
        error: 'Falha ao gravar a solicitação de cadastro no ERP: ' + (err.message || err),
      })
    }
    return e.json(201, {
      ok: true,
      cadastro_id: rec.id,
      status: 'pendente',
      mensagem:
        'Cadastro recebido — aguardando aprovação do comercial no Huram. Não vira cliente ativo antes disso.',
    })
  },
  (e) => {
    e.next()
  },
)

routerAdd(
  'GET',
  '/backend/v1/erp/cadastros',
  (e) => {
    const token = $os.getenv('AVATARFV_API_TOKEN')
    const got = String(e.requestInfo().headers['x_avatar_token'] || '')
    if (token === '' || got !== token) {
      return e.json(401, { error: 'Token inválido ou ausente (header X-Avatar-Token)' })
    }
    const q = e.requestInfo().query || {}
    const rcaId = String(q.rca_id || '')
    const status = String(q.status || 'pendente')

    let filter = ''
    if (status !== '' && status !== 'todas') {
      filter = "status = '" + status.replace(/'/g, "''") + "'"
    }
    if (rcaId !== '') {
      filter += (filter === '' ? '' : ' && ') + "rca_id = '" + rcaId.replace(/'/g, "''") + "'"
    }
    let rows = []
    try {
      rows = e.app.findRecordsByFilter('avatar_cadastros', filter, '-created', 200, 0)
    } catch (err) {
      rows = []
    }
    const result = []
    for (const r of rows) {
      result.push({
        id: r.id,
        rca_id: r.getString('rca_id') || '',
        rca_nome: r.getString('rca_nome') || '',
        razao_social: r.getString('razao_social') || '',
        nome_fantasia: r.getString('nome_fantasia') || '',
        cnpj_cpf: r.getString('cnpj_cpf') || '',
        telefone: r.getString('telefone') || '',
        cidade: r.getString('cidade') || '',
        uf: r.getString('uf') || '',
        status: r.getString('status') || '',
        status_legivel: String(r.getString('status') || '')
          .replace('pendente', 'Pendente de aprovação')
          .replace('aprovado', 'Aprovado — cliente ativo no ERP')
          .replace('recusado', 'Recusado'),
        codigo_oficial: r.getString('codigo_oficial') || '',
        partner_id: r.getString('partner_id') || '',
        motivo_recusa: r.getString('motivo_recusa') || '',
        criado_em: r.getString('created') || '',
      })
    }
    return e.json(200, { ok: true, total: result.length, cadastros: result })
  },
  (e) => {
    e.next()
  },
)
