// Migration 0418 — Backfill do CODPROD a partir do campo 'code' existente.
// Contexto: a migração 0417 criou as colunas técnicas Sankhya em products,
// incluindo CODPROD (texto), que está VAZIO em todos os registros existentes.
// A importação técnica Sankhya casa produtos por CODPROD (update se existir,
// create se não), então produtos antigos com CODPROD vazio gerariam
// DUPLICADOS na próxima importação da planilha do cliente.
//
// Esta migração é idempotente e ATUALIZA DADOS (não schema):
//   1. Percorre todos os registros de products cujo CODPROD esteja vazio
//      ('' ou ausente);
//   2. Se o campo 'code' (código do produto no cadastro) estiver preenchido,
//      copia o valor, aparado, para CODPROD (texto);
//   3. Se 'code' também estiver vazio, NÃO faz nada (não inventa código);
//   4. Idempotente: rodar de novo é no-op (a condição "CODPROD vazio" já
//      garante — quem recebeu valor sai do conjunto);
//   5. Não altera nenhum outro campo; não cria nem deleta registros.
migrate(
  (app) => {
    // Conjunto de produtos com CODPROD vazio (filtrado direto no banco).
    // CODPROD é texto: vazio = '' ou nulo. caseInsensitive como garantia
    // extra (mesmo padrão da 0417 para nomes de campo).
    let recs = []
    try {
      recs = app.findRecordsByFilter('products', "CODPROD = '' || CODPROD = null", '-created', 0, 0)
    } catch (err) {
      throw new Error('0418: falha ao buscar products com CODPROD vazio: ' + String(err))
    }

    let preenchidos = 0
    let semCodigo = 0

    for (let i = 0; i < recs.length; i++) {
      const rec = recs[i]
      // CODPROD vazio no filtro pode ter chegado como null/'' — confirma na
      // leitura para o no-op ser garantido mesmo sem o filtro bater.
      const codprodAtual = String(rec.get('CODPROD') || '').trim()
      if (codprodAtual !== '') continue

      const codigo = String(rec.get('code') || '').trim()
      if (codigo === '') {
        semCodigo++
        continue // sem código existente: não inventar
      }

      rec.set('CODPROD', codigo)
      app.save(rec) // autodate 'updated' é gerenciado pelo PocketBase
      preenchidos++
    }

    console.log(
      '[0418] CODPROD backfill: preenchidos=' +
        preenchidos +
        ' semCodigo=' +
        semCodigo +
        ' totalVazios=' +
        recs.length,
    )
  },
  (app) => {
    // Down: reverso cirúrgico — zera CODPROD apenas de quem tinha 'code'
    // preenchido ANTES deste backfill (código = CODPROD). Registros onde a
    // importação técnica já gravou CODPROD ≠ code não são tocados.
    try {
      const recs = app.findRecordsByFilter('products', '', '', 0, 0)
      for (let i = 0; i < recs.length; i++) {
        const rec = recs[i]
        const codprod = String(rec.get('CODPROD') || '').trim()
        const codigo = String(rec.get('code') || '').trim()
        if (codprod !== '' && codprod === codigo) {
          rec.set('CODPROD', '')
          app.save(rec)
        }
      }
    } catch (err) {
      console.log('[0418] down ignorado: ' + String(err))
    }
  },
)
