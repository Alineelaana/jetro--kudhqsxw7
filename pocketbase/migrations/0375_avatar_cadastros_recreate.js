// 0375_avatar_cadastros_recreate.js — Recria a coleção avatar_cadastros de
// forma limpa: as tentativas anteriores (0373/0374) deixaram a coleção em
// estado inválido no runtime (queries com pânico 400). Sem índices custom —
// a idempotência de cadastro duplicado é tratada no app/hook, não no banco.
// Coleção nova, sem dados reais: recrear é seguro.
migrate(
  (app) => {
    try {
      const old = app.findCollectionByNameOrId('avatar_cadastros')
      app.delete(old)
      console.log('0375: coleção avatar_cadastros anterior removida')
    } catch (err) {
      console.log('0375: nenhuma coleção anterior para remover')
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
    console.log('0375: coleção avatar_cadastros recriada')
  },
  (app) => {
    // Down: mantém a coleção (no-op) para não perder dados reais.
  },
)
