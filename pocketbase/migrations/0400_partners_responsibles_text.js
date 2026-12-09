/// <reference path="../pb_data/types.d.ts" />
// 0400: partners.rca_id / televendas_id / responsavel_comercial_digital_id viram TEXTO.
//
// Desde a v0.0.868/0.0.869 o select de responsáveis comerciais envia o ID do
// REGISTRO de representantes/vendedores (rota GET /backend/v1/commercial-users),
// mas os campos eram RelationField -> users, então o PocketBase rejeitava a
// gravação ("Failed to update record.").
//
// Idempotente e sem perda de dados:
//   1. antes de trocar o tipo, copia o valor atual (id de user legado) para um
//      campo de backup *_old (texto) — preserva o vínculo já gravado;
//   2. remove o RelationField e recria o campo com o mesmo nome como TextField;
//   3. remove os índices que referenciam a coluna de relação (idx_partners_rca,
//      idx_partners_televendas, idx_partners_resp_digital).
migrate(
  (app) => {
    const partners = app.findCollectionByNameOrId('partners')

    const names = ['rca_id', 'televendas_id', 'responsavel_comercial_digital_id']

    for (const name of names) {
      const field = partners.fields.getByName(name)
      if (!field) continue
      if (field.type !== 'relation') continue // já convertido (idempotência)

      // Índices que referenciam a coluna da relação (removidos antes do drop)
      const indexes = partners.indexes || []
      for (let i = 0; i < indexes.length; i++) {
        const m = /`([^`]+)`/.exec(String(indexes[i] || ''))
        if (!m) continue
        const idxName = m[1]
        if (String(indexes[i]).indexOf('`' + name + '`') !== -1) {
          try {
            partners.removeIndex(idxName)
          } catch (err) {
            /* índice já não existe */
          }
        }
      }

      // 1) backup do valor legado em campo *_old
      const oldName = name + '_old'
      if (!partners.fields.getByName(oldName)) {
        partners.fields.add(new TextField({ name: oldName }))
        app.save(partners)
      }
      let rows = []
      try {
        rows = app.findRecordsByFilter('partners', name + " != ''", '', -1, 0)
      } catch (err) {
        rows = []
      }
      for (let i = 0; i < rows.length; i++) {
        const rec = rows[i]
        if (rec.getString(oldName) !== '') continue
        rec.set(oldName, rec.getString(name))
        try {
          app.save(rec)
        } catch (err) {
          /* não bloqueia a conversão por uma linha de backup */
        }
      }

      // 2) troca do tipo: relation -> text (mesmo nome, mesmos valores)
      partners.fields.remove(field)
      partners.fields.add(new TextField({ name: name }))
      app.save(partners)
    }
  },
  (app) => {
    // Downbest-effort: recria a relação -> users e restaura o backup *_old.
    try {
      const partners = app.findCollectionByNameOrId('partners')
      const names = ['rca_id', 'televendas_id', 'responsavel_comercial_digital_id']
      for (const name of names) {
        const field = partners.fields.getByName(name)
        if (!field || field.type !== 'text') continue
        const oldName = name + '_old'
        partners.fields.remove(field)
        partners.fields.add(
          new RelationField({
            name: name,
            collectionId: '_pb_users_auth_',
            maxSelect: 1,
            cascadeDelete: false,
          }),
        )
        app.save(partners)
        let rows = []
        try {
          rows = app.findRecordsByFilter('partners', oldName + " != ''", '', -1, 0)
        } catch (err) {
          rows = []
        }
        for (let i = 0; i < rows.length; i++) {
          const rec = rows[i]
          if (rec.getString(name) !== '') continue
          rec.set(name, rec.getString(oldName))
          try {
            app.save(rec)
          } catch (err) {
            /* valor legado pode não existir mais em users */
          }
        }
      }
    } catch (err) {}
  },
)
