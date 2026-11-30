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
//
// ISOLAMENTO POR EMPRESA (multitenancy) — mesmo padrão do avatarfv_api.js:
// as rotas derivam as empresas autorizadas do rca_id (users: empresa_id =
// padrão, empresas_ids = autorizadas), aceitam a empresa indicada só se
// estiver na lista e filtram tabelas/condições/pedidos/comissões/metas/
// cadastros por ela. Produtos são GLOBAIS (decisão do usuário).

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
    const rcaId = String(q.rca_id || '')
    if (rcaId === '') {
      return e.json(400, { error: 'rca_id é obrigatório (empresas autorizadas do vendedor)' })
    }

    // --- Isolamento por empresa (multitenancy): empresas autorizadas do RCA
    // (usuário do Huram: empresa_id = padrão, empresas_ids = autorizadas).
    let rcaUser = null
    try {
      rcaUser = e.app.findRecordById('users', rcaId)
    } catch (err) {
      rcaUser = null
    }
    if (!rcaUser) {
      return e.json(404, { error: 'RCA não encontrado no ERP', rca_id: rcaId })
    }
    let autorizadas = []
    const rcaEmpresaId = String(rcaUser.getString('empresa_id') || '')
    if (rcaEmpresaId !== '') autorizadas.push(rcaEmpresaId)
    try {
      const extras = rcaUser.get('empresas_ids') || []
      if (Array.isArray(extras)) {
        for (let i = 0; i < extras.length; i++) {
          const eid = String(extras[i] || '')
          if (eid !== '' && autorizadas.indexOf(eid) === -1) autorizadas.push(eid)
        }
      }
    } catch (err) {
      /* mantém apenas a empresa_id do RCA */
    }
    if (autorizadas.length === 0) {
      return e.json(403, { error: 'Vendedor sem empresa autorizada no ERP' })
    }
    // empresa_id divergente enviada pelo app é IGNORADA (não é fonte de
    // verdade): só restringe se estiver na lista autorizada.
    let autorizadasEfetivas = autorizadas
    if (empresaId !== '' && autorizadas.indexOf(empresaId) !== -1) {
      autorizadasEfetivas = [empresaId]
    }

    let filter = "status = 'ativa' && active = true"
    let rows = []
    try {
      rows = e.app.findRecordsByFilter('price_tables', filter, 'prioridade', 500, 0)
    } catch (err) {
      rows = []
    }

    // Filtragem por empresa em memória (campo empresa é texto livre): só
    // passam tabelas das empresas autorizadas (mais as globais sem empresa).
    let tabelaRows = []
    for (let i = 0; i < rows.length; i++) {
      const emp = String(rows[i].getString('empresa') || '')
      if (emp !== '' && autorizadasEfetivas.indexOf(emp) === -1) continue
      tabelaRows.push(rows[i])
    }

    // Comissão por produto: FONTE EFETIVA é o campo 'commission' (text) de
    // products — price_tables NÃO tem commission_percent (leitura morta
    // removida; getString sobre campo inexistente retorna '' no JSVM).
    const comissaoPorProduto = {}
    try {
      const prods = e.app.findRecordsByFilter('products', 'active = true', '', 500, 0)
      for (const p of prods) {
        const c = p.getString('commission') || ''
        if (c !== '') comissaoPorProduto[p.id] = Number(c)
      }
    } catch (err) {
      /* sem produtos: comissao_pct sai null */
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
        // Percentual de comissão do produto: FONTE EFETIVA é o campo
        // 'commission' (text) de products — price_tables NÃO tem
        // commission_percent (leitura morta removida). null quando vazio.
        comissao_pct: comissaoPorProduto[t.id] !== undefined ? comissaoPorProduto[t.id] : null,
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
    const rcaId = String(q.rca_id || '')
    if (rcaId === '') {
      return e.json(400, { error: 'rca_id é obrigatório (empresas autorizadas do vendedor)' })
    }

    // --- Isolamento por empresa (multitenancy): mesmas regras do v1 —
    // empresas autorizadas derivam do usuário do RCA no Huram.
    let rcaUser = null
    try {
      rcaUser = e.app.findRecordById('users', rcaId)
    } catch (err) {
      rcaUser = null
    }
    if (!rcaUser) {
      return e.json(404, { error: 'RCA não encontrado no ERP', rca_id: rcaId })
    }
    let autorizadas = []
    const rcaEmpresaId = String(rcaUser.getString('empresa_id') || '')
    if (rcaEmpresaId !== '') autorizadas.push(rcaEmpresaId)
    try {
      const extras = rcaUser.get('empresas_ids') || []
      if (Array.isArray(extras)) {
        for (let i = 0; i < extras.length; i++) {
          const eid = String(extras[i] || '')
          if (eid !== '' && autorizadas.indexOf(eid) === -1) autorizadas.push(eid)
        }
      }
    } catch (err) {
      /* mantém apenas a empresa_id do RCA */
    }
    if (autorizadas.length === 0) {
      return e.json(403, { error: 'Vendedor sem empresa autorizada no ERP' })
    }
    let autorizadasEfetivas = autorizadas
    if (empresaId !== '' && autorizadas.indexOf(empresaId) !== -1) {
      autorizadasEfetivas = [empresaId]
    }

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
      if (emp !== '' && autorizadasEfetivas.indexOf(emp) === -1) continue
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
    // Isolamento: só pedidos de empresas autorizadas do RCA (empresa_id do
    // pedido é texto; em branco = legado interno → mantém, está na carteira).
    let autorizadas = []
    let rcaUser = null
    try {
      rcaUser = e.app.findRecordById('users', rcaId)
    } catch (err) {
      rcaUser = null
    }
    if (!rcaUser) {
      return e.json(404, { error: 'RCA não encontrado no ERP', rca_id: rcaId })
    }
    const rcaEmpresaId = String(rcaUser.getString('empresa_id') || '')
    if (rcaEmpresaId !== '') autorizadas.push(rcaEmpresaId)
    try {
      const extras = rcaUser.get('empresas_ids') || []
      if (Array.isArray(extras)) {
        for (let i = 0; i < extras.length; i++) {
          const eid = String(extras[i] || '')
          if (eid !== '' && autorizadas.indexOf(eid) === -1) autorizadas.push(eid)
        }
      }
    } catch (err) {
      /* mantém apenas a empresa_id do RCA */
    }
    if (autorizadas.length === 0) {
      return e.json(403, { error: 'Vendedor sem empresa autorizada no ERP' })
    }
    if (empresaId !== '' && autorizadas.indexOf(empresaId) === -1) {
      return e.json(403, { error: 'Empresa não autorizada para este vendedor' })
    }
    const filtrados = result.filter(function (o) {
      const emp = String(o.empresa_id || '')
      if (empresaId !== '') return emp === '' || emp === empresaId
      return emp === '' || autorizadas.indexOf(emp) !== -1
    })
    return e.json(200, { ok: true, total: filtrados.length, pedidos: filtrados })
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
    // Apurações só das empresas autorizadas (campo empresa é texto; em branco
    // = legado sem empresa → mantém, pertence ao vendedor).
    rows = rows.filter(function (r) {
      const emp = String(r.getString('empresa') || '')
      if (empresaQ !== '') return emp === '' || emp === empresaQ
      return emp === '' || autorizadas.indexOf(emp) !== -1
    })

    // --- Isolamento por empresa: só apurações de uma empresa autorizada do RCA
    let rcaUser = null
    try {
      rcaUser = e.app.findRecordById('users', rcaId)
    } catch (err) {
      rcaUser = null
    }
    if (!rcaUser) {
      return e.json(404, { error: 'RCA não encontrado no ERP', rca_id: rcaId })
    }
    let autorizadas = []
    const rcaEmpresaId = String(rcaUser.getString('empresa_id') || '')
    if (rcaEmpresaId !== '') autorizadas.push(rcaEmpresaId)
    try {
      const extras = rcaUser.get('empresas_ids') || []
      if (Array.isArray(extras)) {
        for (let i = 0; i < extras.length; i++) {
          const eid = String(extras[i] || '')
          if (eid !== '' && autorizadas.indexOf(eid) === -1) autorizadas.push(eid)
        }
      }
    } catch (err) {
      /* mantém apenas a empresa_id do RCA */
    }
    if (autorizadas.length === 0) {
      return e.json(403, { error: 'Vendedor sem empresa autorizada no ERP' })
    }
    const empresaQ = String(q.empresa_id || '')
    if (empresaQ !== '' && autorizadas.indexOf(empresaQ) === -1) {
      return e.json(403, { error: 'Empresa não autorizada para este vendedor' })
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
    // Pedidos-bruto só de empresas autorizadas do RCA.
    orders = orders.filter(function (o) {
      const emp = String(o.getString('empresa_id') || '')
      return emp === '' || autorizadas.indexOf(emp) !== -1
    })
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
    // dias_uteis: mês corrente (ou ?mes=YYYY-MM), seg-sex, sem feriados
    // nacionais (não há coleção de feriados no ERP) — por empresa/filial.
    const mesQ = String(q.mes || '')
    const empresaQMeta = String(q.empresa_id || '')
    const filialQ = String(q.filial_id || '')
    let anoRef = new Date().getFullYear()
    let mesRef = new Date().getMonth() + 1 // 1-12
    if (/^\d{4}-\d{2}$/.test(mesQ)) {
      anoRef = parseInt(mesQ.slice(0, 4), 10)
      mesRef = parseInt(mesQ.slice(5, 7), 10)
    } else if (/^\d{4}-\d{2}$/.test(periodo)) {
      anoRef = parseInt(periodo.slice(0, 4), 10)
      mesRef = parseInt(periodo.slice(5, 7), 10)
    }
    // Dias úteis: seg-sex menos feriados nacionais fixos (mais os moveis de
    // 2024+: Confraternização 01/01, Tiradentes 21/04, etc. — fixos apenas;
    // feriados móveis calculados por algoritmo de Gauss para o ano pedido).
    const FERIADOS_FIXOS = [
      '01-01',
      '04-21',
      '05-01',
      '09-07',
      '10-12',
      '11-02',
      '11-15',
      '11-20',
      '12-25',
    ]
    function pascoa(ano) {
      const a = ano % 19
      const b = Math.floor(ano / 100)
      const c = ano % 100
      const d = Math.floor(b / 4)
      const e2 = b % 4
      const f = Math.floor((b + 8) / 25)
      const g = Math.floor((b - f + 1) / 3)
      const h = (19 * a + b - d - g + 15) % 30
      const i = Math.floor(c / 4)
      const k = c % 4
      const l = (32 + 2 * e2 + 2 * i - h - k) % 7
      const m = Math.floor((a + 11 * h + 22 * l) / 451)
      const mes = Math.floor((h + l - 7 * m + 114) / 31)
      const dia = ((h + l - 7 * m + 114) % 31) + 1
      return { mes: mes, dia: dia }
    }
    const feriadosMes = []
    for (const ff of FERIADOS_FIXOS) {
      const mm = parseInt(ff.slice(0, 2), 10)
      if (mm === mesRef) feriadosMes.push(parseInt(ff.slice(3, 5), 10))
    }
    const pasc = pascoa(anoRef)
    const moveis = [
      { mes: pasc.mes, dia: pasc.dia - 48 }, // Carnaval (seg)
      { mes: pasc.mes, dia: pasc.dia - 47 }, // Carnaval (ter)
      { mes: pasc.mes, dia: pasc.dia - 2 }, // Paixão de Cristo
      { mes: pasc.mes, dia: pasc.dia + 60 }, // Corpus Christi
    ]
    for (const fm of moveis) {
      if (fm.mes === mesRef) feriadosMes.push(fm.dia)
    }
    const diasNoMes = new Date(anoRef, mesRef, 0).getDate()
    let diasUteis = 0
    for (let d = 1; d <= diasNoMes; d++) {
      const dow = new Date(anoRef, mesRef - 1, d).getDay() // 0 dom, 6 sab
      if (dow === 0 || dow === 6) continue
      if (feriadosMes.indexOf(d) !== -1) continue
      diasUteis++
    }
    if (rcaId === '') {
      return e.json(400, { error: 'rca_id é obrigatório' })
    }

    // Fonte real do ERP: sales_goals (migração 0106 — metas por hierarquia,
    // inclusive hierarchy_level='rca'; campos rca, competencia, goal_type,
    // target_value, realized_value, status, start_date/end_date).
    // --- Isolamento por empresa: só metas de uma empresa autorizada do RCA.
    let rcaUser = null
    try {
      rcaUser = e.app.findRecordById('users', rcaId)
    } catch (err) {
      rcaUser = null
    }
    if (!rcaUser) {
      return e.json(404, { error: 'RCA não encontrado no ERP', rca_id: rcaId })
    }
    let autorizadas = []
    const rcaEmpresaId = String(rcaUser.getString('empresa_id') || '')
    if (rcaEmpresaId !== '') autorizadas.push(rcaEmpresaId)
    try {
      const extras = rcaUser.get('empresas_ids') || []
      if (Array.isArray(extras)) {
        for (let i = 0; i < extras.length; i++) {
          const eid = String(extras[i] || '')
          if (eid !== '' && autorizadas.indexOf(eid) === -1) autorizadas.push(eid)
        }
      }
    } catch (err) {
      /* mantém apenas a empresa_id do RCA */
    }
    if (autorizadas.length === 0) {
      return e.json(403, { error: 'Vendedor sem empresa autorizada no ERP' })
    }
    const empresaQ = empresaQMeta
    if (empresaQ !== '' && autorizadas.indexOf(empresaQ) === -1) {
      return e.json(403, { error: 'Empresa não autorizada para este vendedor' })
    }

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
    // Metas só das empresas autorizadas (campo empresa é texto; em branco =
    // legado sem empresa → mantém, pertence ao vendedor).
    rows = rows.filter(function (m) {
      const emp = String(m.getString('empresa') || '')
      if (empresaQ !== '') return emp === '' || emp === empresaQ
      return emp === '' || autorizadas.indexOf(emp) !== -1
    })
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
    return e.json(200, {
      ok: true,
      fonte: 'sales_goals',
      total: metas.length,
      metas: metas,
      // Dias úteis do mês (corrente ou ?mes=YYYY-MM / ?periodo=YYYY-MM):
      // inteiro por empresa/filial pedida (ou a padrão do RCA). Seg-sex menos
      // feriados nacionais brasileiros (fixos + Páscoa/Carnaval/Corpus Christi
      // pelo algoritmo de Gauss). Não há coleção de feriados no banco.
      dias_uteis: diasUteis,
      mes_referencia: anoRef + '-' + (mesRef < 10 ? '0' + mesRef : String(mesRef)),
      empresa_id: empresaQ !== '' ? empresaQ : rcaEmpresaId,
      filial_id: filialQ,
    })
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

    // --- Isolamento por empresa (multitenancy): o cadastro entra SOMENTE numa
    // empresa autorizada do RCA (empresa_id informada ∈ empresas_ids, senão a
    // empresa padrão do RCA). Empresa fora da lista → 403.
    let rcaUser = null
    try {
      rcaUser = e.app.findRecordById('users', rcaId)
    } catch (err) {
      rcaUser = null
    }
    if (!rcaUser) {
      return e.json(404, { error: 'RCA não encontrado no ERP', rca_id: rcaId })
    }
    let autorizadas = []
    const rcaEmpresaId = String(rcaUser.getString('empresa_id') || '')
    if (rcaEmpresaId !== '') autorizadas.push(rcaEmpresaId)
    try {
      const extras = rcaUser.get('empresas_ids') || []
      if (Array.isArray(extras)) {
        for (let i = 0; i < extras.length; i++) {
          const eid = String(extras[i] || '')
          if (eid !== '' && autorizadas.indexOf(eid) === -1) autorizadas.push(eid)
        }
      }
    } catch (err) {
      /* mantém apenas a empresa_id do RCA */
    }
    if (autorizadas.length === 0) {
      return e.json(403, { error: 'Vendedor sem empresa autorizada no ERP' })
    }
    let empresaDestino = String(body.empresa_id || '')
    if (empresaDestino !== '') {
      if (autorizadas.indexOf(empresaDestino) === -1) {
        return e.json(403, { error: 'Empresa não autorizada para este vendedor' })
      }
    } else {
      empresaDestino = rcaEmpresaId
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
    rec.set('empresa_id', empresaDestino)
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
    const obsOriginal = String(body.observacoes || '')
    rec.set(
      'observacoes',
      isHomolog
        ? obsOriginal
          ? obsOriginal + ' (homologação)'
          : 'Cadastro via API AvatarFV (homologação)'
        : obsOriginal,
    )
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

    // --- Isolamento por empresa: rca_id é obrigatório e a fila devolve só
    // cadastros de empresas autorizadas do RCA.
    if (rcaId === '') {
      return e.json(400, { error: 'rca_id é obrigatório (empresas autorizadas do vendedor)' })
    }
    let rcaUser = null
    try {
      rcaUser = e.app.findRecordById('users', rcaId)
    } catch (err) {
      rcaUser = null
    }
    if (!rcaUser) {
      return e.json(404, { error: 'RCA não encontrado no ERP', rca_id: rcaId })
    }
    let autorizadas = []
    const rcaEmpresaId = String(rcaUser.getString('empresa_id') || '')
    if (rcaEmpresaId !== '') autorizadas.push(rcaEmpresaId)
    try {
      const extras = rcaUser.get('empresas_ids') || []
      if (Array.isArray(extras)) {
        for (let i = 0; i < extras.length; i++) {
          const eid = String(extras[i] || '')
          if (eid !== '' && autorizadas.indexOf(eid) === -1) autorizadas.push(eid)
        }
      }
    } catch (err) {
      /* mantém apenas a empresa_id do RCA */
    }
    if (autorizadas.length === 0) {
      return e.json(403, { error: 'Vendedor sem empresa autorizada no ERP' })
    }
    const empresaQ = String(q.empresa_id || '')
    if (empresaQ !== '' && autorizadas.indexOf(empresaQ) === -1) {
      return e.json(403, { error: 'Empresa não autorizada para este vendedor' })
    }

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
      // Só cadastros de empresas autorizadas do RCA (empresa_id texto; em
      // branco = legado → mantém, pertence ao RCA do filtro).
      const emp = String(r.getString('empresa_id') || '')
      if (empresaQ !== '') {
        if (emp !== '' && emp !== empresaQ) continue
      } else if (emp !== '' && autorizadas.indexOf(emp) === -1) {
        continue
      }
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
