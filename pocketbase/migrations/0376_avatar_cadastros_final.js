// 0376_avatar_cadastros_final.js — Correção aditiva final: 0373/0374/0375
// ficaram marcadas como aplicadas mas a coleção avatar_cadastros não existe
// no runtime (mesmo caso da 0370 FLEX, corrigida na 0371). Recria a coleção
// de solicitações de cadastro do RCA (app AvatarFV) — sem dados reais, é
// segura para recriar. Idempotente: se já existe, não faz nada.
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
      console.log('0376: coleção avatar_cadastros já existe — nada a fazer')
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
      // Regras abertas no PocketBase: o controle é feito no hook
      // (header X-Avatar-Token contra secret) e pela sessão do Comercial
      // via rotas /backend/v1/avatar-cadastros (pb_hooks).
      listRule: '',
      viewRule: '',
      createRule: '',
      updateRule: '',
      deleteRule: null,
    })
    app.save(col)
    console.log('0376: coleção avatar_cadastros criada')
  },
  (app) => {
    // Down: mantém a coleção (no-op) para não perder dados reais.
  },
)
