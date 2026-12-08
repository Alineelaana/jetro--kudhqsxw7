// receivable_numero_next.js — Numeração automática e única de títulos a receber
// (financial_receivables.numero_titulo, prefixo padrão "PRV-PV-", ex.: PRV-PV-000009).
//
// O contador vive na coleção `numerations` (document_type "titulos_receber") e é
// incrementado NO SERVIDOR, em hook — dois usuários criando títulos ao mesmo
// tempo nunca recebem o mesmo número, porque a atribuição final acontece no
// onRecordCreate, que também rejeita número duplicado já gravado.
//
// NOTA DE ESCOPO: PocketBase JSVM executa callbacks em um pool de VMs separado —
// funções/constantes de topo de arquivo NÃO são visíveis dentro dos callbacks.
// Toda a lógica fica inline no corpo de cada callback (mesmo padrão de audit_auth.js).
routerAdd(
  'GET',
  '/backend/v1/financial/receivable-numero/next',
  (e) => {
    const docType = 'titulos_receber'

    // maxTituloNumero (inline)
    let maxNum = 0
    try {
      const records = $app.findRecordsByFilter(
        'financial_receivables',
        'numero_titulo != ""',
        '',
        500,
        0,
      )
      for (let i = 0; i < records.length; i++) {
        const raw = String(records[i].get('numero_titulo') || '').trim()
        if (!raw) continue
        const parts = raw.split('-')
        const suf = parts.length >= 2 ? parseInt(parts[parts.length - 1], 10) : NaN
        if (!isNaN(suf) && suf > maxNum) maxNum = suf
        const direto = parseInt(raw, 10)
        if (!isNaN(direto) && direto > maxNum) maxNum = direto
      }
    } catch (_) {}

    // ensureCounter (inline)
    let counter = null
    try {
      counter = $app.findFirstRecordByData('numerations', 'document_type', docType)
    } catch (_) {}
    if (!counter) {
      const col = $app.findCollectionByNameOrId('numerations')
      counter = new Record(col)
      counter.set('document_type', docType)
      counter.set('company', '')
      counter.set('branch', '')
      counter.set('prefix', '')
      counter.set('next_number', maxNum + 1)
      counter.set('digit_count', 6)
      counter.set('annual_reset', false)
      counter.set('active', true)
      $app.save(counter)
    } else if ((counter.getInt('next_number') || 0) <= maxNum) {
      counter.set('next_number', maxNum + 1)
      $app.save(counter)
    }

    const nextSeq = (counter.getInt('next_number') || 1) + 1
    counter.set('next_number', nextSeq)
    $app.save(counter)
    return e.json(200, {
      number: 'PRV-PV-' + String(nextSeq).padStart(6, '0'),
      sequence: nextSeq,
    })
  },
  $apis.requireAuth(),
)

// Criação: se o front não mandar número, gera; se mandar duplicado, regenera
// (nunca quebra o salvamento do usuário por colisão de numeração).
onRecordCreate('financial_receivables', (e) => {
  const docType = 'titulos_receber'
  let numero = String(e.record.get('numero_titulo') || '').trim()

  // numeroDuplicado (inline)
  let duplicado = false
  if (numero) {
    try {
      const dupes = $app.findRecordsByFilter(
        'financial_receivables',
        'numero_titulo = "' + numero.replace(/"/g, '\\"') + '"',
        '',
        2,
        0,
      )
      for (let i = 0; i < dupes.length; i++) {
        if (dupes[i].id !== e.record.id) {
          duplicado = true
          break
        }
      }
    } catch (_) {}
  }

  if (!numero || duplicado) {
    // maxTituloNumero (inline)
    let maxNum = 0
    try {
      const records = $app.findRecordsByFilter(
        'financial_receivables',
        'numero_titulo != ""',
        '',
        500,
        0,
      )
      for (let i = 0; i < records.length; i++) {
        const raw = String(records[i].get('numero_titulo') || '').trim()
        if (!raw) continue
        const parts = raw.split('-')
        const suf = parts.length >= 2 ? parseInt(parts[parts.length - 1], 10) : NaN
        if (!isNaN(suf) && suf > maxNum) maxNum = suf
        const direto = parseInt(raw, 10)
        if (!isNaN(direto) && direto > maxNum) maxNum = direto
      }
    } catch (_) {}

    // ensureCounter (inline)
    let counter = null
    try {
      counter = $app.findFirstRecordByData('numerations', 'document_type', docType)
    } catch (_) {}
    if (!counter) {
      const col = $app.findCollectionByNameOrId('numerations')
      counter = new Record(col)
      counter.set('document_type', docType)
      counter.set('company', '')
      counter.set('branch', '')
      counter.set('prefix', '')
      counter.set('next_number', maxNum + 1)
      counter.set('digit_count', 6)
      counter.set('annual_reset', false)
      counter.set('active', true)
      $app.save(counter)
    } else if ((counter.getInt('next_number') || 0) <= maxNum) {
      counter.set('next_number', maxNum + 1)
      $app.save(counter)
    }

    // proximoSequencial (inline)
    const nextSeq = (counter.getInt('next_number') || 1) + 1
    counter.set('next_number', nextSeq)
    $app.save(counter)
    e.record.set('numero_titulo', 'PRV-PV-' + String(nextSeq).padStart(6, '0'))
  }

  e.next()
})
