// 0416_flex_movements_autodate.js — Correção aditiva idempotente da coleção
// flex_movements (ledger FLEX). A 0385 criou a coleção SEM os campos autodate
// created/updated; com isso qualquer filtro/sort por created dá 400 no backend
// vivo (probe 2026-12-13: created>="..." → 400; cliente_name~ → 200). O mesmo
// caso já ocorreu com avatar_cadastros (corrigido na 0377, mesmo padrão) e
// com a própria FLEX na 0370→0371. Regra do projeto: coleção só valida com
// new Collection({name:'x'}) literal e correção é sempre migração aditiva.
migrate(
  (app) => {
    let col = null
    try {
      col = app.findCollectionByNameOrId('flex_movements')
    } catch (err) {
      col = null
    }

    if (col === null) {
      console.log('0416: flex_movements não existe — nada a fazer (a 0385 criará completa)')
      return
    }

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
      console.log('0416: created/updated autodate adicionados à flex_movements existente')
    } else {
      console.log('0416: flex_movements já tem created/updated — nada a fazer')
    }
  },
  (app) => {
    // Down: mantém a coleção intacta (no-op) para não perder dados reais.
  },
)
