// 0373_avatar_cadastros_rca.js — Solicitações de cadastro feitas pelo RCA no
// app AvatarFV (força de vendas). O RCA cadastra um prospect no Avatar; o
// cadastro NÃO entra direto como cliente ativo no Huram: fica PENDENTE e o
// comercial da empresa aprova (transforma em cliente/parceiro ativo, herdando
// numeração numérica de 4 dígitos pelos hooks existentes) ou recusa.
// Idempotente e aditiva: cria a coleção apenas se ela ainda não existir.
migrate(
  (app) => {
    let exists = false
    try {
      app.findCollectionByNameOrId('avatar_cadastros')
      exists = true
    } catch (err) {
      exists = false
    }
    if (exists) {
      console.log('0373: coleção avatar_cadastros já existe — nada a fazer')
      return
    }

    const col = new Collection({
      name: 'avatar_cadastros',
      type: 'base',
      fields: [
        { name: 'empresa_id', type: 'text' },
        { name: 'filial_id', type: 'text' },
        { name: 'rca_id', type: 'text' },
        { name: 'rca_nome', type: 'text' },
        { name: 'razao_social', type: 'text', required: true },
        { name: 'nome_fantasia', type: 'text' },
        { name: 'tipo_documento', type: 'text' },
        { name: 'cnpj_cpf', type: 'text' },
        { name: 'ie', type: 'text' },
        { name: 'telefone', type: 'text' },
        { name: 'email', type: 'text' },
        { name: 'endereco', type: 'text' },
        { name: 'numero', type: 'text' },
        { name: 'bairro', type: 'text' },
        { name: 'cidade', type: 'text' },
        { name: 'uf', type: 'text' },
        { name: 'cep', type: 'text' },
        { name: 'observacoes', type: 'text' },
        {
          name: 'status',
          type: 'select',
          values: ['pendente', 'aprovado', 'recusado'],
          maxSelect: 1,
        },
        { name: 'partner_id', type: 'text' },
        { name: 'codigo_oficial', type: 'text' },
        { name: 'motivo_recusa', type: 'text' },
        { name: 'aprovado_por', type: 'text' },
        { name: 'aprovado_em', type: 'date' },
      ],
      listRule: '',
      viewRule: '',
      createRule: '',
      updateRule: '',
      deleteRule: null,
    })
    app.save(col)

    // Índice de idempotência: mesmo CNPJ/CPF + RCA não entra duas vezes pendente
    try {
      const colRef = app.findCollectionByNameOrId('avatar_cadastros')
      colRef.addIndex(
        'idx_avatar_cadastros_doc',
        'CREATE UNIQUE INDEX idx_avatar_cadastros_doc ON avatar_cadastros (cnpj_cpf, rca_id) WHERE cnpj_cpf != "" && status = \'pendente\'',
      )
      app.save(colRef)
    } catch (err) {
      console.log('0373: índice de idempotência não aplicado: ' + err)
    }
    console.log('0373: coleção avatar_cadastros criada')
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('avatar_cadastros')
      app.delete(col)
    } catch (err) {}
  },
)
