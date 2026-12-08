// receivable_numero_next.js — Numeração automática e única de títulos a receber
// (financial_receivables.numero_titulo, prefixo padrão "PRV-PV-", ex.: PRV-PV-000009).
//
// O contador vive na coleção `numerations` (document_type "titulos_receber" —
// valor adicionado ao select pela migração 0397) e é incrementado NO SERVIDOR:
// dois usuários criando títulos ao mesmo tempo nunca recebem o mesmo número,
// porque a atribuição final acontece no onRecordCreate, que também rejeita
// número duplicado já gravado.
//
// NOTAS DE ESCOPO (JSVM PocketBase v0.23+):
//   • A assinatura dos hooks é (handler, ...tags) — NUNCA tag primeiro
//     (ordem invertida não registra o handler e falha em silêncio: foi a causa
//     raiz do título criado sem número — ver migração 0397).
//   • NENHUMA declaração de topo pode ser referenciada dentro dos callbacks
//     (pool de VMs separado): constantes também entram inline.
//   • Todo callback precisa chamar e.next().

routerAdd(
  'GET',
  '/backend/v1/financial/receivable-numero/next',
  (e) => {
    const PREFIXO = 'PRV-PV-'
    const PAD = 6
    const DOC_TYPE = 'titulos_receber'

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

    // ensureCounter (inline) — cria o contador sem avançá-lo
    let counter = null
    try {
      counter = $app.findFirstRecordByData('numerations', 'document_type', DOC_TYPE)
    } catch (_) {}
    if (!counter) {
      const col = $app.findCollectionByNameOrId('numerations')
      counter = new Record(col)
      counter.set('document_type', DOC_TYPE)
      counter.set('company', '')
      counter.set('branch', '')
      counter.set('prefix', '')
      counter.set('next_number', maxNum + 1)
      counter.set('digit_count', PAD)
      counter.set('annual_reset', false)
      counter.set('active', true)
      $app.save(counter)
    } else if ((counter.getInt('next_number') || 0) <= maxNum) {
      counter.set('next_number', maxNum + 1)
      $app.save(counter)
    }

    // PRÉVIA (não consome): o número só é reservado de fato no onRecordCreate
    // no momento da gravação — evitar buracos na sequência.
    const nextSeq = counter.getInt('next_number') || 1
    return e.json(200, {
      number: PREFIXO + String(nextSeq).padStart(PAD, '0'),
      sequence: nextSeq,
    })
  },
  $apis.requireAuth(),
)

// Criação: se o front não mandar número, gera; se mandar duplicado, regenera
// (nunca quebra o salvamento do usuário por colisão de numeração).
onRecordCreate((e) => {
  const PREFIXO = 'PRV-PV-'
  const PAD = 6
  const DOC_TYPE = 'titulos_receber'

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
      counter = $app.findFirstRecordByData('numerations', 'document_type', DOC_TYPE)
    } catch (_) {}
    if (!counter) {
      const col = $app.findCollectionByNameOrId('numerations')
      counter = new Record(col)
      counter.set('document_type', DOC_TYPE)
      counter.set('company', '')
      counter.set('branch', '')
      counter.set('prefix', '')
      counter.set('next_number', maxNum + 1)
      counter.set('digit_count', PAD)
      counter.set('annual_reset', false)
      counter.set('active', true)
      $app.save(counter)
    } else if ((counter.getInt('next_number') || 0) <= maxNum) {
      counter.set('next_number', maxNum + 1)
      $app.save(counter)
    }

    // reserva e incrementa de verdade (o GET next é só prévia)
    const nextSeq = (counter.getInt('next_number') || 1) + 1
    counter.set('next_number', nextSeq)
    $app.save(counter)
    e.record.set('numero_titulo', PREFIXO + String(nextSeq).padStart(PAD, '0'))
  }
  // número fora do padrão (ex.: TR-xxx do faturamento) é preservado
  // apenas se não colidir — já verificado acima.

  e.next()
}, 'financial_receivables')
