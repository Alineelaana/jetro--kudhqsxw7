/// <reference path="../pb_data/types.d.ts" />
// 0396 — IMPORTAR RETORNO BANCÁRIO DAYCOVAL (707, CNAB400) — ADITIVA e idempotente.
// Cria a coleção financial_daycoval_retornos: um registro por arquivo de retorno
// importado, com hash de idempotência, totais de ocorrências e o resultado do
// processamento serializado (json). Consumida por src/services/daycoval-retorno.ts
// (dedupe por hash FNV-1a + nome do arquivo) e pela tela Retorno Daycoval.
migrate(
  (app) => {
    if (app.hasTable('financial_daycoval_retornos')) return

    const regras =
      "@request.auth.id != '' && (@request.auth.role = 'SUP' || @request.auth.perfil_acesso = 'SUP' || empresa = @request.auth.empresa_id || @request.auth.empresas_ids:each = empresa)"

    app.save(
      new Collection({
        name: 'financial_daycoval_retornos',
        type: 'base',
        listRule: regras,
        viewRule: regras,
        createRule: regras,
        updateRule: regras,
        deleteRule: "@request.auth.role = 'SUP' || @request.auth.perfil_acesso = 'SUP'",
        fields: [
          { name: 'empresa', type: 'text', required: true },
          { name: 'empresa_nome', type: 'text' },
          { name: 'arquivo_nome', type: 'text' },
          { name: 'arquivo_hash', type: 'text' },
          { name: 'quantidade_registros', type: 'number' },
          { name: 'liquidados', type: 'number' },
          { name: 'baixados', type: 'number' },
          { name: 'rejeitados', type: 'number' },
          { name: 'nao_conciliados', type: 'number' },
          { name: 'valor_total', type: 'number' },
          { name: 'banco_codigo', type: 'text' },
          { name: 'importado_por', type: 'text' },
          { name: 'resultado', type: 'json' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_daycoval_ret_empresa ON financial_daycoval_retornos (empresa)',
          'CREATE INDEX idx_daycoval_ret_hash ON financial_daycoval_retornos (arquivo_hash)',
        ],
      }),
    )
  },
  (app) => {
    try {
      app.delete(app.findCollectionByNameOrId('financial_daycoval_retornos'))
    } catch (_) {}
  },
)
