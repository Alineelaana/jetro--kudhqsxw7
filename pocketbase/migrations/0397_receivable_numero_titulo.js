// 0397_receivable_numero_titulo.js — Numeração automática de títulos a receber.
//
// Causa raiz do bug (título SAF TECNOLOGIA criado sem número):
//   1) o campo document_type da coleção numerations é um SELECT com valores
//      fixos e "titulos_receber" não existia nele → o save do contador no hook
//      falhava com "Invalid value titulos_receber" (rota next retornava erro);
//   2) o hook receivable_numero_next.js registrava o onRecordCreate com a
//      ordem de argumentos invertida (tag primeiro) — o handler nunca foi
//      registrado e a criação passou sem preencher o número.
// Esta migração: adiciona "titulos_receber" ao select, cria o contador
// global idempotente e backfila títulos gravados sem número (o título do
// SAF TECNOLOGIA, id 9wt9obyot46iz0t), mantendo a sequência PRV-PV-00000X.
migrate(
  (app) => {
    // 1) adiciona o valor de select (idempotente)
    try {
      const col = app.findCollectionByNameOrId('numerations')
      const field = col.fields.getByName('document_type')
      const values = Array.from(field.values || [])
      if (!values.includes('titulos_receber')) {
        values.push('titulos_receber')
        field.values = values
        app.save(col)
        console.log('0397: valor titulos_receber adicionado a numerations.document_type')
      }
    } catch (err) {
      console.log('0397: falha ao atualizar select document_type: ' + err)
    }

    // 2) máximo sufixo já usado em financial_receivables (idempotente)
    let maxNum = 0
    try {
      const comNumero = app.findRecordsByFilter(
        'financial_receivables',
        'numero_titulo != ""',
        '',
        500,
        0,
      )
      for (let i = 0; i < comNumero.length; i++) {
        const raw = String(comNumero[i].get('numero_titulo') || '').trim()
        if (!raw) continue
        const parts = raw.split('-')
        const suf = parts.length >= 2 ? parseInt(parts[parts.length - 1], 10) : NaN
        if (!isNaN(suf) && suf > maxNum) maxNum = suf
      }
    } catch (err) {
      console.log('0397: falha ao calcular máximo de numero_titulo: ' + err)
    }

    // 3) contador global titulos_receber (idempotente)
    let proximo = maxNum + 1
    try {
      let counter = null
      try {
        counter = app.findFirstRecordByData('numerations', 'document_type', 'titulos_receber')
      } catch (_) {}
      if (!counter) {
        const col = app.findCollectionByNameOrId('numerations')
        counter = new Record(col)
        counter.set('document_type', 'titulos_receber')
        counter.set('company', '')
        counter.set('branch', '')
        counter.set('prefix', '')
        counter.set('next_number', proximo)
        counter.set('digit_count', 6)
        counter.set('annual_reset', false)
        counter.set('active', true)
        app.save(counter)
        console.log('0397: contador titulos_receber criado com next_number=' + proximo)
      } else if ((counter.getInt('next_number') || 0) <= maxNum) {
        counter.set('next_number', maxNum + 1)
        app.save(counter)
      }
      proximo = counter.getInt('next_number') || proximo
    } catch (err) {
      console.log('0397: falha ao garantir contador titulos_receber: ' + err)
    }

    // 4) backfill: títulos gravados SEM numero_titulo recebem número na
    //    sequência (idempotente — reexecutar não duplica nem renumera).
    try {
      const semNumero = app.findRecordsByFilter(
        'financial_receivables',
        'numero_titulo = ""',
        'created',
        500,
        0,
      )
      for (let i = 0; i < semNumero.length; i++) {
        const rec = semNumero[i]
        const seq = proximo + i
        const numero = 'PRV-PV-' + String(seq).padStart(6, '0')
        rec.set('numero_titulo', numero)
        app.save(rec)
        console.log(
          '0397: backfill numero_titulo=' + numero + ' para ' + String(rec.get('cliente') || ''),
        )
      }
    } catch (err) {
      console.log('0397: falha no backfill de numero_titulo: ' + err)
    }
  },
  (app) => {
    // down: remove o valor do select e o contador criado (backfill fica —
    // os números gravados são dados reais e não são destruídos).
    try {
      const col = app.findCollectionByNameOrId('numerations')
      const field = col.fields.getByName('document_type')
      const values = Array.from(field.values || []).filter((v) => v !== 'titulos_receber')
      field.values = values
      app.save(col)
    } catch (_) {}
    try {
      const counters = app.findRecordsByFilter(
        'numerations',
        'document_type = "titulos_receber"',
        '',
        10,
        0,
      )
      for (const c of counters) {
        try {
          app.delete(c)
        } catch (_) {}
      }
    } catch (_) {}
  },
)
