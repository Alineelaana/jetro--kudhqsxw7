/// <reference path="../pb_data/types.d.ts" />
// 0405: cria as coleções product_company_links (0319) e product_company_fiscal
// (0287) quando não existirem no banco — idempotente e aditiva.
//
// A 0319 ficou marcada como aplicada sem ter criado product_company_links no
// banco de produção (mesmo padrão da 0370/0395 corrigidas depois). Nunca
// editamos uma migração já aplicada: esta é ADITIVA e IDEMPOTENTE — só cria o
// que falta.
//
// Especificação copiada fielmente da 0319 (bloco 3 "product_company_links —
// vínculo produto ↔ empresa"): status, permissões comprar/vender/movimentar,
// responsável, motivo — com índice ÚNICO product_id+empresa_id.
//
// Os campos fiscais por empresa (NCM/origem/CST/CSOSN/CFOP/alíquotas/unidade)
// NÃO ficam em product_company_links: na 0319 eles vivem em
// product_company_fiscal (criada pela 0287). Como a produção também não tem a
// 0287 aplicada, esta migração garante as DUAS coleções, cada uma fiel à
// especificação original — idempotente, nunca toca no que já existe.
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

migrate(
  (app) => {
    if (app.hasTable('product_company_fiscal')) {
      console.log('0405: product_company_fiscal já existe — nada a fazer (idempotente)')
      return
    }

    var productsCol = app.findCollectionByNameOrId('products')
    var empresasCol = app.findCollectionByNameOrId('empresas')
    var ruleAdminOrAuth = "@request.auth.id != ''"

    var pcf = new Collection({
      name: 'product_company_fiscal',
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
        { name: 'fiscal_status', type: 'select', values: ['rascunho', 'validado_fiscal'] },
        {
          name: 'tipo_operacao_fiscal',
          type: 'select',
          values: ['revenda', 'fabricacao_propria', 'industrializacao', 'outro'],
        },
        { name: 'cfop_padrao_interno', type: 'text' },
        { name: 'cfop_padrao_interestadual', type: 'text' },
        { name: 'cst_csosn', type: 'text' },
        { name: 'cest', type: 'text' },
        { name: 'codigo_beneficio_fiscal', type: 'text' },
        { name: 'perfil_fiscal_produto', type: 'text' },
        { name: 'grupo_tributario', type: 'text' },
        { name: 'origem_override', type: 'text' },
        { name: 'ncm_override', type: 'text' },
        { name: 'icms_aliquota', type: 'text' },
        { name: 'icms_base_reduzida', type: 'text' },
        { name: 'icms_st_mva', type: 'text' },
        { name: 'icms_st_aliquota', type: 'text' },
        { name: 'fcp_aliquota', type: 'text' },
        { name: 'ipi_aliquota', type: 'text' },
        { name: 'ipi_cst', type: 'text' },
        { name: 'pis_cst', type: 'text' },
        { name: 'pis_aliquota', type: 'text' },
        { name: 'cofins_cst', type: 'text' },
        { name: 'cofins_aliquota', type: 'text' },
        { name: 'ibs_aliquota', type: 'text' },
        { name: 'cbs_aliquota', type: 'text' },
        { name: 'cClassTrib', type: 'text' },
        { name: 'allow_lot_control', type: 'bool' },
        { name: 'observacoes_fiscais', type: 'text' },
        { name: 'history', type: 'json' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_pcf_prod_emp ON product_company_fiscal (product_id, empresa_id)',
        'CREATE INDEX idx_pcf_empresa ON product_company_fiscal (empresa_id)',
        'CREATE INDEX idx_pcf_status ON product_company_fiscal (fiscal_status)',
      ],
    })
    app.save(pcf)
    console.log('0405: coleção product_company_fiscal criada (especificação da 0287)')
  },
  (app) => {
    // Down: remove a coleção criada aqui (best-effort)
    try {
      if (app.hasTable('product_company_fiscal')) {
        app.delete(app.findCollectionByNameOrId('product_company_fiscal'))
      }
    } catch (err) {}
  },
)
