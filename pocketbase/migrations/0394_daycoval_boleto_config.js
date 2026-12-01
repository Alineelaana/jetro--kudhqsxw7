/// <reference path="../pb_data/types.d.ts" />
// 0394 — Integração de BOLETOS Banco Daycoval (707) — ETAPA 1 (ADITIVA e idempotente)
// 1. Nova coleção financial_daycoval_config — 1 registro por empresa (multitenancy):
//    convênio, agência/conta/DVs, carteira, operação, código do cedente, código de
//    emissão de boleto, multa padrão, faixa do Nosso Número com contador sequencial,
//    regra de juros/protesto ZERADOS (fixados pelo gerente no banco) e sigla do arquivo.
// 2. Nova coleção financial_daycoval_remessas — rascunhos de seleção de títulos
//    (persistência da Etapa 1; a geração do arquivo CNAB400 é a Etapa 2).
// 3. Seed idempotente da configuração da GR INDÚSTRIA DE ALIMENTOS S/A
//    (CNPJ 33.516.806/0001-96) com os dados do e-mail oficial do Daycoval.
// Nenhum dado existente é alterado ou destruído; empresas sem seed ficam sem config.
migrate(
  (app) => {
    var ruleTenant =
      "@request.auth.id != '' && (@request.auth.role = 'SUP' || @request.auth.perfil_acesso = 'SUP' || empresa = @request.auth.empresa_id || @request.auth.empresas_ids:each = empresa || (empresa = '' && @request.auth.empresa_id = ''))"
    var ruleAuth = "@request.auth.id != ''"

    // ---------- 1. financial_daycoval_config ----------
    if (!app.hasTable('financial_daycoval_config')) {
      app.save(
        new Collection({
          name: 'financial_daycoval_config',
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
            { name: 'agencia', type: 'text' },
            { name: 'agencia_dv', type: 'text' },
            { name: 'carteira', type: 'text' },
            { name: 'conta', type: 'text' },
            { name: 'conta_dv', type: 'text' },
            { name: 'operacao', type: 'text' },
            { name: 'codigo_cedente', type: 'text' },
            { name: 'codigo_emissao_boleto', type: 'number' },
            { name: 'multa_percentual', type: 'number' },
            { name: 'nosso_numero_inicial', type: 'text' },
            { name: 'nosso_numero_final', type: 'text' },
            { name: 'nosso_numero_atual', type: 'text' },
            { name: 'zeros_juros_protesto', type: 'bool' },
            { name: 'sigla_arquivo', type: 'text' },
            { name: 'ativo', type: 'bool' },
            { name: 'updated_by', type: 'text' },
            { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
            { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
          ],
          indexes: [
            'CREATE UNIQUE INDEX idx_daycoval_cfg_empresa ON financial_daycoval_config (empresa)',
          ],
        }),
      )
    }

    // ---------- 2. financial_daycoval_remessas ----------
    if (!app.hasTable('financial_daycoval_remessas')) {
      app.save(
        new Collection({
          name: 'financial_daycoval_remessas',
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
            { name: 'gerada_por', type: 'text' },
            { name: 'observacoes', type: 'text' },
            { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
            { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
          ],
          indexes: [
            'CREATE INDEX idx_daycoval_rem_empresa ON financial_daycoval_remessas (empresa)',
            'CREATE INDEX idx_daycoval_rem_status ON financial_daycoval_remessas (status)',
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
      console.log('0394 skip seed: empresa GR INDÚSTRIA não encontrada nesta base')
      return
    }

    var cfg = null
    try {
      cfg = app.findFirstRecordByFilter('financial_daycoval_config', 'empresa = "' + gran.id + '"')
    } catch (_) {}
    if (cfg) {
      console.log('0394 skip seed: config Daycoval já existe para a empresa')
      return
    }

    cfg = new Record(app.findCollectionByNameOrId('financial_daycoval_config'))
    cfg.set('empresa', gran.id)
    cfg.set('empresa_nome', gran.getString('name') || 'GR INDÚSTRIA ES - FILIAL 11')
    cfg.set('banco_codigo', '707')
    cfg.set('banco_nome', 'Banco Daycoval S.A.')
    cfg.set('convenio', '190600910432100')
    cfg.set('agencia', '0001')
    cfg.set('agencia_dv', '9')
    cfg.set('carteira', '121')
    cfg.set('conta', '1520982')
    cfg.set('conta_dv', '4')
    cfg.set('operacao', '2149404')
    cfg.set('codigo_cedente', '9104321')
    cfg.set('codigo_emissao_boleto', 6)
    cfg.set('multa_percentual', 2)
    cfg.set('nosso_numero_inicial', '00001001')
    cfg.set('nosso_numero_final', '00001050')
    cfg.set('nosso_numero_atual', '00001001')
    cfg.set('zeros_juros_protesto', true)
    cfg.set('sigla_arquivo', 'DAY')
    cfg.set('ativo', true)
    app.saveNoValidate(cfg)
    console.log('0394 seed: config Daycoval criada para GR INDÚSTRIA (9104321)')
  },
  (app) => {
    // Down: apenas remove as coleções criadas nesta migração (aditiva; sem seed reverso
    // de dados de terceiros). Registros de empresas são preservados no backup padrão.
    try {
      app.delete(app.findCollectionByNameOrId('financial_daycoval_remessas'))
    } catch (_) {}
    try {
      app.delete(app.findCollectionByNameOrId('financial_daycoval_config'))
    } catch (_) {}
  },
)
