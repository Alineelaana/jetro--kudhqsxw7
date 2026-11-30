// Ações do Comercial no Huram sobre os cadastros vindos do Avatar FV
// (coleção avatar_cadastros). Mesmo contrato das demais rotas da integração:
// header X-Avatar-Token contra o secret AVATARFV_API_TOKEN ($os.getenv),
// toda a lógica INLINE no callback do routerAdd (Hook scoping error do JSVM),
// resposta sempre JSON.
//
// Rotas deste arquivo:
//   POST /backend/v1/erp/cadastros/{id}/aprovar  → cria o parceiro em partners
//   POST /backend/v1/erp/cadastros/{id}/recusar  → marca recusado com motivo
//
// Aprovação IDEMPOTENTE: se o cadastro já está aprovado, reprocessar apenas
// devolve o parceiro existente (partner_id) — nunca duplica.
// Código oficial numérico de 4 dígitos vem da sequência única "clientes"
// da coleção numerations (mesmo padrão do fluxo interno de clientes).

routerAdd(
  'POST',
  '/backend/v1/erp/cadastros/{id}/aprovar',
  (e) => {
    const token = $os.getenv('AVATARFV_API_TOKEN')
    const tokenHomolog = $os.getenv('AVATARFV_API_TOKEN_HOMOLOG')
    const got = String(e.requestInfo().headers['x_avatar_token'] || '')
    const isHomolog = tokenHomolog !== '' && got === tokenHomolog
    if ((token === '' && !isHomolog) || (got !== token && !isHomolog)) {
      return e.json(401, { error: 'Token inválido ou ausente (header X-Avatar-Token)' })
    }
    if (isHomolog) {
      console.log('[avatarfv-erp][homolog] POST /backend/v1/erp/cadastros/{id}/aprovar')
    }
    const cadastroId = String(e.request.pathValue('id') || '')
    const body = e.requestInfo().body || {}

    let cad = null
    try {
      cad = e.app.findRecordById('avatar_cadastros', cadastroId)
    } catch (err) {
      cad = null
    }
    if (!cad) {
      return e.json(404, { error: 'Cadastro não encontrado', id: cadastroId })
    }

    const statusAtual = String(cad.getString('status') || '')
    if (statusAtual === 'aprovado') {
      // Idempotência: reprocessar não duplica parceiro.
      return e.json(200, {
        ok: true,
        idempotent: true,
        cadastro_id: cad.id,
        status: 'aprovado',
        partner_id: cad.getString('partner_id') || '',
        codigo_oficial: cad.getString('codigo_oficial') || '',
        mensagem: 'Cadastro já aprovado anteriormente — parceiro existente devolvido.',
      })
    }
    if (statusAtual === 'recusado') {
      return e.json(400, {
        error: 'Cadastro recusado não pode ser aprovado — solicite um novo cadastro ao RCA.',
      })
    }

    const empresaId = String(body.empresa_id || cad.getString('empresa_id') || '')
    if (empresaId === '') {
      return e.json(400, {
        error:
          'empresa_id é obrigatório para aprovar (de qual empresa do grupo o cliente passa a ser)',
      })
    }
    const rcaId = String(body.rca_id || cad.getString('rca_id') || '')

    // --- Isolamento por empresa (multitenancy): a empresa do cadastro tem de
    // estar nas empresas autorizadas do RCA (users: empresa_id = padrão,
    // empresas_ids = autorizadas). Divergência → 403, sem alterar o registro.
    if (rcaId !== '') {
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
      if (autorizadas.indexOf(empresaId) === -1) {
        return e.json(403, { error: 'Empresa não autorizada para este vendedor' })
      }
    }

    // Idempotência reforçada: se já existe parceiro com o mesmo documento na
    // empresa, vincula em vez de duplicar.
    const doc = String(cad.getString('cnpj_cpf') || '')
    if (doc !== '') {
      let dup = null
      try {
        dup = e.app.findFirstRecordByFilter(
          'partners',
          "cnpj = '" +
            doc.replace(/'/g, "''") +
            "' && empresa_id = '" +
            empresaId.replace(/'/g, "''") +
            "'",
        )
      } catch (err) {
        dup = null
      }
      if (dup) {
        cad.set('status', 'aprovado')
        cad.set('partner_id', dup.id)
        cad.set('codigo_oficial', dup.getString('codigo_oficial') || '')
        try {
          e.app.save(cad)
        } catch (err) {
          return e.json(500, { error: 'Falha ao atualizar o cadastro: ' + (err.message || err) })
        }
        return e.json(200, {
          ok: true,
          idempotent: true,
          cadastro_id: cad.id,
          status: 'aprovado',
          partner_id: dup.id,
          codigo_oficial: dup.getString('codigo_oficial') || '',
          mensagem: 'Cliente já existia no ERP com este documento — cadastro vinculado a ele.',
        })
      }
    }

    // Código oficial numérico de 4 dígitos: sequência única "clientes" na
    // coleção numerations (document_type='clientes', campo next_number,
    // digit_count=4 — mesmo padrão do fluxo interno do ERP).
    let codigoOficial = ''
    try {
      let contador = null
      try {
        contador = e.app.findFirstRecordByFilter('numerations', "document_type = 'clientes'")
      } catch (err) {
        contador = null
      }
      let proximo = 0
      if (contador) {
        proximo = contador.getInt('next_number') || 0
      }
      // Reposiciona pelo maior codigo_oficial já gravado (defesa contra lacunas)
      try {
        const tops = e.app.findRecordsByFilter(
          'partners',
          "codigo_oficial != ''",
          '-codigo_oficial',
          1,
          0,
        )
        if (tops.length > 0) {
          const topNum = parseInt(String(tops[0].getString('codigo_oficial') || '0'), 10)
          if (!isNaN(topNum) && topNum >= proximo) proximo = topNum + 1
        }
      } catch (err) {
        /* sem parceiros ainda: mantém o contador */
      }
      if (proximo > 0) {
        if (contador) {
          contador.set('next_number', proximo + 1)
          e.app.save(contador)
        } else {
          const numCol = e.app.findCollectionByNameOrId('numerations')
          const numRec = new Record(numCol)
          numRec.set('document_type', 'clientes')
          numRec.set('next_number', proximo + 1)
          numRec.set('digit_count', 4)
          numRec.set('active', true)
          numRec.set('annual_reset', false)
          e.app.save(numRec)
        }
        codigoOficial = String(proximo).padStart(4, '0')
      }
    } catch (err) {
      // Sem numerations utilizável: não bloqueia a aprovação, código vazio.
      codigoOficial = ''
    }

    const tipoDoc = String(cad.getString('tipo_documento') || 'cnpj')
    const isPJ = tipoDoc.toLowerCase() === 'cnpj'
    const col = e.app.findCollectionByNameOrId('partners')
    const rec = new Record(col)
    rec.set('partner_type', 'cliente')
    rec.set('person_type', isPJ ? 'PJ' : 'PF')
    rec.set('active', true)
    rec.set('blocked', false)
    if (isPJ) {
      rec.set('company_name', cad.getString('razao_social') || '')
      rec.set('trade_name', cad.getString('nome_fantasia') || '')
      rec.set('cnpj', doc)
      rec.set('state_registration', cad.getString('ie') || '')
    } else {
      rec.set('full_name', cad.getString('razao_social') || '')
      rec.set('cpf', doc)
    }
    rec.set('email', cad.getString('email') || '')
    rec.set('phone', cad.getString('telefone') || '')
    rec.set('address', cad.getString('endereco') || '')
    rec.set('address_number', cad.getString('numero') || '')
    rec.set('address_district', cad.getString('bairro') || '')
    rec.set('address_city', cad.getString('cidade') || '')
    rec.set('address_state', cad.getString('uf') || '')
    rec.set('cep', cad.getString('cep') || '')
    rec.set('observations', cad.getString('observacoes') || '')
    rec.set('client_id', empresaId)
    rec.set('empresa_id', empresaId)
    rec.set('filial_id', String(cad.getString('filial_id') || ''))
    rec.set('rca_id', rcaId)
    rec.set('rca_nome', cad.getString('rca_nome') || '')
    rec.set('codigo_oficial', codigoOficial)
    rec.set('solicitacao_origem_id', cad.id)
    rec.set('cliente', true)
    rec.set('canal_comercial', 'avatarfv')
    rec.set('history', [
      {
        acao: 'cadastro_aprovado_avatarfv',
        data: new Date().toISOString(),
        detalhe: 'Cliente liberado a partir de cadastro enviado pelo RCA no Avatar FV',
      },
    ])
    try {
      e.app.save(rec)
    } catch (err) {
      return e.json(500, { error: 'Falha ao gravar o parceiro no ERP: ' + (err.message || err) })
    }

    cad.set('status', 'aprovado')
    cad.set('partner_id', rec.id)
    cad.set('codigo_oficial', codigoOficial)
    try {
      e.app.save(cad)
    } catch (err) {
      return e.json(500, {
        error: 'Falha ao marcar o cadastro como aprovado: ' + (err.message || err),
      })
    }

    return e.json(201, {
      ok: true,
      cadastro_id: cad.id,
      status: 'aprovado',
      partner_id: rec.id,
      codigo_oficial: codigoOficial,
      mensagem: 'Cliente liberado no ERP com código oficial ' + (codigoOficial || '(sem código)'),
    })
  },
  (e) => {
    e.next()
  },
)

routerAdd(
  'POST',
  '/backend/v1/erp/cadastros/{id}/recusar',
  (e) => {
    const token = $os.getenv('AVATARFV_API_TOKEN')
    const tokenHomolog = $os.getenv('AVATARFV_API_TOKEN_HOMOLOG')
    const got = String(e.requestInfo().headers['x_avatar_token'] || '')
    const isHomolog = tokenHomolog !== '' && got === tokenHomolog
    if ((token === '' && !isHomolog) || (got !== token && !isHomolog)) {
      return e.json(401, { error: 'Token inválido ou ausente (header X-Avatar-Token)' })
    }
    if (isHomolog) {
      console.log('[avatarfv-erp][homolog] POST /backend/v1/erp/cadastros/{id}/recusar')
    }
    const cadastroId = String(e.request.pathValue('id') || '')
    const body = e.requestInfo().body || {}
    const motivo = String(body.motivo || body.motivo_recusa || '')

    if (motivo.trim() === '') {
      return e.json(400, { error: 'motivo é obrigatório para recusar um cadastro' })
    }

    let cad = null
    try {
      cad = e.app.findRecordById('avatar_cadastros', cadastroId)
    } catch (err) {
      cad = null
    }
    if (!cad) {
      return e.json(404, { error: 'Cadastro não encontrado', id: cadastroId })
    }
    const statusAtual = String(cad.getString('status') || '')
    if (statusAtual === 'aprovado') {
      return e.json(400, { error: 'Cadastro já aprovado — não pode ser recusado.' })
    }

    // --- Isolamento por empresa (multitenancy): só recusa cadastro cujo RCA
    // tem a empresa do cadastro na lista de empresas autorizadas (users:
    // empresa_id = padrão, empresas_ids = autorizadas). Divergência → 403,
    // sem alterar o registro.
    const rcaIdRecusa = String(cad.getString('rca_id') || '')
    if (rcaIdRecusa !== '') {
      let rcaUser = null
      try {
        rcaUser = e.app.findRecordById('users', rcaIdRecusa)
      } catch (err) {
        rcaUser = null
      }
      if (!rcaUser) {
        return e.json(404, { error: 'RCA não encontrado no ERP', rca_id: rcaIdRecusa })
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
      const empresaCadastro = String(cad.getString('empresa_id') || '')
      if (empresaCadastro !== '' && autorizadas.indexOf(empresaCadastro) === -1) {
        return e.json(403, { error: 'Empresa não autorizada para este vendedor' })
      }
    }
    if (statusAtual === 'recusado') {
      return e.json(200, {
        ok: true,
        idempotent: true,
        cadastro_id: cad.id,
        status: 'recusado',
        motivo_recusa: cad.getString('motivo_recusa') || motivo,
      })
    }

    cad.set('status', 'recusado')
    cad.set('motivo_recusa', motivo)
    try {
      e.app.save(cad)
    } catch (err) {
      return e.json(500, { error: 'Falha ao gravar a recusa: ' + (err.message || err) })
    }
    return e.json(200, {
      ok: true,
      cadastro_id: cad.id,
      status: 'recusado',
      motivo_recusa: motivo,
    })
  },
  (e) => {
    e.next()
  },
)
