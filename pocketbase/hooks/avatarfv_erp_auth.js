// Validação de autenticação compartilhada pelas rotas ERP do Huram
// (/backend/v1/erp/...) — consumidas pelo parceiro AvatarFV.
//
// Aceita DOIS tokens, ambos via segredos do painel ($os.getenv):
//   - AVATARFV_API_TOKEN         → produção (comportamento atual, sem regressão)
//   - AVATARFV_API_TOKEN_HOMOLOG → homologação (marca a chamada como ambiente
//     "homolog" para auditoria/logs)
//
// A resposta de erro NUNCA revela qual dos dois tokens é esperado, nem difere
// entre chamada com token errado e sem token (mensagem única, 401).
//
// Uso nas rotas:
//   const auth = requireAvatarAuth(e, '/backend/v1/erp/rota')
//   if (auth.resposta) return auth.resposta
//   // auth.ambiente === 'homolog' | 'producao'
//
// Nunca logar nem retornar o token em si — só a classificação de ambiente.

/**
 * Valida o header X-Avatar-Token contra os tokens de produção e de homologação.
 * Retorna { ambiente, resposta }: resposta não-null significa "negado".
 */
function requireAvatarAuth(e, endpoint) {
  const got = String(e.requestInfo().headers['x_avatar_token'] || '')
  if (got === '') {
    console.warn(
      '[ERP-AUTH] negado (sem token) endpoint=' +
        endpoint +
        ' ip=' +
        (e.requestInfo().headers['x_forwarded_for'] || ''),
    )
    return {
      ambiente: '',
      resposta: e.json(401, { error: 'Token inválido ou ausente (header X-Avatar-Token)' }),
    }
  }

  const tokenProd = String($os.getenv('AVATARFV_API_TOKEN') || '')
  const tokenHomolog = String($os.getenv('AVATARFV_API_TOKEN_HOMOLOG') || '')

  let ambiente = ''
  if (tokenProd !== '' && got === tokenProd) {
    ambiente = 'producao'
  } else if (tokenHomolog !== '' && got === tokenHomolog) {
    ambiente = 'homolog'
  }

  if (ambiente === '') {
    console.warn(
      '[ERP-AUTH] negado (token não reconhecido) endpoint=' +
        endpoint +
        ' ip=' +
        (e.requestInfo().headers['x_forwarded_for'] || ''),
    )
    return {
      ambiente: '',
      resposta: e.json(401, { error: 'Token inválido ou ausente (header X-Avatar-Token)' }),
    }
  }

  if (ambiente === 'homolog') {
    console.log('[ERP-AUTH] ok ambiente=homolog endpoint=' + endpoint)
  }
  return { ambiente: ambiente, resposta: null }
}

/**
 * Enfileira registro de auditoria em audit_logs marcando a origem do acesso.
 * ambiente: 'homolog' | 'producao'. Nunca inclui o token.
 */
function logAvatarAccess(e, endpoint, ambiente, detalhe) {
  try {
    const collection = e.app.findCollectionByNameOrId('audit_logs')
    const record = new Record(collection)
    record.set('user_id', 'avatarfv-api')
    record.set('user_name', 'AvatarFV (' + ambiente + ')')
    record.set('user_role', 'API')
    record.set('action', 'erp_api_access')
    record.set('module', 'ERP API')
    record.set('target_collection', 'erp')
    record.set('target_id', endpoint)
    record.set(
      'target_summary',
      'Acesso ERP ' + endpoint + ' ambiente=' + ambiente + (detalhe ? ' · ' + detalhe : ''),
    )
    record.set('origem', 'API')
    record.set('ip_address', String(e.requestInfo().headers['x_forwarded_for'] || ''))
    record.set('user_agent', String(e.requestInfo().headers['user_agent'] || ''))
    record.set('criticidade', 'Baixa')
    e.app.save(record)
    console.log('[ERP-AUTH] audit ambiente=' + ambiente + ' endpoint=' + endpoint)
  } catch (err) {
    console.warn('[ERP-AUTH] falha ao gravar auditoria: ' + err)
  }
}

module.exports = { requireAvatarAuth, logAvatarAccess }
