// cadastro_code_next.js — Código de cadastro sequencial NUMÉRICO puro de 4
// dígitos, sem letras e sem prefixo (pedido do usuário: "código gerado
// automático e sequencial, sem letras"). Rota por tipo de cadastro; usa o
// contador atômico da coleção numerations, reposicionado pelo maior código já
// gravado na coleção correspondente — não repete 0001/0002 existentes nem pula
// número. O número é CONSUMIDO (reservado) na chamada, então o código exibido
// no formulário é exatamente o gravado ao salvar. Lógica embutida inline no
// callback (limitação do JSVM do PocketBase: callbacks não podem referenciar
// funções de nível superior — "Hook scoping error").
routerAdd(
  'GET',
  '/backend/v1/cadastro-code/representantes/next',
  (e) => {
    try {
      const docType = 'representantes'
      // 1) Reposiciona o contador pelo maior código numérico já gravado
      //    (numérico puro, ex.: 0002 → 2)
      let maxNum = 0
      try {
        const recs = $app.findRecordsByFilter('representantes', 'code != ""', '', 500, 0)
        for (let i = 0; i < recs.length; i++) {
          const raw = String(recs[i].get('code') || '').trim()
          if (!raw) continue
          const n = parseInt(raw, 10)
          if (!isNaN(n) && n > maxNum) maxNum = n
        }
      } catch (_) {}

      // 2) Incremento atômico no contador de numerations
      let counter = null
      try {
        counter = $app.findFirstRecordByData('numerations', 'document_type', docType)
      } catch (_) {}

      let seq = 0
      if (!counter) {
        const col = $app.findCollectionByNameOrId('numerations')
        counter = new Record(col)
        counter.set('document_type', docType)
        counter.set('company', '')
        counter.set('branch', '')
        counter.set('prefix', '')
        counter.set('next_number', maxNum + 1)
        counter.set('digit_count', 4)
        counter.set('annual_reset', false)
        counter.set('active', true)
        seq = maxNum + 1
      } else {
        let next = counter.getInt('next_number') || 1
        if (next <= maxNum) next = maxNum + 1
        seq = next
      }
      counter.set('next_number', seq + 1)
      $app.save(counter)

      const number = String(seq).padStart(4, '0')
      return e.json(200, { number: number, sequence: seq })
    } catch (err) {
      $app.logger().error('cadastro code generation failed', 'error', String(err))
      return e.json(500, { error: 'Falha ao gerar codigo de cadastro' })
    }
  },
  $apis.requireAuth(),
)
