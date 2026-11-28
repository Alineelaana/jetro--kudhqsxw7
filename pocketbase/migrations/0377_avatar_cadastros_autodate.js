// 0377_avatar_cadastros_autodate.js — Correção aditiva idempotente da coleção
// avatar_cadastros (solicitações de cadastro do RCA no app AvatarFV).
// 0373/0374/0375/0376 constam aplicadas mas a coleção não chegou ao runtime
// (mesmo caso da 0370 FLEX, corrigida na 0371). Se existir sem created/updated
// autodate, adiciona-os; se não existir, cria-a com created/updated — o hook
// v2 (avatarfv_api_v2.js) ordena por -created e sem esses campos o
// findRecordsByFilter com sort falha (cai no catch → sempre []).
// Regra do projeto: coleção só valida com new Collection({name:'x'}) literal.
migrate(
  (app) => {
    let col = null
    try {
      col = app.findCollectionByNameOrId('avatar_cadastros')
    } catch (err) {
      col = null
    }

    if (col === null) {
      const nova = new Collection({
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
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        // Regras abertas no PocketBase: o controle é feito no hook
        // (header X-Avatar-Token contra secret) e pela sessão do Comercial
        // via rotas /backend/v1/avatar-cadastros (pb_hooks).
        listRule: '',
        viewRule: '',
        createRule: '',
        updateRule: '',
        deleteRule: null,
      })
      app.save(nova)
      console.log('0377: coleção avatar_cadastros criada com created/updated autodate')
      return
    }

    // Coleção existe: garantir created/updated autodate (idempotente).
    let temCreated = false
    let temUpdated = false
    const fields = col.fields
    for (let i = 0; i < fields.length; i++) {
      const f = fields[i]
      if (f.name === 'created' && f.type === 'autodate') temCreated = true
      if (f.name === 'updated' && f.type === 'autodate') temUpdated = true
    }
    if (!temCreated) {
      col.fields.add(new AutodateField({ name: 'created', onCreate: true, onUpdate: false }))
    }
    if (!temUpdated) {
      col.fields.add(new AutodateField({ name: 'updated', onCreate: true, onUpdate: true }))
    }
    if (!temCreated || !temUpdated) {
      app.save(col)
      console.log('0377: created/updated autodate adicionados à avatar_cadastros existente')
    } else {
      console.log('0377: avatar_cadastros já existe com created/updated — nada a fazer')
    }
  },
  (app) => {
    // Down: mantém a coleção (no-op) para não perder dados reais.
  },
)
