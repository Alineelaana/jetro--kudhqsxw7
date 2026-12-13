import { useCallback, useState } from 'react'
import pb from '@/lib/pocketbase/client'
import {
  DialogVisualizacaoDocumento,
  type DocumentoConsulta,
} from '@/components/comissao/comissao-analitica-dialogs'

// Padrão compartilhado de abertura de pedido do Relatório de FLEX (tabela
// principal e detalhe dos gráficos): busca em sales_orders por order_number e
// abre o MESMO dialog de consulta de documento da Comissão Analítica
// (DialogVisualizacaoDocumento) renderizado sobre a própria tela — sem troca
// de rota; filtros, página e rolagem ficam preservados. A busca não derruba a
// tela: pedido não encontrado abre o dialog com as informações disponíveis
// (código/id); a busca não deve ir a campo nenhum com aspas sem escapar.
export function usePedidoDialog() {
  const [documento, setDocumento] = useState<DocumentoConsulta | null>(null)
  const [dialogPedidoAberto, setDialogPedidoAberto] = useState(false)
  const [buscandoPedido, setBuscandoPedido] = useState<string | null>(null)

  const abrirPedido = useCallback(async (numeroPedido: string) => {
    const codigo = numeroPedido.trim()
    if (!codigo) return
    setBuscandoPedido(codigo)
    let dados: Record<string, unknown> | null = null
    try {
      dados = (await pb
        .collection('sales_orders')
        .getFirstListItem(`order_number = "${codigo.replace(/"/g, '\\"')}"`)) as Record<
        string,
        unknown
      >
    } catch {
      // Pedido não encontrado: abre o dialog com as informações disponíveis
    }
    setDocumento({ tipo: 'pedido', codigo, dados })
    setDialogPedidoAberto(true)
    setBuscandoPedido(null)
  }, [])

  const elementos = (
    <DialogVisualizacaoDocumento
      documento={documento}
      open={dialogPedidoAberto}
      onOpenChange={setDialogPedidoAberto}
    />
  )

  return { abrirPedido, buscandoPedido, dialogPedido: elementos }
}
