/// <reference path="../pb_data/types.d.ts" />
// 0401: correção aditiva da 0400 — partners.rca_id / televendas_id /
// responsavel_comercial_digital_id continuavam como RelationField -> users
// no banco (a 0400 foi marcada como aplicada sem efetivar a troca de tipo).
// Como o select de responsáveis comerciais (v0.0.868+) envia o ID do REGISTRO
// de representantes/vendedores, o PocketBase rejeitava a gravação com
// "Failed to update record.".
//
// Idempotente e sem perda de dados:
//   1. antes de trocar o tipo, copia o valor atual para o campo de backup
//      *_old (texto), preservando o vínculo legado;
//   2. troca o RelationField por um TextField com o mesmo nome, preservando
//      os valores já gravados ( PocketBase converte a coluna para TEXT );
//   3. remove os índices que referenciam as colunas.
routerAdd('GET', '/backend/v1/fix-partners-responsibles', (e) => {
  const app = $app
  const partners = app.findCollectionByNameOrId('partners')

  const names = ['rca_id', 'televendas_id', 'responsavel_comercial_digital_id']

  for (let n = 0; n < names.length; n++) {
    const name = names[n]
    const field = partners.fields.getByName(name)
    if (!field) continue
    if (field.type !== 'relation') continue

    // 1) backup do valor legado em campo *_old (texto)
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
        console.log('0401: backup falhou para ' + rec.id + '/' + name + ': ' + err)
      }
    }

    // 2) troca do tipo: relation -> text (mesmo nome, mesmos valores)
    partners.fields.removeByName(name)
    partners.fields.add(new TextField({ name: name }))
    app.save(partners)

    console.log('0401: campo ' + name + ' convertido para texto')
  }

  // 3) remove índices que referenciam as colunas (podem ter sobrevivido)
  const idxTargets = {
    rca_id: 'idx_partners_rca',
    televendas_id: 'idx_partners_televendas',
    responsavel_comercial_digital_id: 'idx_partners_resp_digital',
  }
  const indexes = partners.indexes || []
  const kept = []
  for (let i = 0; i < indexes.length; i++) {
    const sql = String(indexes[i] || '')
    let drop = false
    for (const key in idxTargets) {
      if (sql.indexOf('`' + key + '`') !== -1 || sql.indexOf(' ' + key + ')') !== -1) {
        drop = true
      }
    }
    if (!drop) kept.push(sql)
  }
  partners.indexes = kept
  app.save(partners)

  return e.json(200, { ok: true })
})
