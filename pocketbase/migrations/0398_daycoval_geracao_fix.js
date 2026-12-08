/// <reference path="../pb_data/types.d.ts" />
// 0398 — Correção aditiva idempotente da Etapa 2 (geração CNAB400) da remessa
// Daycoval. A migração 0395 foi registrada como aplicada sem persistir as
// alterações (mesmo padrão já visto na 0370/FLEX, corrigido na 0371): a
// coleção financial_daycoval_boletos não existe e financial_daycoval_remessas
// ficou sem o campo sequencia_dia, o que derruba a geração com 404
// "Missing collection context" e 400 no sort "-sequencia_dia".
migrate(
  (app) => {
    // ---------- financial_daycoval_remessas: campos de geração faltantes ----------
    const rem = app.findCollectionByNameOrId('financial_daycoval_remessas')
    const existingNames = rem.fields.map((f) => f.name)

    const wantedText = [
      'nosso_numero_inicial_usado',
      'nosso_numero_final_usado',
      'gerada_em',
      'conteudo_arquivo',
    ]
    for (const name of wantedText) {
      if (!existingNames.includes(name)) {
        rem.fields.add(new TextField({ name }))
      }
    }
    if (!existingNames.includes('sequencia_dia')) {
      rem.fields.add(new NumberField({ name: 'sequencia_dia', onlyInt: true, min: 0 }))
    }
    app.save(rem)

    // ---------- financial_daycoval_boletos: criar se não existir ----------
    let boletos = null
    try {
      boletos = app.findCollectionByNameOrId('financial_daycoval_boletos')
    } catch (_) {}

    if (!boletos) {
      const regras =
        "@request.auth.id != '' && (@request.auth.role = 'SUP' || @request.auth.perfil_acesso = 'SUP' || empresa = @request.auth.empresa_id || @request.auth.empresas_ids:each = empresa)"
      boletos = new Collection({
        name: 'financial_daycoval_boletos',
        type: 'base',
        listRule: regras,
        viewRule: regras,
        createRule: regras,
        updateRule: regras,
        deleteRule: "@request.auth.role = 'SUP' || @request.auth.perfil_acesso = 'SUP'",
        fields: [
          { name: 'empresa', type: 'text', required: true },
          { name: 'empresa_nome', type: 'text' },
          { name: 'remessa_id', type: 'text' },
          { name: 'titulo_id', type: 'text' },
          { name: 'numero_titulo', type: 'text' },
          { name: 'cliente', type: 'text' },
          { name: 'cnpj_sacado', type: 'text' },
          { name: 'nosso_numero', type: 'text' },
          { name: 'nosso_numero_dv', type: 'text' },
          { name: 'linha_digitavel', type: 'text' },
          { name: 'codigo_barras', type: 'text' },
          { name: 'valor', type: 'number' },
          { name: 'data_emissao', type: 'text' },
          { name: 'data_vencimento', type: 'text' },
          { name: 'multa_percentual', type: 'number' },
          { name: 'chave_nfe', type: 'text' },
          { name: 'arquivo_nome', type: 'text' },
          { name: 'status', type: 'text' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_daycoval_bol_empresa ON financial_daycoval_boletos (empresa)',
          'CREATE INDEX idx_daycoval_bol_remessa ON financial_daycoval_boletos (remessa_id)',
          'CREATE INDEX idx_daycoval_bol_titulo ON financial_daycoval_boletos (titulo_id)',
        ],
      })
      app.save(boletos)
    }
  },
  (app) => {
    try {
      const bol = app.findCollectionByNameOrId('financial_daycoval_boletos')
      app.delete(bol)
    } catch (_) {}
    try {
      const rem = app.findCollectionByNameOrId('financial_daycoval_remessas')
      for (const name of [
        'sequencia_dia',
        'nosso_numero_inicial_usado',
        'nosso_numero_final_usado',
        'gerada_em',
        'conteudo_arquivo',
      ]) {
        const f = rem.fields.getByName(name)
        if (f) rem.fields.removeByName(name)
      }
      app.save(rem)
    } catch (_) {}
  },
)
