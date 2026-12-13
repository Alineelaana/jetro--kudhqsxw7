/// <reference path="../pb_data/types.d.ts" />
// 0411 — IMPORTAR RETORNO CNAB400 SANTANDER (033) — ADITIVA e idempotente.
// 1) Coleção financial_santander_retornos: um registro por arquivo de retorno
//    importado, com hash de idempotência, totais de ocorrências e o resultado
//    do processamento serializado (json) — espelho 1:1 da 0396 do Daycoval.
// 2) Campos aditivos em financial_santander_boletos para o efeito do retorno
//    (liquidação/baixa/rejeição), todos idempotentes.
// Consumidos por src/services/santander-retorno.ts e pela tela Retorno Santander.
migrate(
  (app) => {
    // 1) coleção financial_santander_retornos
    let retornos = null
    try {
      retornos = app.findCollectionByNameOrId('financial_santander_retornos')
    } catch (_) {}

    if (!retornos) {
      const regras =
        "@request.auth.id != '' && (@request.auth.role = 'SUP' || @request.auth.perfil_acesso = 'SUP' || empresa = @request.auth.empresa_id || @request.auth.empresas_ids:each = empresa)"
      app.save(
        new Collection({
          name: 'financial_santander_retornos',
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
            { name: 'codigo_transmissao', type: 'text' },
            { name: 'quantidade_registros', type: 'number' },
            { name: 'liquidados', type: 'number' },
            { name: 'baixados', type: 'number' },
            { name: 'rejeitados', type: 'number' },
            { name: 'nao_conciliados', type: 'number' },
            { name: 'valor_total_liquidado', type: 'number' },
            { name: 'importado_por', type: 'text' },
            { name: 'resultado', type: 'json' },
            { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
            { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
          ],
          indexes: [
            'CREATE INDEX idx_sant_ret_empresa ON financial_santander_retornos (empresa)',
            'CREATE INDEX idx_sant_ret_hash ON financial_santander_retornos (arquivo_hash)',
          ],
        }),
      )
    }

    // 2) campos aditivos em financial_santander_boletos
    let boletos = null
    try {
      boletos = app.findCollectionByNameOrId('financial_santander_boletos')
    } catch (_) {}

    if (boletos) {
      const novos = [
        ['data_liquidacao', 'text'],
        ['valor_pago', 'number'],
        ['liquidado_em', 'text'],
        ['baixado_em', 'text'],
        ['rejeitado_em', 'text'],
        ['rejeicao_motivo', 'text'],
        ['retorno_arquivo_hash', 'text'],
      ]
      for (const par of novos) {
        const nome = par[0]
        const tipo = par[1]
        let existe = false
        try {
          boletos.fields.getByName(nome)
          existe = true
        } catch (_) {}
        if (!existe) {
          if (tipo === 'number') {
            boletos.fields.add(new NumberField({ name: nome }))
          } else {
            boletos.fields.add(new TextField({ name: nome }))
          }
        }
      }
      app.save(boletos)
    }
  },
  (app) => {
    try {
      const bol = app.findCollectionByNameOrId('financial_santander_boletos')
      const nomes = [
        'data_liquidacao',
        'valor_pago',
        'liquidado_em',
        'baixado_em',
        'rejeitado_em',
        'rejeicao_motivo',
        'retorno_arquivo_hash',
      ]
      for (const nome of nomes) {
        try {
          bol.fields.removeByName(nome)
        } catch (_) {}
      }
      app.save(bol)
    } catch (_) {}
    try {
      app.delete(app.findCollectionByNameOrId('financial_santander_retornos'))
    } catch (_) {}
  },
)
