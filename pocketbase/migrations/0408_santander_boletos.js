/// <reference path="../pb_data/types.d.ts" />
// 0408 — Etapa 2 Santander (ADITIVA e idempotente): coleção financial_santander_boletos,
// espelho 1:1 da estrutura de boletos do Daycoval (0398). O serviço
// src/services/santander.ts (v0.0.881) já referencia esta coleção
// (salvarBoletosGeradosSantander / getBoletosGeradosSantander) — os boletos
// gravados aqui alimentam a exportação do PDF único.
migrate(
  (app) => {
    let boletos = null
    try {
      boletos = app.findCollectionByNameOrId('financial_santander_boletos')
    } catch (_) {}

    if (!boletos) {
      const regras =
        "@request.auth.id != '' && (@request.auth.role = 'SUP' || @request.auth.perfil_acesso = 'SUP' || empresa = @request.auth.empresa_id || @request.auth.empresas_ids:each = empresa)"
      boletos = new Collection({
        name: 'financial_santander_boletos',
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
          'CREATE INDEX idx_santander_bol_empresa ON financial_santander_boletos (empresa)',
          'CREATE INDEX idx_santander_bol_remessa ON financial_santander_boletos (remessa_id)',
          'CREATE INDEX idx_santander_bol_titulo ON financial_santander_boletos (titulo_id)',
        ],
      })
      app.save(boletos)
    }
  },
  (app) => {
    try {
      const bol = app.findCollectionByNameOrId('financial_santander_boletos')
      app.delete(bol)
    } catch (_) {}
  },
)
