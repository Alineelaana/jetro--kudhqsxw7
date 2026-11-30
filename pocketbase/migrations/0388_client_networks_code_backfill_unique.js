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
      const recs = $app.findRecordsByFilter('client_networks', '', '-created', 0, 0)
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
        $app.save(rec)
      }
    } catch (err) {
      throw new Error('backfill de codigos em client_networks falhou: ' + String(err))
    }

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
