/// <reference path="../pb_data/types.d.ts" />
///
/// Migração 0384 — Aditiva e idempotente: campos marca/fornecedor em flex_movements
///
/// O Relatório de FLEX (tela /admin/comercial/relatorio-flex) filtra movimentos
/// por marca e fornecedor. A 0371 criou flex_movements SEM esses campos —
/// qualquer filtro por eles retornava 400 ("missing column"). Esta migração:
///  1. adiciona os campos TEXT marca e fornecedor (se ainda não existirem);
///  2. backfill: para cada movimento sem marca/fornecedor, tenta localizar o
///     pedido de venda vinculado (pedido_huram, depois pedido_fv) e copiar
///     marca/fornecedor do item correspondente; se não localizar o item exato,
///     usa a marca/fornecedor do primeiro item do pedido como aproximação.
///     Quando não há vínculo possível, os campos ficam vazios (filtro "Todos"
///     os inclui, comportamento esperado no relatório).
///
migrate(
  (app) => {
    let movCol = null
    try {
      movCol = app.findCollectionByNameOrId('flex_movements')
    } catch (err) {
      console.log('0384 skip: flex_movements não existe (0371 não aplicada?)')
      return
    }

    let added = false
    if (!movCol.fields.getByName('marca')) {
      movCol.fields.add(
        new Field({
          type: 'text',
          name: 'marca',
          required: false,
          presentable: false,
        }),
      )
      added = true
      console.log('0384 added flex_movements.marca')
    }
    if (!movCol.fields.getByName('fornecedor')) {
      movCol.fields.add(
        new Field({
          type: 'text',
          name: 'fornecedor',
          required: false,
          presentable: false,
        }),
      )
      added = true
      console.log('0384 added flex_movements.fornecedor')
    }
    if (added) {
      app.save(movCol)
      console.log('0384 flex_movements atualizada')
    }

    // ---------- Backfill a partir dos pedidos vinculados ----------
    let patched = 0
    let skipped = 0
    const movs = app.findRecordsByFilter(
      'flex_movements',
      'marca = "" && fornecedor = ""',
      '-id',
      500,
      0,
    )
    for (const mov of movs) {
      try {
        const pedidoId = mov.getString('pedido_huram') || mov.getString('pedido_fv')
        if (!pedidoId) {
          skipped++
          continue
        }
        let pedido = null
        try {
          pedido = app.findRecordById('pedidos', pedidoId)
        } catch (e1) {
          try {
            const lista = app.findRecordsByFilter('pedidos', 'numero = {:n}', '', 1, 0, {
              n: pedidoId,
            })
            if (lista.length > 0) pedido = lista[0]
          } catch (e2) {
            pedido = null
          }
        }
        if (!pedido) {
          skipped++
          continue
        }
        // Marca/fornecedor vivem nos itens do pedido (json). Usa o item do
        // movimento quando localizável; senão, o primeiro item como aproximação.
        const itens = pedido.get('itens') || []
        if (!Array.isArray(itens) || itens.length === 0) {
          skipped++
          continue
        }
        const produtoId = mov.getString('produto_id')
        let item = null
        if (produtoId) {
          for (const it of itens) {
            if (
              it &&
              (it.produto_id === produtoId || it.produto === produtoId || it.id === produtoId)
            ) {
              item = it
              break
            }
          }
        }
        if (!item) item = itens[0]
        mov.set('marca', String(item.marca || ''))
        mov.set('fornecedor', String(item.fornecedor || ''))
        app.save(mov)
        patched++
      } catch (err) {
        console.log('0384 backfill erro em ' + mov.id + ': ' + err)
        skipped++
      }
    }
    console.log('0384 backfill concluído: ' + patched + ' atualizados, ' + skipped + ' sem vínculo')
  },
  (app) => {
    // Down: remove os campos adicionados (idempotente)
    try {
      const movCol = app.findCollectionByNameOrId('flex_movements')
      if (movCol.fields.getByName('marca')) movCol.fields.removeByName('marca')
      if (movCol.fields.getByName('fornecedor')) movCol.fields.removeByName('fornecedor')
      app.save(movCol)
    } catch (err) {}
  },
)
