// cadastro_code_next_redes.js — Código de rede sequencial de 4 dígitos
// (0001, 0002, …), gerado automaticamente, NUNCA editável. Mesmo padrão
// atômico da rota de representantes: contador na coleção numerations,
// reposicionado pelo maior código já gravado em client_networks. Lógica
// inline no callback (limitação do JSVM: callbacks não referenciam funções
// de nível superior).
routerAdd(
  'GET',
  '/backend/v1/cadastro-code/redes/next',
  (e) => {
    try {
      const docType = 'client_networks'
      // 1) Reposiciona o contador pelo maior código numérico já gravado
      //    (padrão oficial: 4 dígitos numéricos puros).
      let maxNum = 0
      const used = new Set()
      try {
        const recs = $app.findRecordsByFilter('client_networks', 'code != ""', '', 500, 0)
        for (let i = 0; i < recs.length; i++) {
          const raw = String(recs[i].get('code') || '').trim()
          if (!raw) continue
          if (!/^\d{4}$/.test(raw)) continue
          used.add(raw)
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
      // 3) Nunca devolve um número já usado (ex.: rede importada com 0003)
      while (used.has(String(seq).padStart(4, '0'))) {
        seq++
      }
      counter.set('next_number', seq + 1)
      $app.save(counter)

      const number = String(seq).padStart(4, '0')
      return e.json(200, { number: number, sequence: seq })
    } catch (err) {
      $app.logger().error('network code generation failed', 'error', String(err))
      return e.json(500, { error: 'Falha ao gerar codigo da rede' })
    }
  },
  $apis.requireAuth(),
)
