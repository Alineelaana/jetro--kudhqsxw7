/// <reference path="../pb_data/types.d.ts" />
// 0404 — Integração de BOLETOS Banco Santander (033) — ETAPA 1 (ADITIVA e idempotente)
// Espelha o padrão Daycoval (0394):
// 1. Nova coleção financial_santander_config — 1 registro por empresa (multitenancy):
//    cedente/convenio, código de transmissão CNAB400, complemento 400, agência/conta/DVs,
//    carteira, multa padrão, faixa do Nosso Número e sigla do arquivo.
// 2. Nova coleção financial_santander_remessas — histórico/drafts de seleção de títulos
//    (a geração do arquivo CNAB400 Santander é a Etapa 2 desta integração).
// 3. Seed idempotente da configuração da GR INDÚSTRIA DE ALIMENTOS S/A
//    (CNPJ 33.516.806/0001-96) com os dados do e-mail oficial do Santander
//    (onboarding_cash): Ambiente ATIVO, carteira 5 Rápida com Registro (cedente emite,
//    linha digitável 101); carteira 1 Eletrônica (banco emite) é alternativa.
// Nenhum dado existente é alterado ou destruído; empresas sem seed ficam sem config.
migrate(
  (app) => {
    var ruleTenant =
      "@request.auth.id != '' && (@request.auth.role = 'SUP' || @request.auth.perfil_acesso = 'SUP' || empresa = @request.auth.empresa_id || @request.auth.empresas_ids:each = empresa || (empresa = '' && @request.auth.empresa_id = ''))"
    var ruleAuth = "@request.auth.id != ''"

    // ---------- 1. financial_santander_config ----------
    if (!app.hasTable('financial_santander_config')) {
      app.save(
        new Collection({
          name: 'financial_santander_config',
          type: 'base',
          listRule: ruleTenant,
          viewRule: ruleTenant,
          createRule: ruleAuth,
          updateRule: ruleAuth,
          deleteRule: "@request.auth.role = 'SUP'",
          fields: [
            { name: 'empresa', type: 'text', required: true },
            { name: 'empresa_nome', type: 'text' },
            { name: 'banco_codigo', type: 'text' },
            { name: 'banco_nome', type: 'text' },
            { name: 'convenio', type: 'text' },
            { name: 'codigo_transmissao', type: 'text' },
            { name: 'complemento', type: 'text' },
            { name: 'agencia', type: 'text' },
            { name: 'agencia_dv', type: 'text' },
            { name: 'carteira', type: 'text' },
            { name: 'carteira_alternativa', type: 'text' },
            { name: 'conta', type: 'text' },
            { name: 'conta_dv', type: 'text' },
            { name: 'codigo_emissao_boleto', type: 'number' },
            { name: 'multa_percentual', type: 'number' },
            { name: 'nosso_numero_inicial', type: 'text' },
            { name: 'nosso_numero_final', type: 'text' },
            { name: 'nosso_numero_atual', type: 'text' },
            { name: 'sigla_arquivo', type: 'text' },
            { name: 'observacoes', type: 'text' },
            { name: 'ativo', type: 'bool' },
            { name: 'updated_by', type: 'text' },
            { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
            { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
          ],
          indexes: [
            'CREATE UNIQUE INDEX idx_santander_cfg_empresa ON financial_santander_config (empresa)',
          ],
        }),
      )
    }

    // ---------- 2. financial_santander_remessas ----------
    if (!app.hasTable('financial_santander_remessas')) {
      app.save(
        new Collection({
          name: 'financial_santander_remessas',
          type: 'base',
          listRule: ruleTenant,
          viewRule: ruleTenant,
          createRule: ruleAuth,
          updateRule: ruleAuth,
          deleteRule: "@request.auth.role = 'SUP'",
          fields: [
            { name: 'empresa', type: 'text', required: true },
            { name: 'empresa_nome', type: 'text' },
            { name: 'status', type: 'text' }, // rascunho | gerada | cancelada
            { name: 'banco_codigo', type: 'text' },
            { name: 'titulos', type: 'json' }, // [{id, numero_titulo, documento, cliente, vencimento, valor}]
            { name: 'quantidade', type: 'number' },
            { name: 'valor_total', type: 'number' },
            { name: 'arquivo_nome', type: 'text' },
            { name: 'sequencia_dia', type: 'number' },
            { name: 'conteudo_arquivo', type: 'text' },
            { name: 'gerada_em', type: 'text' },
            { name: 'gerada_por', type: 'text' },
            { name: 'observacoes', type: 'text' },
            { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
            { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
          ],
          indexes: [
            'CREATE INDEX idx_santander_rem_empresa ON financial_santander_remessas (empresa)',
            'CREATE INDEX idx_santander_rem_status ON financial_santander_remessas (status)',
          ],
        }),
      )
    }

    // ---------- 3. Seed da GR INDÚSTRIA DE ALIMENTOS S/A ----------
    var gran = null
    try {
      var found = app.findRecordsByFilter(
        'empresas',
        'cnpj = "33.516.806/0001-96" || cnpj = "33516806000196"',
        '',
        1,
        0,
      )
      if (found && found.length > 0) gran = found[0]
    } catch (_) {}
    if (!gran) {
      console.log('0404 skip seed: empresa GR INDÚSTRIA não encontrada nesta base')
      return
    }

    var cfg = null
    try {
      cfg = app.findFirstRecordByFilter('financial_santander_config', 'empresa = "' + gran.id + '"')
    } catch (_) {}
    if (cfg) {
      console.log('0404 skip seed: config Santander já existe para a empresa')
      return
    }

    cfg = new Record(app.findCollectionByNameOrId('financial_santander_config'))
    cfg.set('empresa', gran.id)
    cfg.set('empresa_nome', gran.getString('name') || 'GR INDÚSTRIA ES - FILIAL 11')
    cfg.set('banco_codigo', '033')
    cfg.set('banco_nome', 'Banco Santander (Brasil) S.A.')
    cfg.set('convenio', '0661363')
    cfg.set('codigo_transmissao', '30360066136301300701')
    cfg.set('complemento', '11')
    cfg.set('agencia', '3036')
    cfg.set('carteira', '5')
    cfg.set('carteira_alternativa', '1')
    cfg.set('conta', '130070111')
    cfg.set('codigo_emissao_boleto', 1)
    cfg.set('multa_percentual', 0)
    cfg.set('nosso_numero_inicial', '')
    cfg.set('nosso_numero_final', '')
    cfg.set('nosso_numero_atual', '')
    cfg.set('sigla_arquivo', 'SAN')
    cfg.set(
      'observacoes',
      'Carteira 5 (Rápida com Registro) — o cedente emite o boleto, linha digitável 101. Carteira 1 (Eletrônica — o banco emite) é alternativa. Transmissão dos arquivos pelo Internet Banking Santander, com validação via Auto Teste no IBPJ. Ambiente ATIVO.',
    )
    cfg.set('ativo', true)
    app.saveNoValidate(cfg)
    console.log('0404 seed: config Santander criada para GR INDÚSTRIA (cedente 0661363)')
  },
  (app) => {
    // Down: apenas remove as coleções criadas nesta migração (aditiva; sem seed reverso
    // de dados de terceiros). Registros de empresas são preservados no backup padrão.
    try {
      app.delete(app.findCollectionByNameOrId('financial_santander_remessas'))
    } catch (_) {}
    try {
      app.delete(app.findCollectionByNameOrId('financial_santander_config'))
    } catch (_) {}
  },
)
