// API de integração ERP ↔ AvatarFV (força de vendas) — /backend/v1/erp
//
// Server-to-server: o app AvatarFV chama o Huram com o header X-Avatar-Token,
// validado contra o secret AVATARFV_API_TOKEN ($os.getenv — nunca no código).
// Sem navegador no meio: sem CORS, sem sessão de usuário.
//
// Regras de plataforma respeitadas:
// - routerAdd com caminhos no padrão /backend/v1/erp/...
// - NENHUMA referência a funções/constantes de nível superior dentro dos
//   callbacks (Hook scoping error do JSVM): toda a lógica é embutida inline
//   (mesmo padrão de flex_api.js e focus_nfe_api.js).
// - Dado que ainda não existe no ERP (promoções, sugestões etc.) responde
//   lista vazia [] em vez de erro — o app continua funcionando.
// - POST /pedidos é idempotente por numero_pedido: reenvio não duplica.
//
// ISOLAMENTO POR EMPRESA (multitenancy): o usuário do Huram tem empresa_id
// (padrão) e empresas_ids (autorizadas). As rotas derivam as empresas do
// rca_id (users), aceitam empresa indicada no pedido só se estiver na lista
// e filtram clientes/pedidos por ela. Produtos são GLOBAIS (decisão do
// usuário) — nenhuma mudança neles.
//
// Rotas:
//   GET  /backend/v1/erp/produtos?busca=                  (globais)
//   GET  /backend/v1/erp/produtos/ordens-compra?empresa_id=
//   GET  /backend/v1/erp/clientes?empresa_id=&rca_id=     (filtrado por RCA+empresas)
//   GET  /backend/v1/erp/clientes/{id}/financeiro
//   GET  /backend/v1/erp/clientes/{id}/sugestoes
//   POST /backend/v1/erp/pedidos                          (empresa validada)
//   GET  /backend/v1/erp/pedidos/{numero}/status          (empresa validada)
//
// Mapeamento de coleções (schema real do Huram):
//   produtos            → products (code, ean, name, brand, main_supplier,
//                         unit, master_units_per_box, stock, commission,
//                         description_complementar)
//   preços por tabela   → price_tables (status='ativa', product_code, price,
//                         table_type, data_inicial/data_final)
//   ordens de compra    → purchase_orders (status em aberto, items json,
//                         delivery_forecast)
//   clientes            → partners (partner_type='cliente', rca_id, empresa_id,
//                         endereço, cidade, grupo/segmento, bloqueios)
//   títulos             → financial_receivables (client_id, status,
//                         data_vencimento, valor_original)
//   pedidos             → sales_orders (items json, integration_order_number,
//                         status, order_stage, faturamento_status, is_invoiced)
//   sugestões           → derivado de sales_orders anteriores do cliente
//   promoções           → SEM coleção dedicada no ERP hoje: retorna []
//
// TOKEN DUAL (produção + homologação): além do segredo AVATARFV_API_TOKEN,
// cada rota também aceita AVATARFV_API_TOKEN_HOMOLOG no mesmo header
// X-Avatar-Token — requisições de homologação logam '[avatarfv-erp][homolog]'
// e marcam a auditoria com '(homologação)'. Mesmo padrão repetido inline nos
// demais hooks ERP (avatarfv_api_v2, avatarfv_cadastros_actions, flex_saldo_api).

