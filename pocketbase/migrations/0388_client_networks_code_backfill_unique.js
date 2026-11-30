// Migration 0388 — Corretiva aditiva (padrão 0368/0371) para a migração 0387
// (Redes de Clientes). O índice único do campo code em client_networks falhou
// porque a coleção já tinha registros com o MESMO valor vazio ('') na coluna
// code. Esta migração, idempotente:
//   1. garante os campos da 0387 (code, manager_ids, purchase_contacts,
//      price_table_ids) que possam não ter sido criados quando a 0387 falhou;
//   2. normaliza registros existentes: code vazio/duplicado recebe código
//      único sequencial iniciando em 0001 (regra do usuário: sequencial
//      iniciando em 1), preservando códigos já válidos;
//   3. só ao final cria o índice único idx_client_networks_code_unique.
// Migração já aplicada não pode ser deletada — corrigir sempre aditivamente.
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('client_networks')

    // --- 1) Campos (reaproveita o spec da 0387, idempotente) ---
    if (!col.fields.getByName('code')) {
      col.fields.add(new TextField({ name: 'code', max: 10 }))
    }
    if (!col.fields.getByName('manager_ids')) {
      col.fields.add(
        new RelationField({
          name: 'manager_ids',
          collectionId: '_pb_users_auth_',
          maxSelect: 20,
          cascadeDelete: false,
        }),
      )
    }
    if (!col.fields.getByName('purchase_contacts')) {
      col.fields.add(new JSONField({ name: 'purchase_contacts', maxSize: 2000000 }))
    }
    if (!col.fields.getByName('price_table_ids')) {
      col.fields.add(
        new RelationField({
          name: 'price_table_ids',
          collectionId: app.findCollectionByNameOrId('price_tables').id,
          maxSelect: 50,
          cascadeDelete: false,
        }),
      )
    }
    app.save(col)

    // --- 2) Backfill de códigos únicos (idempotente) ---
    // Executa sobre os DADOS (via unmanaged), não sobre o schema. Só preenche
    // code vazio ou duplicado; códigos válidos existentes são preservados.
    const seen = {}
    let nextSeq = 1
    try {
      const recs = app.findRecordsByFilter('client_networks', '', '-created', 0, 0)
      // primeiro passo: inventaria códigos já em uso
      for (let i = 0; i < recs.length; i++) {
        const raw = String(recs[i].get('code') || '').trim()
        if (raw) seen[raw] = true
      }
      for (let i = 0; i < recs.length; i++) {
        const rec = recs[i]
        const raw = String(rec.get('code') || '').trim()
        if (raw && !seen['dup_' + raw]) {
          // primeiro dono de um código não vazio: marca como usado
          seen['dup_' + raw] = true
          continue
        }
        // code vazio ou repetido: gera o próximo código disponível iniciando em 1
        let candidate = ''
        while (true) {
          candidate = String(nextSeq).padStart(4, '0')
          nextSeq++
          if (!seen[candidate] && !seen['dup_' + candidate]) break
        }
        seen[candidate] = true
        seen['dup_' + candidate] = true
        rec.set('code', candidate)
        app.save(rec)
      }
    } catch (err) {
      throw new Error('backfill de codigos em client_networks falhou: ' + String(err))
    }

    // --- 2b) Contador em numerations alinhado com o maior código gravado ---
    // Mesmo padrão do hook cadastro_code_next_redes.js: document_type
    // 'client_networks', 4 dígitos, next_number = maior código + 1.
    // Garante também o valor 'client_networks' no enum document_type.
    try {
      let maxNum = 0
      const written = app.findRecordsByFilter('client_networks', '', '', 0, 0)
      for (let i = 0; i < written.length; i++) {
        const raw = String(written[i].get('code') || '').trim()
        if (/^\d{4}$/.test(raw)) {
          const n = parseInt(raw, 10)
          if (!isNaN(n) && n > maxNum) maxNum = n
        }
      }
      const numCol = app.findCollectionByNameOrId('numerations')
      const dtField = numCol.fields.getByName('document_type')
      if (dtField && dtField.values && dtField.values.indexOf('client_networks') === -1) {
        try {
          dtField.values.push('client_networks')
          app.save(numCol)
        } catch (_) {}
      }
      let counter = null
      try {
        counter = app.findFirstRecordByData('numerations', 'document_type', 'client_networks')
      } catch (_) {}
      if (!counter) {
        counter = new Record(numCol)
        counter.set('document_type', 'client_networks')
        counter.set('company', '')
        counter.set('branch', '')
        counter.set('prefix', '')
        counter.set('digit_count', 4)
        counter.set('annual_reset', false)
        counter.set('active', true)
      }
      const curNext = counter.getInt('next_number') || 0
      if (curNext <= maxNum) counter.set('next_number', maxNum + 1)
      app.save(counter)
    } catch (_) {}

    // --- 3) Índice único do código — só depois dos dados normalizados ---
    try {
      col.addIndex('idx_client_networks_code_unique', true, 'code', '')
    } catch (_) {}
    try {
      col.addIndex('idx_client_networks_price_tables', false, 'price_table_ids', '')
    } catch (_) {}
    app.save(col)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('client_networks')
      try {
        col.removeIndex('idx_client_networks_code_unique')
      } catch (_) {}
      try {
        col.removeIndex('idx_client_networks_price_tables')
      } catch (_) {}
      app.save(col)
    } catch (_) {}
  },
)
