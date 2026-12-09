/// <reference path="../pb_data/types.d.ts" />
// 0405: cria a coleção product_company_links (arquitetura mestre de produtos, 0319).
//
// A 0319 ficou marcada como aplicada sem ter criado esta coleção no banco de
// produção (mesmo padrão da 0370/0395 corrigidas depois). Nunca editamos uma
// migração já aplicada: esta é ADITIVA e IDEMPOTENTE — só cria o que falta.
//
// Especificação copiada fielmente da 0319 (bloco 3 "product_company_links —
// vínculo produto ↔ empresa"): status, permissões comprar/vender/movimentar,
// responsável, motivo — com índice ÚNICO product_id+empresa_id.
// Os campos fiscais por empresa (NCM/CST/CFOP/alíquotas) ficam em
// product_company_fiscal (0287), como desenhado na 0319.
//
// Regra do projeto: a coleção só valida com new Collection({ name: ... }) literal.
migrate(
  (app) => {
    if (app.hasTable('product_company_links')) {
      console.log('0405: product_company_links já existe — nada a fazer (idempotente)')
      return
    }

    var productsCol = app.findCollectionByNameOrId('products')
    var empresasCol = app.findCollectionByNameOrId('empresas')
    var ruleAdminOrAuth = "@request.auth.id != ''"

    var pcl = new Collection({
      name: 'product_company_links',
      type: 'base',
      listRule: ruleAdminOrAuth,
      viewRule: ruleAdminOrAuth,
      createRule: ruleAdminOrAuth,
      updateRule: ruleAdminOrAuth,
      deleteRule: ruleAdminOrAuth,
      fields: [
        {
          name: 'product_id',
          type: 'relation',
          required: true,
          collectionId: productsCol.id,
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'empresa_id',
          type: 'relation',
          required: true,
          collectionId: empresasCol.id,
          cascadeDelete: false,
          maxSelect: 1,
        },
        {
          name: 'status',
          type: 'select',
          required: true,
          values: ['ativo', 'inativo', 'bloqueado', 'indisponivel'],
        },
        { name: 'activated_at', type: 'text' },
        { name: 'inactivated_at', type: 'text' },
        { name: 'responsavel', type: 'text' },
        { name: 'motivo', type: 'text' },
        { name: 'can_purchase', type: 'bool' },
        { name: 'can_sell', type: 'bool' },
        { name: 'can_move_stock', type: 'bool' },
        { name: 'observacoes', type: 'text' },
        { name: 'history', type: 'json' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_pcl_prod_emp ON product_company_links (product_id, empresa_id)',
        'CREATE INDEX idx_pcl_empresa ON product_company_links (empresa_id)',
        'CREATE INDEX idx_pcl_status ON product_company_links (status)',
      ],
    })
    app.save(pcl)
    console.log('0405: coleção product_company_links criada (especificação da 0319)')
  },
  (app) => {
    // Down: remove a coleção criada aqui (best-effort)
    try {
      if (app.hasTable('product_company_links')) {
        app.delete(app.findCollectionByNameOrId('product_company_links'))
      }
    } catch (err) {}
  },
)
