/// <reference path="../pb_data/types.d.ts" />
// 0403: efetiva a troca de tipo de partners.rca_id / televendas_id /
// responsavel_comercial_digital_id de RelationField -> users para TextField.
//
// A 0400 (e as corretivas 0401/0402, não reproduzíveis aqui) ficou marcada como
// aplicada sem efetivar a mudança — os 3 campos continuam relation -> users no
// banco, e o PocketBase rejeita gravar o ID do REGISTRO de representantes/
// vendedores neles ("Failed to update record." ao salvar parceiro com RCA).
//
// Idempotente e sem perda de dados:
//   1. antes de trocar o tipo, copia o valor atual (id de user legado) para o
//      campo de backup *_old (texto) — preserva o vínculo para o front tratar;
//   2. remove o RelationField e recria o campo com o MESMO nome como TextField,
//      preservando os valores já gravados (PocketBase converte a coluna);
//   3. remove os índices idx_partners_rca / idx_partners_televendas /
//      idx_partners_resp_digital que referenciam as colunas.
migrate(
  (app) => {
    const partners = app.findCollectionByNameOrId('partners')

    const names = ['rca_id', 'televendas_id', 'responsavel_comercial_digital_id']

    for (var n = 0; n < names.length; n++) {
      var name = names[n]
      var field = partners.fields.getByName(name)
      if (!field) continue // coleção sem o campo: nada a converter

      // Detecta o tipo do campo de forma robusta (JSVM: .type pode não expor
      // a string 'relation' — era assim que a 0400 pulava a conversão inteira)
      var ftype = 'unknown'
      try {
        if (typeof field.type === 'string') ftype = field.type
      } catch (_) {}
      try {
        if (ftype === 'unknown' && typeof field.Type === 'function') ftype = String(field.Type())
      } catch (_) {}
      try {
        if (ftype === 'unknown' && typeof field.getType === 'function')
          ftype = String(field.getType())
      } catch (_) {}
      console.log('0403: campo ' + name + ' tipo detectado = ' + ftype)
      if (ftype !== 'unknown' && ftype !== 'relation') continue // já text: idempotente

      // 1) backup do valor legado em campo *_old (texto)
      var oldName = name + '_old'
      if (!partners.fields.getByName(oldName)) {
        partners.fields.add(new TextField({ name: oldName }))
        app.save(partners)
      }
      var rows = []
      try {
        rows = app.findRecordsByFilter('partners', name + " != ''", '-updated', -1, 0)
      } catch (err) {
        rows = []
      }
      for (var i = 0; i < rows.length; i++) {
        var rec = rows[i]
        if (rec.getString(oldName) !== '') continue
        rec.set(oldName, rec.getString(name))
        try {
          app.save(rec)
        } catch (err) {
          console.log('0403: backup falhou para ' + rec.id + '/' + name + ': ' + err)
        }
      }

      // 2) troca do tipo: relation -> text (mesmo nome, mesmos valores)
      partners.fields.removeByName(name)
      partners.fields.add(new TextField({ name: name }))
      app.save(partners)
      console.log('0403: campo ' + name + ' convertido para texto')
    }

    // 3) remove índices que referenciam as colunas (recriados como text, o
    //    índice simples de relação deixa de fazer sentido)
    var idxTargets = ['idx_partners_rca', 'idx_partners_televendas', 'idx_partners_resp_digital']
    var existingIndexes = partners.indexes || []
    var kept = []
    for (var j = 0; j < existingIndexes.length; j++) {
      var sql = String(existingIndexes[j] || '')
      var drop = false
      for (var k = 0; k < idxTargets.length; k++) {
        if (sql.indexOf(idxTargets[k]) !== -1) drop = true
      }
      // também remove índice que referencie qualquer uma das 3 colunas sem nomear
      if (sql.indexOf('`rca_id`') !== -1) drop = true
      if (sql.indexOf('`televendas_id`') !== -1) drop = true
      if (sql.indexOf('`responsavel_comercial_digital_id`') !== -1) drop = true
      if (!drop) kept.push(sql)
    }
    partners.indexes = kept
    app.save(partners)
  },
  (app) => {
    // Down (best-effort): recria a relação -> users e restaura o backup *_old.
    try {
      var partners = app.findCollectionByNameOrId('partners')
      var names = ['rca_id', 'televendas_id', 'responsavel_comercial_digital_id']
      for (var n = 0; n < names.length; n++) {
        var name = names[n]
        var field = partners.fields.getByName(name)
        if (!field || field.type !== 'text') continue
        var oldName = name + '_old'
        partners.fields.removeByName(name)
        partners.fields.add(
          new RelationField({
            name: name,
            collectionId: '_pb_users_auth_',
            maxSelect: 1,
            cascadeDelete: false,
          }),
        )
        app.save(partners)
        var rows = []
        try {
          rows = app.findRecordsByFilter('partners', oldName + " != ''", '-updated', -1, 0)
        } catch (err) {
          rows = []
        }
        for (var i = 0; i < rows.length; i++) {
          var rec = rows[i]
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