routerAdd(
  'GET',
  '/backend/v1/erp/produtos',
  (e) => {
    const token = $os.getenv('AVATARFV_API_TOKEN')
    const tokenHomolog = $os.getenv('AVATARFV_API_TOKEN_HOMOLOG')
    const got = String(e.requestInfo().headers['x_avatar_token'] || '')
    const isHomolog = tokenHomolog !== '' && got === tokenHomolog
    if ((token === '' && !isHomolog) || (got !== token && !isHomolog)) {
      return e.json(401, { error: 'Token inválido ou ausente (header X-Avatar-Token)' })
    }
    if (isHomolog) {
      console.log('[avatarfv-erp][homolog] GET /backend/v1/erp/produtos')
    }
    const q = e.requestInfo().query || {}
    const busca = String(q.busca || '')

    // Preços vigentes por tabela: apenas tabelas ativas
    let priceRows = []
    try {
      priceRows = e.app.findRecordsByFilter(
        'price_tables',
        "status = 'ativa' && active = true",
        '-updated',
        500,
        0,
      )
    } catch (err) {
      priceRows = []
    }
    // Comissão padrão por produto: FONTE EFETIVA é o campo 'commission' (text)
    // de products — price_tables NÃO tem commission_percent (leitura morta
    // removida; getString sobre campo inexistente retorna '' no JSVM).
    // Resposta mantida: comissao_pct = products.commission, null quando vazio.
    const comissaoMap = {}
    // map[product_code] = lista de preços
    const priceMap = {}
    for (const t of priceRows) {
      const pc = String(t.getString('product_code') || '')
      if (pc === '') continue
      if (!priceMap[pc]) {
        priceMap[pc] = []
      }
      priceMap[pc].push({
        tabela: t.getString('table_name') || '',
        tipo: t.getString('table_type') || '',
        preco: Number(t.getString('price') || 0),
        desconto_percent: Number(t.getString('discount_percent') || 0),
        preco_final: Number(t.getString('final_price') || 0),
        data_inicial: t.getString('data_inicial') || '',
        data_final: t.getString('data_final') || '',
      })
    }

    let filter = 'active = true'
    if (busca !== '') {
      filter =
        "active = true && (name ~ '" +
        busca.replace(/'/g, "''") +
        "' || code ~ '" +
        busca.replace(/'/g, "''") +
        "' || ean ~ '" +
        busca.replace(/'/g, "''") +
        "')"
    }
    let prods = []
    try {
      prods = e.app.findRecordsByFilter('products', filter, 'code', 500, 0)
    } catch (err) {
      prods = []
    }

    const result = []
    for (const p of prods) {
      const code = String(p.getString('code') || '')
      const comissao = p.getString('commission') || ''
      // Foto do produto: main_photo (principal) ou primeira de photos —
      // mesma URL usada pelo front (getProductPhotoUrl em src/services/products.ts).
      let fotoArquivo = String(p.getString('main_photo') || '')
      if (fotoArquivo === '') {
        let fotos = []
        try {
          fotos = p.get('photos') || []
        } catch (err) {
          fotos = []
        }
        if (Array.isArray(fotos) && fotos.length > 0) fotoArquivo = String(fotos[0] || '')
      }
      // URL absoluta: o AvatarFV roda em OUTRO backend e exibe a foto direto
      // no app — /api/files/... relativa não renderizaria lá. Host da request
      // (atrás do proxy é o domínio público do Huram) + caminho do arquivo,
      // mesmo padrão do getProductPhotoUrl do front.
      const host = String(e.requestInfo().headers['host'] || '')
      const base = host !== '' ? 'https://' + host : ''
      const fotoUrl =
        fotoArquivo === '' ? '' : base + '/api/files/products/' + p.id + '/' + fotoArquivo
      result.push({
        id: p.id,
        codigo_interno: code,
        ean: p.getString('ean') || '',
        descricao: p.getString('name') || '',
        marca: p.getString('brand') || '',
        fornecedor: p.getString('main_supplier') || '',
        unidade_venda: p.getString('unit') || '',
        quantidade_por_caixa: Number(p.getString('master_units_per_box') || 0),
        estoque_atual: p.getFloat('stock'),
        descricao_detalhada: p.getString('description_complementar') || '',
        comissao: comissao === '' ? null : Number(comissao),
        // Percentual de comissão do produto: FONTE EFETIVA é o campo
        // 'commission' (text) de products — price_tables não tem
        // commission_percent. null quando vazio. Comportamento inalterado.
        comissao_pct: comissao === '' ? null : Number(comissao),
        foto_url: fotoUrl,
        foto_arquivo: fotoArquivo,
        precos_por_tabela: priceMap[code] || [],
        lotes: [], // sem coleção de lotes por validade no schema atual
        promocoes: [], // sem coleção de promoções dedicada no ERP hoje
      })
    }
    return e.json(200, { ok: true, total: result.length, produtos: result })
  },
  (e) => {
    e.next()
  },
)

routerAdd(
  'GET',
  '/backend/v1/erp/produtos/ordens-compra',
  (e) => {
    const token = $os.getenv('AVATARFV_API_TOKEN')
    const tokenHomolog = $os.getenv('AVATARFV_API_TOKEN_HOMOLOG')
    const got = String(e.requestInfo().headers['x_avatar_token'] || '')
    const isHomolog = tokenHomolog !== '' && got === tokenHomolog
    if ((token === '' && !isHomolog) || (got !== token && !isHomolog)) {
      return e.json(401, { error: 'Token inválido ou ausente (header X-Avatar-Token)' })
    }
    if (isHomolog) {
      console.log('[avatarfv-erp][homolog] GET /backend/v1/erp/produtos/ordens-compra')
    }
    const q = e.requestInfo().query || {}
    const empresaId = String(q.empresa_id || '')
    const produtoId = String(q.produto_id || '')

    // Status "em aberto" nas purchase_orders do Huram
    const abertos = [
      'rascunho',
      'aguardando_aprovacao',
      'aprovado',
      'pendente',
      'emitido',
      'aberta',
      'aberto',
    ]
    let filter = ''
    for (let i = 0; i < abertos.length; i++) {
      filter += (i === 0 ? '' : ' || ') + "status = '" + abertos[i] + "'"
    }
    let orders = []
    try {
      orders = e.app.findRecordsByFilter('purchase_orders', '(' + filter + ')', '-created', 300, 0)
    } catch (err) {
      orders = []
    }

    const result = []
    for (const o of orders) {
      if (
        empresaId !== '' &&
        o.getString('empresa_id') !== '' &&
        o.getString('empresa_id') !== empresaId
      ) {
        continue
      }
      let items = []
      try {
        items = o.get('items') || []
      } catch (err) {
        items = []
      }
      if (!Array.isArray(items)) continue
      for (const it of items) {
        if (produtoId !== '' && String(it.product_id || '') !== produtoId) continue
        result.push({
          ordem_numero: o.getString('order_number') || '',
          produto_id: it.product_id || '',
          produto_codigo: it.product_code || '',
          produto_descricao: it.product_name || '',
          quantidade_comprada: Number(it.quantity || it.quantidade || 0),
          data_emissao: o.getString('created') || '',
          data_prevista_entrega: o.getString('delivery_forecast') || '',
          status: o.getString('status') || '',
          fornecedor: o.getString('supplier_name') || '',
        })
      }
    }
    return e.json(200, { ok: true, total: result.length, ordens_compra: result })
  },
  (e) => {
    e.next()
  },
)

routerAdd(
  'GET',
  '/backend/v1/erp/clientes',
  (e) => {
    const token = $os.getenv('AVATARFV_API_TOKEN')
    const tokenHomolog = $os.getenv('AVATARFV_API_TOKEN_HOMOLOG')
    const got = String(e.requestInfo().headers['x_avatar_token'] || '')
    const isHomolog = tokenHomolog !== '' && got === tokenHomolog
    if ((token === '' && !isHomolog) || (got !== token && !isHomolog)) {
      return e.json(401, { error: 'Token inválido ou ausente (header X-Avatar-Token)' })
    }
    if (isHomolog) {
      console.log('[avatarfv-erp][homolog] GET /backend/v1/erp/clientes')
    }
    const q = e.requestInfo().query || {}
    const rcaId = String(q.rca_id || '')
    const empresaId = String(q.empresa_id || '')
    if (rcaId === '') {
      return e.json(400, { error: 'rca_id é obrigatório (carteira por vendedor)' })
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
    // verdade): só restringe se estiver na lista autorizada; sem empresa
    // válida, filtra por TODAS as autorizadas do RCA.
    const partesEmp = []
    if (empresaId !== '' && autorizadas.indexOf(empresaId) !== -1) {
      partesEmp.push("empresa_id = '" + empresaId.replace(/'/g, "''") + "'")
    } else {
      for (let i = 0; i < autorizadas.length; i++) {
        partesEmp.push("empresa_id = '" + autorizadas[i].replace(/'/g, "''") + "'")
      }
    }
    let filter =
      "partner_type = 'cliente' && rca_id = '" +
      rcaId.replace(/'/g, "''") +
      "' && (" +
      partesEmp.join(' || ') +
      ')'
    let rows = []
    try {
      rows = e.app.findRecordsByFilter('partners', filter, 'name', 500, 0)
    } catch (err) {
      rows = []
    }

    const agora = new Date()
    const result = []
    for (const p of rows) {
      const bloqueado =
        p.getBool('blocked') ||
        p.getBool('financial_restriction') ||
        p.getBool('bloqueio_vendas_prazo')
      const restricoes = []
      if (p.getBool('financial_restriction') || p.getString('situacao_credito') !== '') {
        restricoes.push(p.getString('situacao_credito') || 'consulta')
      }
      if (p.getBool('bloqueio_vendas_prazo')) {
        restricoes.push('bloqueio_vendas_prazo')
      }
      // Dias sem comprar e positivado no mês: derivado dos pedidos do cliente
      let diasSemComprar = null
      let positivouMes = false
      try {
        const last = e.app.findFirstRecordByFilter(
          'sales_orders',
          "client_id = '" + p.id + "' && is_balance != true",
          '-created',
          1,
          0,
        )
        if (last) {
          const d = new Date(last.getString('created') || '')
          if (!isNaN(d.getTime())) {
            diasSemComprar = Math.floor((agora - d) / 86400000)
          }
        }
      } catch (err) {
        /* sem pedidos: mantém null */
      }
      try {
        const monthStart = new Date(agora.getFullYear(), agora.getMonth(), 1).toISOString()
        const pos = e.app.findFirstRecordByFilter(
          'sales_orders',
          "client_id = '" + p.id + "' && is_balance != true && created >= '" + monthStart + "'",
          '-created',
          1,
          0,
        )
        positivouMes = !!pos
      } catch (err) {
        positivouMes = false
      }
      // Última compra do cliente (semáforo de positivação): fonte escolhida =
      // pedidos FATURADOS (is_invoiced/faturamento_status='faturado'); sem
      // pedido faturado, cai para títulos PAGOS (financial_receivables).
      // Formato ISO YYYY-MM-DD; null se nunca comprou.
      let lastPurchase = null
      try {
        let ultPedido = null
        try {
          ultPedido = e.app.findFirstRecordByFilter(
            'sales_orders',
            "client_id = '" +
              p.id.replace(/'/g, "''") +
              "' && is_balance != true && (is_invoiced = true || faturamento_status = 'faturado')",
            '-created',
            1,
            0,
          )
        } catch (errF) {
          ultPedido = null
        }
        if (ultPedido) {
          const dP = new Date(ultPedido.getString('created') || '')
          if (!isNaN(dP.getTime())) {
            lastPurchase = dP.toISOString().slice(0, 10)
          }
        }
        if (lastPurchase === null) {
          let ultPago = null
          try {
            ultPago = e.app.findFirstRecordByFilter(
              'financial_receivables',
              "client_id = '" + p.id.replace(/'/g, "''") + "' && status = 'pago'",
              '-data_vencimento',
              1,
              0,
            )
          } catch (errT) {
            ultPago = null
          }
          if (ultPago) {
            const dT = new Date(ultPago.getString('data_vencimento') || '')
            if (!isNaN(dT.getTime())) {
              lastPurchase = dT.toISOString().slice(0, 10)
            }
          }
        }
      } catch (errLast) {
        lastPurchase = null
      }
      result.push({
        id: p.id,
        nome:
          p.getString('full_name') ||
          p.getString('company_name') ||
          p.getString('trade_name') ||
          '',
        cnpj: p.getString('cnpj') || p.getString('cpf') || '',
        endereco: p.getString('address') || '',
        cidade: p.getString('address_city') || '',
        grupo: p.getString('segmento') || p.getString('perfil_cliente') || '',
        observacao: p.getString('observations') || '',
        bloqueio_financeiro: bloqueado,
        restricoes: restricoes,
        dias_sem_comprar: diasSemComprar,
        positivou_mes_corrente: positivouMes,
        // Data ISO (YYYY-MM-DD) da última compra — fonte documentada no topo
        // da resposta (campo fonte_last_purchase).
        last_purchase: lastPurchase,
        rca_id: p.getString('rca_id') || '',
        rca_nome: p.getString('rca_nome') || '',
        empresa_id: p.getString('empresa_id') || '',
      })
    }
    return e.json(200, {
      ok: true,
      total: result.length,
      // Fonte usada no cálculo de last_purchase (documentação do contrato):
      // 1º pedidos FATURADOS em sales_orders; sem faturado, títulos PAGOS em
      // financial_receivables (data de pagamento/vencimento do título pago).
      fonte_last_purchase: 'sales_orders(faturado) → financial_receivables(pago)',
      clientes: result,
    })
  },
  (e) => {
    e.next()
  },
)

routerAdd(
  'GET',
  '/backend/v1/erp/clientes/{id}/financeiro',
  (e) => {
    const token = $os.getenv('AVATARFV_API_TOKEN')
    const tokenHomolog = $os.getenv('AVATARFV_API_TOKEN_HOMOLOG')
    const got = String(e.requestInfo().headers['x_avatar_token'] || '')
    const isHomolog = tokenHomolog !== '' && got === tokenHomolog
    if ((token === '' && !isHomolog) || (got !== token && !isHomolog)) {
      return e.json(401, { error: 'Token inválido ou ausente (header X-Avatar-Token)' })
    }
    if (isHomolog) {
      console.log('[avatarfv-erp][homolog] GET /backend/v1/erp/clientes/{id}/financeiro')
    }
    const clientId = String(e.request.pathValue('id') || '')

    // --- Isolamento por empresa: cliente de empresa fora da lista autorizada
    // do RCA responde 404 "não encontrado" (não revela existência nem dados).
    let cliente = null
    try {
      cliente = e.app.findRecordById('partners', clientId)
    } catch (err) {
      cliente = null
    }
    if (!cliente || String(cliente.getString('partner_type') || '') !== 'cliente') {
      return e.json(404, { error: 'Cliente não encontrado', id: clientId })
    }
    const rcaDoCliente = String(cliente.getString('rca_id') || '')
    if (rcaDoCliente === '') {
      return e.json(404, { error: 'Cliente não encontrado', id: clientId })
    }
    let rcaUserFin = null
    try {
      rcaUserFin = e.app.findRecordById('users', rcaDoCliente)
    } catch (err) {
      rcaUserFin = null
    }
    if (!rcaUserFin) {
      return e.json(404, { error: 'Cliente não encontrado', id: clientId })
    }
    let autorizadasFin = []
    const empPadraoFin = String(rcaUserFin.getString('empresa_id') || '')
    if (empPadraoFin !== '') autorizadasFin.push(empPadraoFin)
    try {
      const extrasFin = rcaUserFin.get('empresas_ids') || []
      if (Array.isArray(extrasFin)) {
        for (let i = 0; i < extrasFin.length; i++) {
          const eid = String(extrasFin[i] || '')
          if (eid !== '' && autorizadasFin.indexOf(eid) === -1) autorizadasFin.push(eid)
        }
      }
    } catch (err) {
      /* mantém apenas a empresa_id do RCA */
    }
    if (autorizadasFin.length === 0) {
      return e.json(404, { error: 'Cliente não encontrado', id: clientId })
    }
    const empCliente = String(cliente.getString('empresa_id') || '')
    if (empCliente !== '' && autorizadasFin.indexOf(empCliente) === -1) {
      return e.json(404, { error: 'Cliente não encontrado', id: clientId })
    }

    let rows = []
    try {
      rows = e.app.findRecordsByFilter(
        'financial_receivables',
        "client_id = '" + clientId.replace(/'/g, "''") + "'",
        '-data_vencimento',
        500,
        0,
      )
    } catch (err) {
      rows = []
    }

    const aVencer = []
    const vencidos = []
    const pagos = []
    const hoje = new Date().toISOString().slice(0, 10)
    let totalAVencer = 0
    let totalVencidos = 0
    let totalPagos = 0
    for (const t of rows) {
      const venc = t.getString('data_vencimento') || ''
      const valor = Number(t.getString('valor_original') || 0)
      const item = {
        titulo: t.getString('numero_titulo') || '',
        vencimento: venc,
        valor: valor,
        status: t.getString('status') || '',
        numero_pedido: t.getString('numero_pedido') || '',
      }
      const statusLower = item.status.toLowerCase()
      if (statusLower === 'pago' || statusLower === 'recebido' || statusLower === 'liquidado') {
        pagos.push(item)
        totalPagos += valor
      } else if (venc !== '' && venc < hoje) {
        vencidos.push(item)
        totalVencidos += valor
      } else {
        aVencer.push(item)
        totalAVencer += valor
      }
    }
    return e.json(200, {
      ok: true,
      a_vencer: aVencer,
      vencidos: vencidos,
      pagos: pagos,
      totalizador: {
        a_vencer: totalAVencer,
        vencidos: totalVencidos,
        pagos: totalPagos,
        geral: totalAVencer + totalVencidos + totalPagos,
      },
    })
  },
  (e) => {
    e.next()
  },
)

routerAdd(
  'GET',
  '/backend/v1/erp/clientes/{id}/sugestoes',
  (e) => {
    const token = $os.getenv('AVATARFV_API_TOKEN')
    const tokenHomolog = $os.getenv('AVATARFV_API_TOKEN_HOMOLOG')
    const got = String(e.requestInfo().headers['x_avatar_token'] || '')
    const isHomolog = tokenHomolog !== '' && got === tokenHomolog
    if ((token === '' && !isHomolog) || (got !== token && !isHomolog)) {
      return e.json(401, { error: 'Token inválido ou ausente (header X-Avatar-Token)' })
    }
    if (isHomolog) {
      console.log('[avatarfv-erp][homolog] GET /backend/v1/erp/clientes/{id}/sugestoes')
    }
    const clientId = String(e.request.pathValue('id') || '')

    // --- Isolamento por empresa: cliente de empresa fora da lista autorizada
    // do RCA responde 404 "não encontrado" (não revela existência nem dados).
    let clienteSug = null
    try {
      clienteSug = e.app.findRecordById('partners', clientId)
    } catch (err) {
      clienteSug = null
    }
    if (!clienteSug || String(clienteSug.getString('partner_type') || '') !== 'cliente') {
      return e.json(404, { error: 'Cliente não encontrado', id: clientId })
    }
    const rcaDoCliente = String(clienteSug.getString('rca_id') || '')
    if (rcaDoCliente === '') {
      return e.json(404, { error: 'Cliente não encontrado', id: clientId })
    }
    let rcaUserSug = null
    try {
      rcaUserSug = e.app.findRecordById('users', rcaDoCliente)
    } catch (err) {
      rcaUserSug = null
    }
    if (!rcaUserSug) {
      return e.json(404, { error: 'Cliente não encontrado', id: clientId })
    }
    let autorizadasSug = []
    const empPadraoSug = String(rcaUserSug.getString('empresa_id') || '')
    if (empPadraoSug !== '') autorizadasSug.push(empPadraoSug)
    try {
      const extrasSug = rcaUserSug.get('empresas_ids') || []
      if (Array.isArray(extrasSug)) {
        for (let i = 0; i < extrasSug.length; i++) {
          const eid = String(extrasSug[i] || '')
          if (eid !== '' && autorizadasSug.indexOf(eid) === -1) autorizadasSug.push(eid)
        }
      }
    } catch (err) {
      /* mantém apenas a empresa_id do RCA */
    }
    if (autorizadasSug.length === 0) {
      return e.json(404, { error: 'Cliente não encontrado', id: clientId })
    }
    const empCliente = String(clienteSug.getString('empresa_id') || '')
    if (empCliente !== '' && autorizadasSug.indexOf(empCliente) === -1) {
      return e.json(404, { error: 'Cliente não encontrado', id: clientId })
    }

    // Sugestões: itens mais comprados em pedidos anteriores do cliente
    let orders = []
    try {
      orders = e.app.findRecordsByFilter(
        'sales_orders',
        "client_id = '" + clientId.replace(/'/g, "''") + "' && is_balance != true",
        '-created',
        100,
        0,
      )
    } catch (err) {
      orders = []
    }
    const mapa = {}
    for (const o of orders) {
      let items = []
      try {
        items = o.get('items') || []
      } catch (err) {
        items = []
      }
      if (!Array.isArray(items)) continue
      for (const it of items) {
        const pid = String(it.product_id || it.produto_id || '')
        if (pid === '') continue
        if (!mapa[pid]) {
          mapa[pid] = {
            produto_id: pid,
            produto_codigo: String(it.product_code || it.produto_codigo || ''),
            descricao: String(it.product_name || it.descricao || ''),
            unidade: String(it.unit || it.unidade || ''),
            vezes_comprado: 0,
            quantidade_total: 0,
            ultimo_preco: Number(it.unit_price || it.preco || 0),
          }
        }
        mapa[pid].vezes_comprado += 1
        mapa[pid].quantidade_total += Number(it.quantity || it.quantidade || 0)
      }
    }
    const sugestoes = Object.values(mapa).sort((a, b) => b.vezes_comprado - a.vezes_comprado)
    return e.json(200, { ok: true, total: sugestoes.length, sugestoes: sugestoes })
  },
  (e) => {
    e.next()
  },
)

routerAdd(
  'POST',
  '/backend/v1/erp/pedidos',
  (e) => {
    const token = $os.getenv('AVATARFV_API_TOKEN')
    const tokenHomolog = $os.getenv('AVATARFV_API_TOKEN_HOMOLOG')
    const got = String(e.requestInfo().headers['x_avatar_token'] || '')
    const isHomolog = tokenHomolog !== '' && got === tokenHomolog
    if ((token === '' && !isHomolog) || (got !== token && !isHomolog)) {
      return e.json(401, { error: 'Token inválido ou ausente (header X-Avatar-Token)' })
    }
    if (isHomolog) {
      console.log('[avatarfv-erp][homolog] POST /backend/v1/erp/pedidos')
    }
    const body = e.requestInfo().body || {}
    const numeroPedido = String(body.numero_pedido || '')
    const clienteId = String(body.cliente_id || '')
    const clienteNome = String(body.cliente_nome || '')
    const rcaId = String(body.rca_id || '')
    const rcaNome = String(body.rca_nome || '')
    const empresaId = String(body.empresa_id || '')
    const filialId = String(body.filial_id || '')
    const condicao = String(body.condicao_pagamento || '')
    const forma = String(body.forma_pagamento || '')
    const observacoes = String(body.observacoes || '')
    const itens = body.itens || []
    let pendenteAnalise = false
    let restricaoMotivo = ''

    if (numeroPedido === '') {
      return e.json(400, { error: 'numero_pedido é obrigatório (idempotência)' })
    }
    if (clienteId === '') {
      return e.json(400, { error: 'cliente_id é obrigatório' })
    }
    if (!Array.isArray(itens) || itens.length === 0) {
      return e.json(400, { error: 'itens deve ser uma lista com pelo menos um item' })
    }

    // --- Isolamento por empresa: o pedido pertence a exatamente UMA empresa ---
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
    // Empresa indicada pelo app só vale se estiver na lista autorizada do
    // RCA; fora da lista = recusa. Sem indicação, grava com a empresa_id do
    // próprio RCA (nunca se replica nas outras empresas).
    if (empresaId !== '' && autorizadas.indexOf(empresaId) === -1) {
      return e.json(403, { error: 'Empresa não autorizada para este vendedor' })
    }
    const empresaFinal = empresaId !== '' ? empresaId : rcaEmpresaId
    if (empresaFinal === '') {
      return e.json(400, {
        error:
          'empresa_id não resolvida: vendedor sem empresa padrão e pedido sem empresa indicada',
      })
    }
    // --- Controle de desconto comercial (regra especial Gran Romano) ---
    // Vale SÓ para as 3 empresas Gran Romano. Para cada item compara o
    // desconto percentual informado com o limite do sistema (system_parameters,
    // módulo Vendas, key max_discount). Sem a flag pode_desconto_acima e com
    // desconto acima do limite: 422 e NADA é gravado. Com a flag: grava o
    // pedido pendente de análise comercial (status Aguardando Aprovação).
    const GR_EMPRESAS = ['t4wx2m5n5jucy9z', 'y44jlxfap2sdcyq', '0gaubzi9jasu4ci']
    const isGranRomano = GR_EMPRESAS.indexOf(empresaFinal) !== -1
    if (isGranRomano && Array.isArray(itens) && itens.length > 0) {
      // Limite default: system_parameters (módulo Vendas, key max_discount).
      let limiteDesconto = 0
      try {
        const sysParam = e.app.findFirstRecordByFilter(
          'system_parameters',
          "module = 'Vendas' && key = 'max_discount'",
        )
        if (sysParam) {
          limiteDesconto = sysParam.getFloat('value')
        }
      } catch (err) {
        limiteDesconto = 0
      }
      if (isNaN(limiteDesconto) || limiteDesconto <= 0) limiteDesconto = 5

      const podeAcima = rcaUser.getBool('pode_desconto_acima')
      const itensEstourados = []
      for (let i = 0; i < itens.length; i++) {
        const it = itens[i] || {}
        const descontoPct = Number(it.desconto_percent || it.desconto_percentual || 0)
        const precoTabela = Number(it.preco_tabela || it.preco_unitario || it.unit_price || 0)
        const precoInformado = Number(it.preco || it.preco_unitario || it.unit_price || 0)
        let descontoCalculado = descontoPct
        if (descontoCalculado <= 0 && precoTabela > 0 && precoInformado < precoTabela) {
          descontoCalculado = ((precoTabela - precoInformado) / precoTabela) * 100
        }
        descontoCalculado = Math.round(descontoCalculado * 100) / 100
        if (descontoCalculado > limiteDesconto) {
          itensEstourados.push({
            item: i + 1,
            produto: String(it.descricao || it.product_name || it.produto_id || ''),
            desconto: descontoCalculado,
            limite: limiteDesconto,
          })
        }
      }

      if (itensEstourados.length > 0) {
        if (!podeAcima) {
          // Sem a marca: recusa o pedido inteiro, NADA é gravado.
          return e.json(422, {
            error:
              'Desconto acima do limite permitido (' +
              limiteDesconto +
              '%) para o usuário. Pedido recusado. Solicite liberação comercial ao gestor.',
            detalhes: itensEstourados,
          })
        }
        // Com a marca: grava pendente de análise comercial.
        pendenteAnalise = true
        restricaoMotivo =
          'Pendente de análise comercial (desconto acima do permitido): ' +
          itensEstourados
            .map(function (d) {
              return d.produto + ' (' + d.desconto + '%)'
            })
            .join(', ')
      }
    }

    // --- REDES DE CLIENTES: tabela de preço exclusiva de rede ---
    // Tabela com price_tables.network_id preenchido só vale para clientes
    // daquela rede (partners.network_id — direto ou via client_networks).
    // Tabela de outra rede: 422 e NADA é gravado. Tabela global (network_id
    // vazio) ou da própria rede do cliente: segue o fluxo normal. O id da
    // tabela chega no body (price_table_id / tabela_preco_id / tabela_id);
    // se não vier, nada a validar aqui.
    let tabelaPrecoId = String(
      body.price_table_id || body.tabela_preco_id || body.tabela_id || '',
    ).trim()
    if (tabelaPrecoId !== '' && clienteId !== '') {
      let tabelaPreco = null
      try {
        tabelaPreco = e.app.findRecordById('price_tables', tabelaPrecoId)
      } catch (errTab) {
        tabelaPreco = null
      }
      if (tabelaPreco) {
        const redeTabela = String(tabelaPreco.getString('network_id') || '').trim()
        if (redeTabela !== '') {
          let redeCliente = ''
          try {
            redeCliente = String(
              e.app.findRecordById('partners', clienteId).getString('network_id') || '',
            ).trim()
          } catch (errCli) {
            redeCliente = ''
          }
          // Cobre também clientes sem vínculo direto que pertencem à rede
          // (client_networks): mesmo network_id em qualquer caminho valida.
          if (redeCliente === '') {
            try {
              const naRede = e.app.findFirstRecordByFilter(
                'client_networks',
                "partner_ids ?= '" + clienteId.replace(/'/g, "''") + "'",
              )
              if (naRede && String(naRede.id) === redeTabela) redeCliente = redeTabela
            } catch (errRede2) {
              /* sem vínculo na coleção de redes */
            }
          }
          if (redeCliente !== redeTabela) {
            return e.json(422, {
              error:
                'Tabela de preço exclusiva de outra rede de clientes. O cliente ' +
                (clienteNome !== '' ? clienteNome : clienteId) +
                ' não pertence à rede dessa tabela; pedido recusado, nada gravado. Use a tabela de preço do cliente ou uma tabela global.',
            })
          }
        }
      }
    }

    // --- Regra FLEX (limite % por item configurável POR EMPRESA, vale para as
    // empresas Gran Romano) ---
    // Nem pra cima nem pra baixo: |flex| <= limite% do valor do item, lido de
    // empresas.flex_percent_limite (fallback 10 quando não configurado).
    // Acima do limite: 422 e NADA é gravado. Dentro do limite com FLEX
    // aplicado: grava pendente de análise comercial (Liberações Comerciais,
    // tipo 'flex') e registra a movimentação de FLEX para o saldo bater
    // entre Huram e Avatar FV (mesma lógica do POST /flex-movimento).
    let flexGastoTotal = 0
    if (isGranRomano && Array.isArray(itens) && itens.length > 0) {
      let flexLimitePercent = 10
      try {
        const empFlex = e.app.findRecordById('empresas', empresaFinal)
        const limiteRawFlex = empFlex.getFloat('flex_percent_limite')
        if (limiteRawFlex > 0) flexLimitePercent = limiteRawFlex
      } catch (errFlexEmp) {
        flexLimitePercent = 10
      }
      const fatorFlex = flexLimitePercent / 100
      const itensFlexEstourados = []
      for (let i = 0; i < itens.length; i++) {
        const it = itens[i] || {}
        let rawFlex = Number(it.flex_valor)
        if (isNaN(rawFlex)) rawFlex = Number(it.valor_flex)
        if (isNaN(rawFlex)) rawFlex = Number(it.flex)
        if (isNaN(rawFlex)) rawFlex = Number(it.flex_aplicado)
        if (isNaN(rawFlex) || rawFlex === 0) continue
        const qtdFlex = Number(it.quantidade || it.quantity || 0)
        const precoFlex = Number(it.preco || it.preco_unitario || it.unit_price || 0)
        const valorItemFlex = qtdFlex * precoFlex
        const absFlex = Math.abs(rawFlex)
        const limiteFlex = Math.round(valorItemFlex * fatorFlex * 100) / 100
        if (absFlex > limiteFlex + 0.009) {
          itensFlexEstourados.push({
            item: i + 1,
            produto: String(it.descricao || it.product_name || it.produto_id || ''),
            flex: rawFlex,
            valor_item: Math.round(valorItemFlex * 100) / 100,
            limite_permitido: limiteFlex,
          })
        } else {
          flexGastoTotal += absFlex
        }
      }
      if (itensFlexEstourados.length > 0) {
        return e.json(422, {
          error:
            'FLEX acima do limite de ' +
            flexLimitePercent +
            '% do valor do item. Pedido recusado, nada gravado. Ajuste o FLEX dos itens (pra cima ou pra baixo) dentro de ' +
            flexLimitePercent +
            '%.',
          detalhes: itensFlexEstourados,
        })
      }
      if (flexGastoTotal > 0.009) {
        pendenteAnalise = true
        restricaoMotivo =
          'Pendente de análise comercial (FLEX aplicado nos itens): total de R$ ' +
          flexGastoTotal.toFixed(2) +
          ' (limite de ' +
          flexLimitePercent +
          '% por item respeitado).'
      }
    }

    // Cliente do pedido também tem de ser de empresa autorizada do RCA —
    // pedido não pode se espalhar para empresa fora da lista do vendedor.
    let clientePedido = null
    try {
      clientePedido = e.app.findRecordById('partners', clienteId)
    } catch (err) {
      clientePedido = null
    }
    if (clientePedido) {
      const empClientePedido = String(clientePedido.getString('empresa_id') || '')
      if (empClientePedido !== '' && autorizadas.indexOf(empClientePedido) === -1) {
        return e.json(403, { error: 'Empresa não autorizada para este vendedor' })
      }
    }

    // --- Regra da bonificação (espelha src/lib/bonificacao-rules.ts) ---
    // Todo pedido de bonificação exige um pedido de venda vinculado
    // (bonificacao_pedido_venda): existente, não cancelado, do MESMO cliente
    // ou de cliente da MESMA rede (partners.network_id) e digitado no MESMO
    // DIA. Inválido: 422 e NADA é gravado. Válido: grava com
    // bonificacao_vinculo_validado=true e pendente de análise comercial.
    let ehBonificacao = false
    let bonifPedidoVenda = ''
    try {
      const opType = String(body.operation_type || '')
        .trim()
        .toLowerCase()
      const canal = String(body.sales_channel || '')
        .trim()
        .toLowerCase()
      const obsLower = observacoes.toLowerCase()
      const itensStr = JSON.stringify(itens || []).toLowerCase()
      if (
        opType === 'bonificacao' ||
        canal === 'bonificacao' ||
        obsLower.indexOf('bonifica') !== -1 ||
        itensStr.indexOf('bonifica') !== -1
      ) {
        ehBonificacao = true
      }
    } catch (errB) {
      ehBonificacao = false
    }
    if (ehBonificacao) {
      bonifPedidoVenda = String(
        body.bonificacao_pedido_venda || body.pedido_venda_vinculado || '',
      ).trim()
      if (bonifPedidoVenda === '') {
        return e.json(422, {
          error:
            'Bonificação exige o número do pedido de venda vinculado (bonificacao_pedido_venda). Informe a venda do mesmo cliente/rede digitada hoje.',
        })
      }
      let venda = null
      try {
        venda = e.app.findFirstRecordByFilter(
          'sales_orders',
          "integration_order_number = '" +
            bonifPedidoVenda.replace(/'/g, "''") +
            "' || order_number = '" +
            bonifPedidoVenda.replace(/'/g, "''") +
            "'",
        )
      } catch (errV) {
        venda = null
      }
      if (!venda || String(venda.getString('status') || '').toLowerCase() === 'cancelado') {
        return e.json(422, {
          error:
            'Pedido de venda nº ' +
            bonifPedidoVenda +
            ' não localizado ou cancelado. A bonificação não pode ser gravada sem um pedido de venda válido.',
        })
      }
      // Mesmo dia (YYYY-MM-DD comparado em UTC, formato comum das datas PocketBase)
      const diaKey = function (v) {
        const s = String(v || '')
        return s.length >= 10 ? s.slice(0, 10) : ''
      }
      const dataVenda =
        diaKey(venda.getString('order_date')) ||
        diaKey(venda.getString('created')) ||
        diaKey(venda.getString('updated'))
      const hoje = new Date().toISOString().slice(0, 10)
      if (dataVenda === '' || dataVenda !== hoje) {
        return e.json(422, {
          error:
            'Pedido de venda nº ' +
            bonifPedidoVenda +
            ' não foi digitado no mesmo dia da bonificação. Regra: a venda deve ter sido emitida hoje.',
        })
      }
      // Mesmo cliente ou cliente da MESMA rede (partners.network_id).
      let vendaClienteId = String(venda.getString('client_id') || '')
      let mesmoClienteOuRede = vendaClienteId === clienteId
      if (!mesmoClienteOuRede && vendaClienteId !== '' && clienteId !== '') {
        try {
          const redeBonif =
            e.app.findRecordById('partners', clienteId).getString('network_id') || ''
          const redeVenda =
            e.app.findRecordById('partners', vendaClienteId).getString('network_id') || ''
          if (redeBonif !== '' && redeBonif === redeVenda) mesmoClienteOuRede = true
        } catch (errRede) {
          mesmoClienteOuRede = false
        }
      }
      if (!mesmoClienteOuRede) {
        return e.json(422, {
          error:
            'Pedido de venda nº ' +
            bonifPedidoVenda +
            ' pertence a outro cliente/rede. A bonificação exige venda para o mesmo cliente ou cliente da mesma rede.',
        })
      }
    }

    // Idempotência: reenvio com o mesmo numero_pedido (integration_order_number)
    // não duplica — responde o pedido existente com o status atual.
    let existing = null
    try {
      existing = e.app.findFirstRecordByFilter(
        'sales_orders',
        "integration_order_number = '" + numeroPedido.replace(/'/g, "''") + "'",
      )
    } catch (err) {
      existing = null
    }
    if (existing) {
      return e.json(200, {
        ok: true,
        idempotent: true,
        numero_pedido: existing.getString('order_number') || numeroPedido,
        integration_order_number: existing.getString('integration_order_number') || '',
        status: existing.getString('status') || '',
        order_stage: existing.getString('order_stage') || '',
        order_id: existing.id,
      })
    }

    let total = 0
    for (const it of itens) {
      const qtd = Number(it.quantidade || it.quantity || 0)
      const preco = Number(it.preco || it.preco_unitario || it.unit_price || 0)
      total += qtd * preco
    }

    const col = e.app.findCollectionByNameOrId('sales_orders')
    const rec = new Record(col)
    rec.set('order_number', numeroPedido)
    rec.set('integration_order_number', numeroPedido)
    rec.set('status', 'aberto')
    rec.set('order_stage', 'cotacao')
    rec.set('client_id', clienteId)
    rec.set('client_name', clienteNome)
    rec.set('rca_id', rcaId)
    rec.set('rca_name', rcaNome)
    rec.set('salesperson_id', rcaId)
    rec.set('salesperson_name', rcaNome)
    rec.set('empresa_id', empresaFinal)
    rec.set('filial_id', filialId)
    rec.set('company', empresaFinal)
    rec.set('branch', filialId)
    rec.set('payment_condition', condicao)
    rec.set('payment_method', forma)
    rec.set('internal_notes', observacoes)
    rec.set('items', itens)
    rec.set('total_value', String(total))
    rec.set('sales_channel', 'avatarfv')
    rec.set('operation_type', 'pedido_fv')
    if (ehBonificacao) {
      // Vínculo validado acima (venda real, mesmo cliente/rede, mesmo dia):
      // grava a bonificação já pendente de análise comercial.
      rec.set('bonificacao_pedido_venda', bonifPedidoVenda)
      rec.set(
        'bonificacao_vinculo_validado',
        'venda ' +
          bonifPedidoVenda +
          ' (cliente/rede e mesmo dia validados em ' +
          new Date().toISOString().slice(0, 10) +
          ')',
      )
      rec.set('operation_type', 'bonificacao')
      pendenteAnalise = true
      restricaoMotivo =
        'Pendente de análise comercial (bonificação): vínculo com pedido de venda nº ' +
        bonifPedidoVenda +
        ' validado (mesmo cliente/rede, mesmo dia).'
    }
    if (pendenteAnalise) {
      rec.set('restricao_comercial', 'pendente_analise')
      rec.set('restricao_motivo', restricaoMotivo)
      rec.set('status', 'Aguardando Aprovação')
      rec.set('order_stage', 'cotacao')
    }
    rec.set('history', [
      {
        acao: 'pedido_recebido_avatarfv',
        data: new Date().toISOString(),
        detalhe: 'Pedido criado pela integração AvatarFV',
      },
    ])
    try {
      e.app.save(rec)
    } catch (err) {
      return e.json(500, { error: 'Falha ao gravar o pedido no ERP: ' + (err.message || err) })
    }

    // Sincroniza o saldo FLEX (mesma lógica do POST /flex-movimento): cria a
    // conta do RCA se não existir, baixa o balance e grava o movimento em
    // flex_movements — saldos consistentes entre Huram e Avatar FV. Sem saldo
    // suficiente: movimento fica 'saldo_insuficiente' e o balance não fica
    // negativo; a pendência comercial do pedido permanece.
    let flexMovimentoId = ''
    if (flexGastoTotal > 0.009) {
      try {
        e.app.runInTransaction(function (tx) {
          let acc = null
          try {
            acc = tx.findFirstRecordByFilter(
              'flex_accounts',
              "empresa_id = '" +
                empresaFinal +
                "' && filial_id = '" +
                filialId +
                "' && rca_id = '" +
                rcaId +
                "'",
            )
          } catch (errAcc) {
            acc = null
          }
          if (!acc) {
            acc = new Record(tx.findCollectionByNameOrId('flex_accounts'))
            acc.set('empresa_id', empresaFinal)
            acc.set('filial_id', filialId)
            acc.set('rca_id', rcaId)
            acc.set('balance', 0)
            acc.set('reserved', 0)
            tx.save(acc)
          }
          const balanceBefore = acc.getFloat('balance')
          const reservedBefore = acc.getFloat('reserved')
          const disponivel = balanceBefore - reservedBefore
          let movStatus = 'efetivado'
          let balanceAfter = balanceBefore
          if (flexGastoTotal > disponivel + 0.009) {
            movStatus = 'saldo_insuficiente'
          } else {
            balanceAfter = balanceBefore - flexGastoTotal
            acc.set('balance', balanceAfter)
            tx.save(acc)
          }
          const mv = new Record(tx.findCollectionByNameOrId('flex_movements'))
          mv.set('type', 'flex_gasto')
          mv.set('status', movStatus)
          mv.set('external_id', 'flex-pedido-' + numeroPedido)
          mv.set('empresa_id', empresaFinal)
          mv.set('filial_id', filialId)
          mv.set('rca_id', rcaId)
          mv.set('rca_name', rcaNome)
          mv.set('cliente_id', clienteId)
          mv.set('cliente_name', clienteNome)
          mv.set('valor_flex', flexGastoTotal)
          mv.set('pedido_fv', numeroPedido)
          mv.set('pedido_huram', rec.id)
          mv.set('integration_status', 'concluida')
          mv.set('reason', restricaoMotivo || 'FLEX aplicado no pedido (Avatar FV)')
          mv.set('balance_before', balanceBefore)
          mv.set('balance_after', balanceAfter)
          mv.set('reserved_before', reservedBefore)
          mv.set('reserved_after', reservedBefore)
          mv.set('created_by', 'avatar-fv')
          tx.save(mv)
          flexMovimentoId = mv.id
        })
      } catch (errFlex) {
        // Movimento de FLEX não bloqueia o pedido já gravado; queda registrada
        // no histórico do pedido para conciliação.
      }
    }
    if (flexMovimentoId === '' && flexGastoTotal > 0.009) {
      try {
        const hist = rec.get('history') || []
        if (Array.isArray(hist)) {
          hist.push({
            acao: 'flex_movimento_falhou',
            data: new Date().toISOString(),
            detalhe:
              'FLEX de R$ ' +
              flexGastoTotal.toFixed(2) +
              ' aplicado no pedido, mas a movimentação de saldo não foi registrada.',
          })
          rec.set('history', hist)
          e.app.save(rec)
        }
      } catch (errHist) {
        /* mantém o pedido como está */
      }
    }
    return e.json(201, {
      ok: true,
      numero_pedido: rec.getString('order_number'),
      integration_order_number: rec.getString('integration_order_number'),
      status: rec.getString('status'),
      order_stage: rec.getString('order_stage'),
      restricao_comercial: rec.getString('restricao_comercial') || '',
      restricao_motivo: rec.getString('restricao_motivo') || '',
      operation_type: rec.getString('operation_type') || '',
      bonificacao_pedido_venda: rec.getString('bonificacao_pedido_venda') || '',
      bonificacao_vinculo_validado: rec.getString('bonificacao_vinculo_validado') || '',
      order_id: rec.id,
      flex_total: Math.round(flexGastoTotal * 100) / 100,
      flex_movement_id: flexMovimentoId,
    })
  },
  (e) => {
    e.next()
  },
)

routerAdd(
  'GET',
  '/backend/v1/erp/pedidos/{numero}/status',
  (e) => {
    const token = $os.getenv('AVATARFV_API_TOKEN')
    const tokenHomolog = $os.getenv('AVATARFV_API_TOKEN_HOMOLOG')
    const got = String(e.requestInfo().headers['x_avatar_token'] || '')
    const isHomolog = tokenHomolog !== '' && got === tokenHomolog
    if ((token === '' && !isHomolog) || (got !== token && !isHomolog)) {
      return e.json(401, { error: 'Token inválido ou ausente (header X-Avatar-Token)' })
    }
    if (isHomolog) {
      console.log('[avatarfv-erp][homolog] GET /backend/v1/erp/pedidos/{numero}/status')
    }
    const numero = String(e.request.pathValue('numero') || '')

    let order = null
    try {
      order = e.app.findFirstRecordByFilter(
        'sales_orders',
        "integration_order_number = '" +
          numero.replace(/'/g, "''") +
          "' || order_number = '" +
          numero.replace(/'/g, "''") +
          "'",
      )
    } catch (err) {
      order = null
    }
    if (!order) {
      return e.json(404, { error: 'Pedido não encontrado no ERP', numero: numero })
    }

    // --- Isolamento por empresa: só devolve o status se o pedido pertencer
    // a uma empresa autorizada do RCA dono do pedido. Empresa fora da lista
    // = 404 (não revela a existência do pedido).
    const pedidoRcaId = String(order.getString('rca_id') || '')
    const pedidoEmpresaId = String(order.getString('empresa_id') || '')
    if (pedidoRcaId !== '' && pedidoEmpresaId !== '') {
      let rcaUser = null
      try {
        rcaUser = e.app.findRecordById('users', pedidoRcaId)
      } catch (err) {
        rcaUser = null
      }
      if (rcaUser) {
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
        if (autorizadas.length > 0 && autorizadas.indexOf(pedidoEmpresaId) === -1) {
          return e.json(404, { error: 'Pedido não encontrado no ERP', numero: numero })
        }
      }
    }

    // Em cotação / faturado / rejeitado, mapeado dos campos reais do ERP
    const stage = order.getString('order_stage') || ''
    const status = order.getString('status') || ''
    const isRejected = status.toLowerCase() === 'rejeitado' || status.toLowerCase() === 'cancelado'
    const isInvoiced =
      order.getBool('is_invoiced') || (order.getString('faturamento_status') || '') === 'faturado'
    let situacaoApp = 'em_cotacao'
    if (isRejected) {
      situacaoApp = 'rejeitado'
    } else if (isInvoiced) {
      situacaoApp = 'faturado'
    }
    return e.json(200, {
      ok: true,
      numero_pedido: numero,
      order_id: order.id,
      status_erp: status,
      order_stage: stage,
      faturamento_status: order.getString('faturamento_status') || '',
      situacao_app: situacaoApp,
      nfe_numero: order.getString('nfe_numero') || '',
      nfe_chave_acesso: order.getString('nfe_chave_acesso') || '',
      atualizado_em: order.getString('updated') || '',
    })
  },
  (e) => {
    e.next()
  },
)
