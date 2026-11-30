import React, { useState, useEffect, useMemo } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Lock,
  Building,
  DollarSign,
  Package,
  Truck,
  FileCheck,
  History,
  Info,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/hooks/use-auth'
import { useSystemParams } from '@/hooks/use-system-params'
import {
  getClients,
  getSalespeople,
  getCarriers,
  getPriceTableList,
  getPaymentConditions,
  getPaymentMethods,
  createSalesOrder,
  updateSalesOrder,
  getNextSalesNumber,
  logSalesAudit,
} from '@/services/sales'
import { submitOrderForApproval } from '@/services/order-approvals'
import { getProducts } from '@/services/products'
import pb from '@/lib/pocketbase/client'
import { COMMERCIAL_ANALYSIS_PENDING_REASON } from '@/lib/commercial-discount-config'
import { BONIFICACAO_PENDING_REASON } from '@/lib/commercial-release-config'
import {
  checkBonificacaoLink,
  sameDay,
  sameNetwork,
  type BonificacaoLinkCheck,
} from '@/lib/bonificacao-rules'
import { sameNetworkExtended, type ClientNetworkLite } from '@/lib/bonificacao-rules-networks'
import {
  FLEX_PENDING_REASON,
  isNaturezaAutorizada,
  validateFlexItems,
  type FlexValidationResult,
} from '@/lib/flex-rules'

import { FREIGHT_TYPES, type SalesOrder, type SalesOrderItem } from '@/lib/sales-types'
import {
  fiscalCfopService,
  resolveCfopByOperation,
  findMatchingCfop,
  determineCfop,
} from '@/lib/fiscal-cfop-service'
import { StandardOrderHeader } from './standard-order-header'
import { StandardOrderSummary } from './standard-order-summary'
import { StandardOrderActions } from './standard-order-actions'
import {
  validateSalesOrder,
  calculateItemMargin,
  normalizeSalesOrderStatus,
  type SalesItemRuleInput,
  type SalesPartnerCreditInfo,
} from '@/lib/order-sales-rules'

interface Props {
  open: boolean
  onOpenChange: (v: boolean) => void
  order: SalesOrder | null
  onSaved: () => void
}

interface ItemRow extends SalesOrderItem {
  cfop?: string
  cost_average?: string // Somente leitura
  cost_replacement?: string // Somente leitura
  ncm?: string
  margin_percent?: string
  flex?: string // Percentual de FLEX aplicado ao item
}

const emptyItem: ItemRow = {
  code: '',
  product: '',
  unit: 'UN',
  quantity: '1',
  available_stock: '0',
  table_price: '0',
  unit_price: '0',
  discount: '0',
  addition: '0',
  total: '0',
  margin: '0',
  situation: 'OK',
  cfop: '5102',
  cost_average: '0',
  cost_replacement: '0',
  ncm: '',
  margin_percent: '0',
  flex: '0',
}

/**
 * Mapeia o tipo de operação do formulário para a natureza usada nas regras
 * (users.naturezas_autorizadas): "Venda Padrão" → venda, "Bonificação" →
 * bonificacao, "Consumo Próprio" → consumo_proprio. Qualquer variação com
 * "bonifica" é tratada como bonificação.
 */
const mapNaturezaPedido = (operationType?: string): string => {
  const t = (operationType || '').trim().toLowerCase()
  if (t.includes('bonifica')) return 'bonificacao'
  if (t.includes('consumo')) return 'consumo_proprio'
  return 'venda'
}

export function SalesOrderStandardEditor({ open, onOpenChange, order, onSaved }: Props) {
  const { user } = useAuth()
  const { getParamNumber } = useSystemParams()
  const maxDiscountParam = getParamNumber('Vendas', 'max_discount', 15)
  const minMarginParam = getParamNumber('Vendas', 'min_margin', 10)

  const [activeTab, setActiveTab] = useState('geral')
  const [saving, setSaving] = useState(false)
  const [clients, setClients] = useState<Array<Record<string, unknown>>>([])
  const [products, setProducts] = useState<Array<Record<string, unknown>>>([])
  const [salespeople, setSalespeople] = useState<Array<Record<string, unknown>>>([])
  const [carriers, setCarriers] = useState<Array<Record<string, unknown>>>([])
  const [priceTables, setPriceTables] = useState<Array<Record<string, unknown>>>([])
  const [payConditions, setPayConditions] = useState<Array<Record<string, unknown>>>([])
  const [payMethods, setPayMethods] = useState<Array<Record<string, unknown>>>([])
  // Redes de clientes (client_networks): base do sameNetworkExtended na
  // validação da bonificação e da exclusividade de tabela de preço por rede.
  const [clientNetworks, setClientNetworks] = useState<ClientNetworkLite[]>([])

  // Estado do formulário
  const [form, setForm] = useState<Record<string, string>>({})
  const [items, setItems] = useState<ItemRow[]>([{ ...emptyItem }])

  // Flag users.pode_desconto_acima do vendedor do pedido (regra Gran Romano):
  // com a marca, desconto acima do limite grava o pedido pendente de análise
  // comercial; sem a marca, o motor bloqueia o item.
  const [sellerCanAbove, setSellerCanAbove] = useState(false)

  // Autorização de naturezas (users.autorizado_digitar_pedidos +
  // users.naturezas_autorizadas, migração 0383): natureza não autorizada
  // bloqueia a gravação do pedido ("venda" é sempre autorizada).
  const [autorizadoDigitar, setAutorizadoDigitar] = useState(false)
  const [naturezasAutorizadas, setNaturezasAutorizadas] = useState<string[]>([])

  // Limite de FLEX por item da empresa do pedido (empresas.flex_percent_limite,
  // migração 0386; fallback 10). Lido via GET /flex-config quando a empresa é
  // do grupo Gran Romano (única com a regra FLEX, igual ao backend).
  const [flexLimitePercent, setFlexLimitePercent] = useState(10)
  // Id da empresa resolvida por marca_nome_exibicao — passado ao
  // validateFlexItems para aplicar a regra só nas empresas do grupo Gran Romano.
  const [flexEmpresaId, setFlexEmpresaId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const sellerName = (form.salesperson_name || '').trim()
    if (!sellerName) {
      setSellerCanAbove(false)
      return
    }
    const loadSellerFlag = async () => {
      try {
        let flag = false
        const vend = salespeople.find((v) => String(v.name || '') === sellerName)
        const respUser = vend ? String(vend.responsible_user || '') : ''
        if (respUser) {
          try {
            const u = await pb.collection('users').getOne(respUser)
            flag = Boolean((u as Record<string, unknown>).pode_desconto_acima)
          } catch {
            /* vendedor sem usuário vinculado */
          }
        }
        if (!flag) {
          const safe = sellerName.replace(/"/g, '')
          const list = await pb.collection('users').getList(1, 1, {
            filter: `name = "${safe}" && pode_desconto_acima = true`,
          })
          flag = list.items.length > 0
        }
        if (!cancelled) setSellerCanAbove(flag)
      } catch {
        if (!cancelled) setSellerCanAbove(false)
      }
    }
    loadSellerFlag()
    return () => {
      cancelled = true
    }
  }, [form.salesperson_name, salespeople])

  // Carrega autorização de naturezas do VENDEDOR do pedido (responsible_user
  // do cadastro de vendedores, mesmo vínculo usado pela marca de desconto).
  useEffect(() => {
    let cancelled = false
    const sellerName = (form.salesperson_name || '').trim()
    if (!sellerName) {
      if (!cancelled) {
        setAutorizadoDigitar(false)
        setNaturezasAutorizadas([])
      }
      return
    }
    const loadNaturezas = async () => {
      try {
        const vend = salespeople.find((v) => String(v.name || '') === sellerName)
        const respUser = vend ? String(vend.responsible_user || '') : ''
        if (!respUser) {
          if (!cancelled) {
            setAutorizadoDigitar(false)
            setNaturezasAutorizadas([])
          }
          return
        }
        const u = (await pb.collection('users').getOne(respUser)) as Record<string, unknown>
        if (cancelled) return
        setAutorizadoDigitar(Boolean(u.autorizado_digitar_pedidos))
        const nats = Array.isArray(u.naturezas_autorizadas)
          ? (u.naturezas_autorizadas as unknown[]).map((n) => String(n || ''))
          : []
        setNaturezasAutorizadas(nats)
      } catch {
        if (!cancelled) {
          setAutorizadoDigitar(false)
          setNaturezasAutorizadas([])
        }
      }
    }
    loadNaturezas()
    return () => {
      cancelled = true
    }
  }, [form.salesperson_name, salespeople])

  // Limite de FLEX por item: empresa do pedido (form.company) quando GR,
  // via GET /backend/v1/erp/flex-config (mesma rota da tela Saldo FLEX).
  useEffect(() => {
    let cancelled = false
    const empresaNome = (form.company || '').trim()
    if (!empresaNome) return
    const loadFlexLimite = async () => {
      try {
        const emp = await pb
          .collection('empresas')
          .getFirstListItem(`marca_nome_exibicao = "${empresaNome.replace(/"/g, '')}"`)
          .catch(() => null)
        if (!emp) {
          if (!cancelled) {
            setFlexLimitePercent(10)
            setFlexEmpresaId(null)
          }
          return
        }
        if (!cancelled) setFlexEmpresaId(emp.id)
        const res = await pb.send<{
          flex_percent_limite?: number
        }>('/backend/v1/erp/flex-config?empresa_id=' + encodeURIComponent(emp.id), {})
        if (!cancelled) {
          const lim = Number(res.flex_percent_limite)
          setFlexLimitePercent(isNaN(lim) || lim <= 0 ? 10 : lim)
        }
      } catch {
        if (!cancelled) {
          setFlexLimitePercent(10)
          setFlexEmpresaId(null)
        }
      }
    }
    loadFlexLimite()
    return () => {
      cancelled = true
    }
  }, [form.company])
  const [selectedPartner, setSelectedPartner] = useState<Record<string, unknown> | null>(null)
  const [validationErrors, setValidationErrors] = useState<string[]>([])
  const [validationWarnings, setValidationWarnings] = useState<string[]>([])
  const [approvalReasons, setApprovalReasons] = useState<string[]>([])

  // Carrega listas de apoio
  useEffect(() => {
    if (open) {
      Promise.all([
        getProducts().catch(() => []),
        getClients().catch(() => []),
        getSalespeople().catch(() => []),
        getCarriers().catch(() => []),
        getPriceTableList().catch(() => []),
        getPaymentConditions().catch(() => []),
        getPaymentMethods().catch(() => []),
      ]).then(([prods, cls, sps, cars, pts, pcs, pms]) => {
        setProducts(prods as Array<Record<string, unknown>>)
        setClients(cls)
        setSalespeople(sps)
        setCarriers(cars)
        setPriceTables(pts)
        setPayConditions(pcs)
        setPayMethods(pms)
      })

      if (order) {
        setForm({
          id: order.id,
          order_number: order.order_number,
          client_id: order.client_id || '',
          client_name: order.client_name || '',
          company: order.company || 'DEC Eldorado',
          branch: order.branch || 'Matriz',
          operation_type: order.operation_type || 'Venda Mercadoria',
          salesperson_name: order.salesperson_name || '',
          price_table_id: order.price_table_id || '',
          payment_condition: order.payment_condition || '',
          payment_method: order.payment_method || '',
          delivery_date: order.delivery_date || '',
          carrier_name: order.carrier_name || '',
          freight_type: order.freight_type || 'CIF',
          delivery_address: order.delivery_address || '',
          cost_center: order.cost_center || 'COMERCIAL',
          internal_notes: order.internal_notes || '',
          fiscal_notes: order.fiscal_notes || '',
          freight_value: order.freight_value || '0',
          insurance_value: order.insurance_value || '0',
          other_expenses: order.other_expenses || '0',
          status: order.status || 'Rascunho',
          channel: (order as unknown as { channel?: string }).channel || 'Direto',
          customer_cnpj: (order as unknown as { customer_cnpj?: string }).customer_cnpj || '',
          bonificacao: (order as unknown as { bonificacao?: boolean }).bonificacao ? 'true' : '',
          linked_order_number:
            (order as unknown as { linked_order_number?: string }).linked_order_number || '',
          customer_ie: (order as unknown as { customer_ie?: string }).customer_ie || '',
          customer_email: (order as unknown as { customer_email?: string }).customer_email || '',
          customer_phone: (order as unknown as { customer_phone?: string }).customer_phone || '',
        })
        const parsedItems: ItemRow[] = (order.items || []).map((it) => ({
          ...emptyItem,
          ...it,
          cfop: (it as unknown as { cfop?: string }).cfop || '5102',
          cost_average: (it as unknown as { cost_average?: string }).cost_average || '0',
          cost_replacement:
            (it as unknown as { cost_replacement?: string }).cost_replacement || '0',
        }))
        setItems(parsedItems.length > 0 ? parsedItems : [{ ...emptyItem }])
      } else {
        setForm({
          order_number: '',
          company: 'DEC Eldorado',
          branch: 'Matriz',
          operation_type: 'Venda Padrão',
          freight_type: 'CIF',
          freight_value: '0',
          insurance_value: '0',
          other_expenses: '0',
          status: 'Rascunho',
          channel: 'Direto',
          bonificacao: '',
          linked_order_number: '',
        })
        setItems([{ ...emptyItem }])
        setSelectedPartner(null)
      }
      setValidationErrors([])
      setValidationWarnings([])
      setApprovalReasons([])
    }
  }, [open, order])

  // Vincula parceiro selecionado aos dados automáticos
  useEffect(() => {
    if (form.client_id && clients.length > 0) {
      const match = clients.find((c) => c.id === form.client_id)
      if (match) {
        setSelectedPartner(match)
        setForm((prev) => ({
          ...prev,
          client_name:
            (match.full_name as string) || (match.company_name as string) || prev.client_name,
          customer_cnpj: (match.cnpj as string) || (match.cpf as string) || '',
          customer_ie: (match.state_registration as string) || (match.ie as string) || '',
          customer_email: (match.email as string) || '',
          customer_phone: (match.phone as string) || (match.cellphone as string) || '',
          delivery_address:
            prev.delivery_address ||
            `${match.address_street || ''}, ${match.address_number || ''} - ${match.address_neighborhood || ''}, ${match.address_city || ''}/${match.address_state || ''}`,
          price_table_id: prev.price_table_id || (match.price_table_id as string) || '',
          salesperson_name: prev.salesperson_name || (match.salesperson_name as string) || '',
        }))
      }
    }
  }, [form.client_id, clients])

  // Carrega as redes de clientes enquanto o editor está aberto
  useEffect(() => {
    if (!open) return
    let cancelled = false
    pb.collection('client_networks')
      .getFullList({ sort: 'code' })
      .then((rows) => {
        if (cancelled) return
        setClientNetworks(
          (rows as unknown as Array<Record<string, unknown>>).map((n) => ({
            id: String(n.id || ''),
            member_ids: Array.isArray(n.member_ids)
              ? (n.member_ids as unknown[]).map((m) => String(m || ''))
              : [],
          })),
        )
      })
      .catch(() => {
        if (!cancelled) setClientNetworks([])
      })
    return () => {
      cancelled = true
    }
  }, [open])

  // Rede do cliente selecionado (partners.network_id, relation → client_networks)
  const partnerNetworkId = useMemo(
    () => String(((selectedPartner as Record<string, unknown> | null)?.network_id as string) || ''),
    [selectedPartner],
  )

  // TABELA DE PREÇO EXCLUSIVA DE REDE: cliente de uma rede só vê tabelas
  // gerais (sem rede) ou da PRÓPRIA rede. Tabela exclusiva de outra rede
  // fica indisponível no Select.
  const priceTablesPermitidas = useMemo(() => {
    if (!partnerNetworkId) return priceTables
    return priceTables.filter((pt) => {
      const net = String(((pt as Record<string, unknown>).network_id as string) || '')
      return net === '' || net === partnerNetworkId
    })
  }, [priceTables, partnerNetworkId])

  // Seleção gravada que deixou de ser permitida (troca de cliente/rede) é limpa
  useEffect(() => {
    if (!form.price_table_id || !partnerNetworkId || priceTables.length === 0) return
    const pt = priceTables.find((p) => String(p.id || '') === form.price_table_id)
    if (!pt) return
    const net = String(((pt as Record<string, unknown>).network_id as string) || '')
    if (net && net !== partnerNetworkId) {
      setForm((prev) => ({ ...prev, price_table_id: '' }))
      toast.error('Tabela de preço exclusiva de outra rede de clientes — seleção removida.')
    }
  }, [form.price_table_id, partnerNetworkId, priceTables])

  // Cálculos financeiros
  const grossValue = useMemo(() => {
    return items.reduce((s, i) => s + (parseFloat(i.total) || 0), 0)
  }, [items])

  const discountsValue = useMemo(() => {
    return items.reduce((s, i) => s + (parseFloat(i.discount) || 0), 0)
  }, [items])

  const additionsValue = useMemo(() => {
    return items.reduce((s, i) => s + (parseFloat(i.addition) || 0), 0)
  }, [items])

  const freightValue = parseFloat(form.freight_value) || 0
  const insuranceValue = parseFloat(form.insurance_value) || 0
  const expensesValue = parseFloat(form.other_expenses) || 0

  const totalValue = Math.max(
    0,
    grossValue - discountsValue + additionsValue + freightValue + insuranceValue + expensesValue,
  )

  // Margem global consolidada (Custo Médio SOMENTE LEITURA)
  const totalCost = useMemo(() => {
    return items.reduce((s, i) => {
      const qty = parseFloat(i.quantity) || 0
      const costAvg = parseFloat(i.cost_average || '0') || 0
      return s + costAvg * qty
    }, 0)
  }, [items])

  const totalMarginValue = Math.max(0, totalValue - totalCost)
  const totalMarginPercent = totalValue > 0 ? (totalMarginValue / totalValue) * 100 : 0

  // Atualização de item da tabela
  const updateItem = (index: number, field: keyof ItemRow, val: string) => {
    setItems((prev) =>
      prev.map((it, idx) => {
        if (idx !== index) return it
        const next = { ...it, [field]: val }

        // Se alterou o produto, preenche dados mestres oficiais (incluindo custos protegidos)
        if (field === 'product') {
          const prod = products.find((p) => (p.name as string) === val)
          if (prod) {
            next.code = (prod.code as string) || ''
            next.unit = (prod.unit as string) || 'UN'
            next.available_stock = String((prod.stock as number) ?? 0)
            next.table_price = String((prod.price as number) ?? (prod.price as string) ?? '0')
            next.unit_price = String((prod.price as number) ?? (prod.price as string) ?? '0')
            // CUSTO MÉDIO E CUSTO DE REPOSIÇÃO OFICIAIS (SOMENTE LEITURA)
            next.cost_average = String(
              (prod.cost_average as number) ?? (prod.cost_price as number) ?? '0',
            )
            next.cost_replacement = String(
              (prod.last_cost as number) ?? (prod.cost_price as number) ?? '0',
            )
            next.ncm = (prod.ncm as string) || ''

            // Determina CFOP a partir do motor fiscal ativo (não editável à mão)
            const clientUf = (selectedPartner?.address_state as string) || 'ES'
            const isInterestadual = clientUf !== 'ES'
            const isIndustrializado = (prod.item_type as string) === 'produto_acabado'
            const fallbackCfop = isInterestadual
              ? isIndustrializado
                ? '6101'
                : '6102'
              : isIndustrializado
                ? '5101'
                : '5102'
            next.cfop = fallbackCfop

            // Chama motor fiscal assíncrono para resolução precisa por item
            fiscalCfopService
              .determineCfop({
                operacao_codigo: (form.operation_type as string) || 'VENDA_MERCADORIA',
                uf_emitente: 'ES',
                uf_destinatario: clientUf,
                itens: [
                  {
                    codigo: (prod.code as string) || '',
                    descricao: (prod.name as string) || '',
                    procedencia: isIndustrializado ? 'producao_propria' : 'mercadoria_terceiros',
                  },
                ],
              })
              .then((res) => {
                if (res.itens && res.itens[0]?.cfop) {
                  const resolvedCfop = res.itens[0].cfop
                  setItems((currentItems) =>
                    currentItems.map((item, i) =>
                      i === index ? { ...item, cfop: resolvedCfop } : item,
                    ),
                  )
                }
              })
              .catch(() => {
                // Mantém fallback caso serviço não responda
              })
          }
        }

        // Recalcular totais e margens do item
        if (['quantity', 'unit_price', 'discount', 'addition', 'product'].includes(field)) {
          const qty = parseFloat(next.quantity) || 0
          const unitP = parseFloat(next.unit_price) || 0
          const disc = parseFloat(next.discount) || 0
          const add = parseFloat(next.addition) || 0
          const costAvg = parseFloat(next.cost_average || '0') || 0

          const lineTotal = Math.max(0, qty * unitP - disc + add)
          next.total = lineTotal.toFixed(2)

          const marginCalc = calculateItemMargin(unitP, disc, add, qty, costAvg)
          next.margin_percent = marginCalc.marginPercent.toFixed(1)
          next.margin = marginCalc.marginTotal.toFixed(2)

          const avail = parseFloat(next.available_stock) || 0
          next.situation = avail >= qty ? 'OK' : 'Estoque insuficiente'
        }

        return next
      }),
    )
  }

  // Estado de validação do vínculo da bonificação com o pedido de venda
  const [bonifLinkResult, setBonifLinkResult] = useState<BonificacaoLinkCheck | null>(null)
  const [linkValidating, setLinkValidating] = useState(false)

  // Tipo de operação é bonificação? (aceita grafias comuns)
  const isBonificacao = useMemo(() => {
    const t = (form.operation_type || '').trim().toLowerCase()
    return t === 'bonificacao' || t.includes('bonifica')
  }, [form.operation_type])

  // Valida o vínculo da bonificação (pedido de venda existe, mesmo dia, mesma rede)
  const validateBonificacaoLink = async (): Promise<boolean> => {
    if (!isBonificacao) return true
    setLinkValidating(true)
    try {
      const numero = (form.linked_order_number || '').trim()
      if (!numero) {
        setBonifLinkResult({
          valid: false,
          message:
            'Informe o número do pedido de venda vinculado para continuar digitando a bonificação.',
        })
        toast.error(
          'Bonificação exige o número do pedido de venda vinculado. A digitação está bloqueada.',
        )
        return false
      }
      // Busca TODOS os pedidos de venda e valida por número/dia/rede
      let todos: SalesOrder[] = []
      try {
        todos = (await pb.collection('sales_orders').getFullList({
          filter: 'order_type = "venda" || order_type = "" || order_type = "venda_mercadoria"',
        })) as unknown as SalesOrder[]
      } catch {
        todos = (await pb.collection('sales_orders').getFullList({})) as unknown as SalesOrder[]
      }
      const redeCliente = String(
        (selectedPartner as Record<string, unknown> | null)?.rede_clientes_id || '',
      )
      let finalCheck = checkBonificacaoLink({
        bonifClientCnpj: form.customer_cnpj || '',
        bonifClientRede: redeCliente,
        salesOrders: todos,
        linkedOrderNumber: numero,
      })
      // Extensão REDES DE CLIENTES (sameNetworkExtended): o legado olha
      // rede_clientes_id/CNPJ raiz; aqui complementa com partners.network_id —
      // mesmo cliente OU cliente da MESMA rede (client_networks) valida.
      if (!finalCheck.valid) {
        const venda = todos.find(
          (o) =>
            String(o.order_number || '').trim() === numero &&
            String(o.status || '').toLowerCase() !== 'cancelado',
        )
        if (venda) {
          const vendaCliId = String((venda as unknown as { client_id?: string }).client_id || '')
          if (vendaCliId && vendaCliId === (form.client_id || '').trim()) {
            finalCheck = {
              valid: true,
              message: `Pedido de venda nº ${numero} validado: venda do mesmo cliente.`,
              linkedOrder: venda,
            }
          } else {
            const diaVenda = String(
              (venda as unknown as { order_date?: string }).order_date || venda.created || '',
            )
            const diaOk = sameDay(diaVenda, new Date())
            let vendaPartner: Record<string, unknown> | null =
              clients.find((c) => String(c.id || '') === vendaCliId) ?? null
            if (!vendaPartner && vendaCliId) {
              try {
                vendaPartner = (await pb.collection('partners').getOne(vendaCliId)) as Record<
                  string,
                  unknown
                >
              } catch {
                vendaPartner = null
              }
            }
            const redeBonif = partnerNetworkId
            const redeVenda = String(
              (vendaPartner as Record<string, unknown> | null)?.network_id || '',
            )
            const mesmaRedeDireta = redeBonif !== '' && redeBonif === redeVenda
            const estendeu = sameNetworkExtended(
              {
                id: (form.client_id || '').trim(),
                rede_clientes_id: redeCliente,
                customer_cnpj: form.customer_cnpj,
              },
              {
                id: vendaCliId,
                rede_clientes_id: String(
                  (vendaPartner as Record<string, unknown> | null)?.rede_clientes_id || '',
                ),
                customer_cnpj:
                  String((vendaPartner as Record<string, unknown> | null)?.cnpj || '') ||
                  String((vendaPartner as Record<string, unknown> | null)?.cpf || '') ||
                  String((venda as unknown as { customer_cnpj?: string }).customer_cnpj || '') ||
                  '',
              },
              clientNetworks,
            )
            if (diaOk && (estendeu || mesmaRedeDireta)) {
              finalCheck = {
                valid: true,
                message: `Pedido de venda nº ${numero} validado: cliente da mesma rede de clientes.`,
                linkedOrder: venda,
              }
            }
          }
        }
      }
      setBonifLinkResult(finalCheck)
      if (!finalCheck.valid) {
        toast.error(finalCheck.message)
        return false
      }
      toast.success(finalCheck.message)
      return true
    } catch {
      setBonifLinkResult({
        valid: false,
        message: 'Não foi possível validar o pedido de venda vinculado. Tente novamente.',
      })
      return false
    } finally {
      setLinkValidating(false)
    }
  }

  // Executa validação de regras de venda
  const runValidation = () => {
    const partnerCredit: SalesPartnerCreditInfo | null = selectedPartner
      ? {
          id: selectedPartner.id as string,
          name:
            (selectedPartner.full_name as string) || (selectedPartner.company_name as string) || '',
          credit_limit: parseFloat(String(selectedPartner.credit_limit || '0')) || 0,
          credit_situation: (selectedPartner.credit_situation as string) || 'Liberado',
          financial_restriction: Boolean(selectedPartner.financial_restriction),
          block_credit_sales: Boolean(selectedPartner.block_credit_sales),
        }
      : null

    const ruleItems: SalesItemRuleInput[] = items.map((it) => ({
      code: it.code,
      product: it.product,
      unit: it.unit,
      quantity: parseFloat(it.quantity) || 0,
      available_stock: parseFloat(it.available_stock) || 0,
      table_price: parseFloat(it.table_price) || 0,
      unit_price: parseFloat(it.unit_price) || 0,
      discount: parseFloat(it.discount) || 0,
      addition: parseFloat(it.addition) || 0,
      cost_average: parseFloat(it.cost_average || '0') || 0,
      cost_replacement: parseFloat(it.cost_replacement || '0') || 0,
      max_discount_percent: maxDiscountParam,
      min_margin_percent: minMarginParam,
    }))

    const isTerm = !form.payment_condition?.toLowerCase().includes('vista')

    const result = validateSalesOrder({
      partner: partnerCredit,
      items: ruleItems,
      orderTotal: totalValue,
      paymentCondition: form.payment_condition,
      isTermPayment: isTerm,
      systemMaxDiscountPercent: maxDiscountParam,
      systemMinMarginPercent: minMarginParam,
      sellerCanDiscountAbove: sellerCanAbove,
    })

    setValidationErrors(result.errors)
    setValidationWarnings(result.warnings)
    setApprovalReasons(result.approvalReasons)

    if (result.valid) {
      if (result.requiresApproval) {
        toast.warning('Pedido válido com pendências de alçada (requer aprovação).')
      } else {
        toast.success('Pedido validado com sucesso! Nenhuma divergência.')
      }
    } else {
      toast.error(`Existem ${result.errors.length} erro(s) que impedem o avanço do pedido.`)
    }

    return result
  }

  // Ações de persistência com transição segura
  const handleSaveOrder = async (targetStatus: string) => {
    // TABELA DE PREÇO EXCLUSIVA DE REDE (bloqueio impeditivo): vale para
    // QUALQUER salvamento — cliente de uma rede só pode usar tabela geral ou
    // da própria rede (price_tables.network_id vs partners.network_id).
    const tabelaSel = (form.price_table_id || '').trim()
    if (tabelaSel && partnerNetworkId) {
      try {
        const t = (await pb.collection('price_tables').getOne(tabelaSel)) as Record<string, unknown>
        const redeTabela = String(t.network_id || '')
        if (redeTabela && redeTabela !== partnerNetworkId) {
          const msg = `A tabela de preço "${String(t.table_name || tabelaSel)}" é exclusiva de outra rede de clientes e não pode ser usada neste pedido.`
          setValidationErrors([msg])
          toast.error(msg)
          return
        }
      } catch {
        /* tabela não localizada: segue o fluxo normal do pedido */
      }
    }
    // Se for validar ou confirmar, executa o motor primeiro
    let commercialPending = false
    let flexPending = false
    let approvalReasonsList = approvalReasons
    if (targetStatus === 'Confirmado' || targetStatus === 'Aguardando Aprovação') {
      const val = runValidation()
      approvalReasonsList = val.approvalReasons
      if (!val.valid && targetStatus === 'Confirmado') {
        toast.error('Corrija os erros listados antes de prosseguir.')
        return
      }
      if (targetStatus === 'Confirmado' && val.requiresApproval) {
        toast.error(
          'Este pedido requer aprovação gerencial devido a desconto/margem/crédito. Enviando para a Central de Aprovações.',
        )
        targetStatus = 'Aguardando Aprovação'
      }
      // BONIFICAÇÃO: exige vínculo com pedido de venda válido (mesmo dia, mesma
      // rede). Inválido → impede salvar. Válido → nasce pendente de análise
      // comercial, bloqueado no faturamento até a liberação.
      if (isBonificacao) {
        const linkOk = await validateBonificacaoLink()
        if (!linkOk) {
          toast.error('Bonificação bloqueada: vínculo com pedido de venda inválido.')
          setSaving(false)
          return
        }
        targetStatus = 'Aguardando Aprovação'
        commercialPending = true
      }

      // Desconto acima da alçada com vendedor autorizado (marca): grava como
      // pendente de análise comercial — não pode ser faturado antes da liberação.
      if (val.commercialAnalysisPending) {
        commercialPending = true
        if (targetStatus !== 'Aguardando Aprovação') {
          toast.warning(
            'Pedido com desconto acima do permitido — gravado como pendente de análise comercial.',
          )
        }
        targetStatus = 'Aguardando Aprovação'
      }

      // NATUREZA: o vendedor precisa estar autorizado a digitar a natureza do
      // pedido (users.autorizado_digitar_pedidos/naturezas_autorizadas).
      // "venda" é sempre autorizada; as demais exigem a flag.
      const natureza = mapNaturezaPedido(form.operation_type)
      if (
        !isNaturezaAutorizada({
          autorizadoDigitarPedidos: autorizadoDigitar,
          naturezasAutorizadas,
          natureza,
        })
      ) {
        const msg = `Vendedor ${form.salesperson_name || '—'} sem autorização para digitar pedidos de natureza "${natureza}". Solicite a liberação ao administrador (Configurações → Usuários).`
        setValidationErrors([msg])
        toast.error(msg)
        return
      }

      // FLEX por item (empresa do grupo Gran Romano): |flex| acima do limite
      // configurado bloqueia a gravação; dentro do limite grava o pedido como
      // pendente de análise comercial — mesma regra do backend (POST /pedidos).
      const flexResult = validateFlexItems({
        empresaId: flexEmpresaId,
        limitePercent: flexLimitePercent,
        items: items.map((it) => {
          const qty = parseFloat(it.quantity) || 0
          const unitP = parseFloat(it.unit_price) || 0
          const pct = parseFloat(it.flex || '0') || 0
          return {
            product: it.product,
            quantity: qty,
            unit_price: unitP,
            flex: (pct / 100) * (qty * unitP),
          }
        }),
      })
      if (flexResult.erros.length > 0) {
        setValidationErrors(flexResult.erros)
        toast.error(
          'FLEX acima do limite configurado — corrija os itens destacados antes de salvar.',
        )
        return
      }
      if (flexResult.flexAplicado) {
        flexPending = true
        commercialPending = true
        targetStatus = 'Aguardando Aprovação'
      }
    }

    setSaving(true)
    try {
      const userName = (user?.name as string) || 'Operador'
      let num = form.order_number
      if (!num) {
        const nextNum = await getNextSalesNumber('order')
        num = nextNum.number
      }

      const orderData: Record<string, unknown> = {
        ...form,
        order_number: num,
        status: targetStatus,
        order_stage: targetStatus,
        gross_value: grossValue.toFixed(2),
        discount_value: discountsValue.toFixed(2),
        addition_value: additionsValue.toFixed(2),
        total_value: totalValue.toFixed(2),
        margin_estimated: totalMarginPercent.toFixed(1),
        credit_evaluated: true,
        items: items.filter((it) => it.product.trim()),
        responsible_user: userName,
        restricao_comercial: commercialPending
          ? 'pendente_analise'
          : ((order as unknown as Record<string, unknown> | null)?.restricao_comercial as
              | string
              | undefined) || '',
        bonificacao: isBonificacao,
        linked_order_number: isBonificacao ? (form.linked_order_number || '').trim() : '',
        restricao_motivo: commercialPending
          ? flexPending
            ? FLEX_PENDING_REASON
            : isBonificacao
              ? BONIFICACAO_PENDING_REASON
              : COMMERCIAL_ANALYSIS_PENDING_REASON
          : ((order as unknown as Record<string, unknown> | null)?.restricao_motivo as
              | string
              | undefined) || '',
        restricao_liberado_por: commercialPending
          ? ''
          : ((order as unknown as Record<string, unknown> | null)?.restricao_liberado_por as
              | string
              | undefined) || '',
        restricao_liberado_at: commercialPending
          ? ''
          : ((order as unknown as Record<string, unknown> | null)?.restricao_liberado_at as
              | string
              | undefined) || '',
        history: [
          ...(order?.history || []),
          {
            action: `Transição para ${targetStatus}`,
            user: userName,
            date: new Date().toISOString(),
            note: commercialPending
              ? flexPending
                ? FLEX_PENDING_REASON
                : isBonificacao
                  ? BONIFICACAO_PENDING_REASON
                  : COMMERCIAL_ANALYSIS_PENDING_REASON
              : approvalReasonsList.length > 0
                ? `Motivos de alçada: ${approvalReasonsList.join('; ')}`
                : '',
          },
        ],
      }

      let savedId = order?.id || ''
      if (order?.id) {
        await updateSalesOrder(order.id, orderData)
        logSalesAudit(
          'update',
          'sales',
          order.id,
          `Pedido de Venda ${num} alterado para status ${targetStatus}`,
        )
      } else {
        const created = await createSalesOrder(orderData)
        savedId = created.id
        logSalesAudit(
          'create',
          'sales',
          '',
          `Pedido de Venda ${num} criado com status ${targetStatus}`,
        )
      }

      if (targetStatus === 'Aguardando Aprovação' && savedId) {
        try {
          await submitOrderForApproval({
            order_id: savedId,
            order_type: 'venda',
            approval_reasons:
              approvalReasonsList.length > 0
                ? approvalReasonsList
                : commercialPending
                  ? [
                      flexPending
                        ? FLEX_PENDING_REASON
                        : isBonificacao
                          ? BONIFICACAO_PENDING_REASON
                          : COMMERCIAL_ANALYSIS_PENDING_REASON,
                    ]
                  : ['Alçada comercial / desconto / crédito'],
          })
        } catch {
          /* intentionally ignored */
        }
      }

      toast.success(`Pedido salvo com status "${targetStatus}".`)
      onSaved()
      onOpenChange(false)
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Erro ao processar pedido'
      toast.error(`Falha: ${errorMsg}`)
    } finally {
      setSaving(false)
    }
  }

  const handlePrint = () => {
    const printableWindow = window.open('', '_blank')
    if (!printableWindow) return
    const rowsHtml = items
      .map(
        (it) => `
      <tr>
        <td style="padding:6px;border:1px solid #ddd">${it.code}</td>
        <td style="padding:6px;border:1px solid #ddd">${it.product}</td>
        <td style="padding:6px;border:1px solid #ddd">${it.unit}</td>
        <td style="padding:6px;border:1px solid #ddd;text-align:right">${it.quantity}</td>
        <td style="padding:6px;border:1px solid #ddd;text-align:right">R$ ${it.unit_price}</td>
        <td style="padding:6px;border:1px solid #ddd;text-align:right">R$ ${it.discount}</td>
        <td style="padding:6px;border:1px solid #ddd;text-align:right"><strong>R$ ${it.total}</strong></td>
      </tr>
    `,
      )
      .join('')

    printableWindow.document.write(`
      <html>
        <head>
          <title>Pedido de Venda ${form.order_number || 'Novo'}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; color: #333; }
            h1 { color: #005B2E; margin-bottom: 4px; }
            table { width: 100%; border-collapse: collapse; margin-top: 15px; }
            th { background: #005B2E; color: white; padding: 8px; text-align: left; }
            .header-info { display: flex; justify-content: space-between; border-bottom: 2px solid #005B2E; padding-bottom: 10px; }
            .totais { margin-top: 20px; text-align: right; }
          </style>
        </head>
        <body>
          <div class="header-info">
            <div>
              <h1>ERP HURAM - PEDIDO DE VENDA</h1>
              <strong>Número:</strong> ${form.order_number || 'Rascunho'}<br/>
              <strong>Empresa:</strong> ${form.company} | <strong>Filial:</strong> ${form.branch}<br/>
              <strong>Cliente:</strong> ${form.client_name || 'Não informado'} (${form.customer_cnpj || 'Sem doc'})<br/>
            </div>
            <div style="text-align:right">
              <strong>Data:</strong> ${new Date().toLocaleDateString('pt-BR')}<br/>
              <strong>Vendedor:</strong> ${form.salesperson_name || 'Geral'}<br/>
              <strong>Status:</strong> ${form.status || 'Rascunho'}<br/>
            </div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Código</th><th>Descrição</th><th>UN</th><th>Qtd</th><th>Preço Unit</th><th>Desc</th><th>Total</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
          <div class="totais">
            <p>Subtotal: R$ ${grossValue.toFixed(2)}</p>
            <p>Descontos: -R$ ${discountsValue.toFixed(2)}</p>
            <p>Frete: R$ ${freightValue.toFixed(2)}</p>
            <h2 style="color:#005B2E">VALOR TOTAL: R$ ${totalValue.toFixed(2)}</h2>
          </div>
        </body>
      </html>
    `)
    printableWindow.document.close()
    printableWindow.print()
  }

  const currentStatus = normalizeSalesOrderStatus(form.status)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl max-h-[92vh] overflow-y-auto p-4 sm:p-6 flex flex-col gap-4">
        <DialogHeader className="border-b pb-2">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Package className="w-5 h-5 text-[#005B2E]" />
              {order ? `Editar Pedido de Venda - ${form.order_number}` : 'Novo Pedido de Venda'}
            </DialogTitle>
            <Badge variant="outline" className="border-[#005B2E] text-[#005B2E] font-bold">
              v0.0.639
            </Badge>
          </div>
        </DialogHeader>

        {/* 1. Cabeçalho Padronizado */}
        <StandardOrderHeader
          orderType="Venda"
          orderNumber={form.order_number}
          companyName={form.company || 'DEC Eldorado'}
          companyCnpj={form.customer_cnpj}
          operationType={form.operation_type || 'Venda de Mercadorias'}
          emissionDate={new Date().toLocaleDateString('pt-BR')}
          expectedDeliveryDate={form.delivery_date}
          status={currentStatus}
          responsibleUser={form.salesperson_name || (user?.name as string)}
          partnerLabel="Cliente"
          partnerName={form.client_name}
          partnerDoc={form.customer_cnpj}
          paymentCondition={form.payment_condition}
          notes={form.internal_notes}
        />

        {/* Alertas de Validação em Tempo Real */}
        {validationErrors.length > 0 && (
          <Alert variant="destructive" className="py-2">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle className="text-xs font-bold">Inconsistências impeditivas:</AlertTitle>
            <AlertDescription className="text-xs space-y-0.5 mt-1">
              {validationErrors.map((err, i) => (
                <div key={i}>• {err}</div>
              ))}
            </AlertDescription>
          </Alert>
        )}

        {validationWarnings.length > 0 && (
          <Alert className="py-2 border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
            <Info className="h-4 w-4 text-amber-600" />
            <AlertTitle className="text-xs font-bold">Avisos e pendências comerciais:</AlertTitle>
            <AlertDescription className="text-xs space-y-0.5 mt-1">
              {validationWarnings.map((w, i) => (
                <div key={i}>• {w}</div>
              ))}
            </AlertDescription>
          </Alert>
        )}

        {/* 2. As 6 Abas Padronizadas */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full flex-1">
          <TabsList className="grid grid-cols-3 sm:grid-cols-6 h-auto p-1 bg-muted/60">
            <TabsTrigger value="geral" className="text-xs py-2 gap-1.5">
              <Building className="w-3.5 h-3.5" /> Dados Gerais
            </TabsTrigger>
            <TabsTrigger value="produtos" className="text-xs py-2 gap-1.5">
              <Package className="w-3.5 h-3.5" /> Produtos e Valores
            </TabsTrigger>
            <TabsTrigger value="financeiro" className="text-xs py-2 gap-1.5">
              <DollarSign className="w-3.5 h-3.5" /> Financeiro
            </TabsTrigger>
            <TabsTrigger value="fiscal" className="text-xs py-2 gap-1.5">
              <FileCheck className="w-3.5 h-3.5" /> Fiscal
            </TabsTrigger>
            <TabsTrigger value="logistica" className="text-xs py-2 gap-1.5">
              <Truck className="w-3.5 h-3.5" /> Logística
            </TabsTrigger>
            <TabsTrigger value="historico" className="text-xs py-2 gap-1.5">
              <History className="w-3.5 h-3.5" /> Anexos e Histórico
            </TabsTrigger>
          </TabsList>

          {/* ABA 1: DADOS GERAIS */}
          <TabsContent value="geral" className="space-y-4 pt-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-semibold">Cliente Oficial *</Label>
                <Select
                  value={form.client_id || ''}
                  onValueChange={(v) => {
                    const cl = clients.find((c) => c.id === v)
                    setForm({
                      ...form,
                      client_id: v,
                      client_name: (cl?.full_name as string) || (cl?.company_name as string) || '',
                    })
                  }}
                >
                  <SelectTrigger className="focus-visible:ring-[#005B2E] mt-1">
                    <SelectValue placeholder="Selecione o Cliente Oficial" />
                  </SelectTrigger>
                  <SelectContent>
                    {clients.map((c) => (
                      <SelectItem key={c.id as string} value={c.id as string}>
                        {(c.full_name as string) || (c.company_name as string) || '—'}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-xs font-semibold">Vendedor / RCA</Label>
                <Select
                  value={form.salesperson_name || ''}
                  onValueChange={(v) => setForm({ ...form, salesperson_name: v })}
                >
                  <SelectTrigger className="focus-visible:ring-[#005B2E] mt-1">
                    <SelectValue placeholder="Selecione o Vendedor" />
                  </SelectTrigger>
                  <SelectContent>
                    {salespeople.map((s) => (
                      <SelectItem key={s.id as string} value={(s.name as string) || ''}>
                        {s.name as string}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-xs font-semibold">Canal Comercial</Label>
                <Input
                  value={form.channel || 'Direto'}
                  onChange={(e) => setForm({ ...form, channel: e.target.value })}
                  className="mt-1"
                />
              </div>
            </div>

            {/* Painel do Cliente Carregado */}
            {selectedPartner && (
              <div className="p-3 bg-muted/40 border rounded-lg space-y-2 text-xs">
                <div className="flex items-center justify-between border-b pb-1 font-semibold text-foreground">
                  <span>Dados Cadastrais do Cliente</span>
                  <div className="flex gap-2">
                    <Badge
                      variant={selectedPartner.financial_restriction ? 'destructive' : 'secondary'}
                    >
                      Crédito: {(selectedPartner.credit_situation as string) || 'Liberado'}
                    </Badge>
                    <Badge variant="outline">
                      Limite: R${' '}
                      {parseFloat(String(selectedPartner.credit_limit || '0')).toFixed(2)}
                    </Badge>
                  </div>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-muted-foreground">
                  <div>
                    <strong>CNPJ/CPF:</strong> {form.customer_cnpj || '—'}
                  </div>
                  <div>
                    <strong>IE:</strong> {form.customer_ie || '—'}
                  </div>
                  <div>
                    <strong>E-mail:</strong> {form.customer_email || '—'}
                  </div>
                  <div>
                    <strong>Telefone:</strong> {form.customer_phone || '—'}
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-semibold">Empresa Faturadora</Label>
                <Input
                  value={form.company || 'DEC Eldorado'}
                  onChange={(e) => setForm({ ...form, company: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-xs font-semibold">Filial</Label>
                <Input
                  value={form.branch || 'Matriz'}
                  onChange={(e) => setForm({ ...form, branch: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-xs font-semibold">Tipo de Operação</Label>
                <Select
                  value={form.operation_type || 'Venda Mercadoria'}
                  onValueChange={(val) => setForm({ ...form, operation_type: val })}
                >
                  <SelectTrigger className="mt-1 h-9 text-xs">
                    <SelectValue placeholder="Selecione o tipo de operação..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Venda Padrão">Venda Padrão</SelectItem>
                    <SelectItem value="Bonificação">Bonificação</SelectItem>
                    <SelectItem value="Consumo Próprio">Consumo Próprio</SelectItem>
                    <SelectItem value="Bonificação / Consumo Interno">
                      Bonificação / Consumo Interno
                    </SelectItem>
                  </SelectContent>
                </Select>
                {isBonificacao && (
                  <div className="mt-2 rounded-md border border-amber-300 bg-amber-50 p-2 space-y-1.5">
                    <Label htmlFor="linked-order-number" className="text-xs font-semibold">
                      Número do pedido de venda vinculado <span className="text-red-600">*</span>
                    </Label>
                    <Input
                      id="linked-order-number"
                      value={form.linked_order_number || ''}
                      onChange={(e) => {
                        setForm({ ...form, linked_order_number: e.target.value })
                        if (bonifLinkResult) setBonifLinkResult(null)
                      }}
                      placeholder="Ex.: 000123"
                      className="h-8 text-xs"
                      disabled={linkValidating}
                    />
                    {linkValidating && (
                      <p className="text-[11px] text-muted-foreground">
                        Validando pedido de venda vinculado...
                      </p>
                    )}
                    {bonifLinkResult && !linkValidating && (
                      <p
                        className={`text-[11px] ${bonifLinkResult.valid ? 'text-emerald-700' : 'text-red-700 font-semibold'}`}
                      >
                        {bonifLinkResult.message}
                      </p>
                    )}
                    {!bonifLinkResult && !linkValidating && (
                      <p className="text-[11px] text-muted-foreground">
                        Regra: a bonificação precisa de um pedido de venda digitado HOJE para o
                        mesmo cliente ou cliente da mesma rede (matriz/filial). Sem vínculo válido,
                        o pedido não é salvo.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </TabsContent>

          {/* ABA 2: PRODUTOS E VALORES */}
          <TabsContent value="produtos" className="space-y-4 pt-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-foreground">Tabela de Itens do Pedido</span>
                <p className="text-[11px] text-muted-foreground">
                  Custos médios e de reposição são bloqueados para edição manual e apurados
                  oficialmente.
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setItems([...items, { ...emptyItem }])}
                className="border-[#005B2E] text-[#005B2E] hover:bg-[#005B2E]/10"
              >
                <Plus className="w-3.5 h-3.5 mr-1" /> Adicionar Produto
              </Button>
            </div>

            <div className="border rounded-lg overflow-x-auto shadow-sm">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-muted text-muted-foreground border-b">
                    <th className="p-2 text-left min-w-[200px]">Produto</th>
                    <th className="p-2 text-center w-16">Qtd</th>
                    <th className="p-2 text-center w-16">UN</th>
                    <th className="p-2 text-right w-24">Estoque</th>
                    <th className="p-2 text-right w-28">Preço Unit.</th>
                    <th className="p-2 text-right w-24">Desconto</th>
                    <th className="p-2 text-right w-20">FLEX %</th>
                    <th className="p-2 text-right w-24 bg-muted/40 font-mono">Custo Médio*</th>
                    <th className="p-2 text-right w-20">Margem %</th>
                    <th className="p-2 text-right w-28">Subtotal</th>
                    <th className="p-2 text-center w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {items.map((it, idx) => (
                    <tr key={idx} className="hover:bg-muted/30">
                      <td className="p-1.5">
                        <Select
                          value={it.product}
                          onValueChange={(val) => updateItem(idx, 'product', val)}
                        >
                          <SelectTrigger className="h-8 text-xs focus-visible:ring-[#005B2E]">
                            <SelectValue placeholder="Selecione o produto..." />
                          </SelectTrigger>
                          <SelectContent>
                            {products.map((p) => (
                              <SelectItem key={p.id as string} value={(p.name as string) || ''}>
                                {p.name as string}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="p-1.5">
                        <Input
                          type="number"
                          value={it.quantity}
                          onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                          className="h-8 text-xs text-center"
                        />
                      </td>
                      <td className="p-1.5 text-center font-semibold text-muted-foreground">
                        {it.unit || 'UN'}
                      </td>
                      <td className="p-1.5 text-right font-mono text-[11px]">
                        <span
                          className={
                            parseFloat(it.available_stock) < parseFloat(it.quantity)
                              ? 'text-amber-600 font-bold'
                              : 'text-muted-foreground'
                          }
                        >
                          {it.available_stock || '0'}
                        </span>
                      </td>
                      <td className="p-1.5">
                        <Input
                          type="number"
                          step="0.01"
                          value={it.unit_price}
                          onChange={(e) => updateItem(idx, 'unit_price', e.target.value)}
                          className="h-8 text-xs text-right"
                        />
                      </td>
                      <td className="p-1.5">
                        <Input
                          type="number"
                          step="0.01"
                          value={it.discount}
                          onChange={(e) => updateItem(idx, 'discount', e.target.value)}
                          className="h-8 text-xs text-right"
                        />
                      </td>
                      <td className="p-1.5">
                        <Input
                          type="number"
                          step="0.01"
                          value={it.flex || '0'}
                          onChange={(e) => updateItem(idx, 'flex', e.target.value)}
                          className="h-8 text-xs text-right"
                          aria-label={`FLEX % do item ${idx + 1}`}
                        />
                      </td>
                      {/* CUSTO MÉDIO OFICIAL SOMENTE LEITURA */}
                      <td className="p-1.5 text-right bg-muted/40 font-mono text-muted-foreground text-[11px] select-none">
                        <div
                          className="flex items-center justify-end gap-1"
                          title="Custo apurado oficialmente pelo motor Huram"
                        >
                          <Lock className="w-2.5 h-2.5 text-muted-foreground/60" />
                          R$ {parseFloat(it.cost_average || '0').toFixed(2)}
                        </div>
                      </td>
                      <td className="p-1.5 text-right font-semibold">
                        <span
                          className={
                            parseFloat(it.margin_percent || '0') < minMarginParam
                              ? 'text-amber-600'
                              : 'text-emerald-700'
                          }
                        >
                          {it.margin_percent || '0'}%
                        </span>
                      </td>
                      <td className="p-1.5 text-right font-bold text-foreground">
                        R$ {it.total || '0.00'}
                      </td>
                      <td className="p-1.5 text-center">
                        {items.length > 1 && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setItems(items.filter((_, i) => i !== idx))}
                            className="h-7 w-7 p-0 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-muted-foreground bg-muted/30 p-2 rounded border">
              <Lock className="w-3.5 h-3.5 text-[#005B2E]" />
              <span>
                <strong>Regra de Governança:</strong> Preço de custo e custo médio não são editáveis
                manualmente. As margens de contribuição respeitam o piso configurado de{' '}
                {minMarginParam}%.
              </span>
            </div>
          </TabsContent>

          {/* ABA 3: FINANCEIRO */}
          <TabsContent value="financeiro" className="space-y-4 pt-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-semibold">Condição de Pagamento</Label>
                <Select
                  value={form.payment_condition || ''}
                  onValueChange={(v) => setForm({ ...form, payment_condition: v })}
                >
                  <SelectTrigger className="mt-1 focus-visible:ring-[#005B2E]">
                    <SelectValue placeholder="Selecione a condição" />
                  </SelectTrigger>
                  <SelectContent>
                    {payConditions.map((pc) => (
                      <SelectItem key={pc.id as string} value={(pc.name as string) || ''}>
                        {pc.name as string}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-xs font-semibold">Forma de Pagamento</Label>
                <Select
                  value={form.payment_method || ''}
                  onValueChange={(v) => setForm({ ...form, payment_method: v })}
                >
                  <SelectTrigger className="mt-1 focus-visible:ring-[#005B2E]">
                    <SelectValue placeholder="Selecione a forma" />
                  </SelectTrigger>
                  <SelectContent>
                    {payMethods.map((pm) => (
                      <SelectItem key={pm.id as string} value={(pm.name as string) || ''}>
                        {pm.name as string}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-xs font-semibold">Tabela de Preços</Label>
                <Select
                  value={form.price_table_id || ''}
                  onValueChange={(v) => setForm({ ...form, price_table_id: v })}
                >
                  <SelectTrigger className="mt-1 focus-visible:ring-[#005B2E]">
                    <SelectValue placeholder="Tabela de Preço" />
                  </SelectTrigger>
                  <SelectContent>
                    {priceTablesPermitidas.map((pt) => (
                      <SelectItem key={pt.id as string} value={pt.id as string}>
                        {(pt.table_name as string) || '—'}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {partnerNetworkId && (
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Cliente de rede: tabelas exclusivas de outras redes ficam indisponíveis.
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-semibold">Valor do Frete (R$)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={form.freight_value || '0'}
                  onChange={(e) => setForm({ ...form, freight_value: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-xs font-semibold">Valor do Seguro (R$)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={form.insurance_value || '0'}
                  onChange={(e) => setForm({ ...form, insurance_value: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-xs font-semibold">Outras Despesas (R$)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={form.other_expenses || '0'}
                  onChange={(e) => setForm({ ...form, other_expenses: e.target.value })}
                  className="mt-1"
                />
              </div>
            </div>
          </TabsContent>

          {/* ABA 4: FISCAL */}
          <TabsContent value="fiscal" className="space-y-4 pt-3">
            <div className="p-3 bg-muted/30 border rounded-lg space-y-3">
              <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <FileCheck className="w-4 h-4 text-[#005B2E]" />
                Enquadramento Fiscal do Pedido (Motor CFOP Ativo)
              </span>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div>
                  <Label className="text-xs font-semibold">CFOP Predominante dos Itens</Label>
                  <div className="mt-1 p-2 bg-background border rounded font-mono text-sm text-[#005B2E] font-bold">
                    {items[0]?.cfop || '5102 - Venda de mercadoria adquirida de terceiros'}
                  </div>
                </div>
                <div>
                  <Label className="text-xs font-semibold">Destino Fiscal</Label>
                  <div className="mt-1 p-2 bg-background border rounded text-xs text-muted-foreground">
                    Operação Estadual/Interestadual calculada automaticamente pelo endereço do
                    cliente cadastrado.
                  </div>
                </div>
              </div>

              <div>
                <Label className="text-xs font-semibold">
                  Observações Fiscais (Impresso na NF-e)
                </Label>
                <Textarea
                  value={form.fiscal_notes || ''}
                  onChange={(e) => setForm({ ...form, fiscal_notes: e.target.value })}
                  rows={3}
                  className="mt-1 text-xs"
                  placeholder="Informações complementares de interesse do fisco ou contribuinte..."
                />
              </div>
            </div>
          </TabsContent>

          {/* ABA 5: LOGÍSTICA E ENTREGA */}
          <TabsContent value="logistica" className="space-y-4 pt-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-semibold">Previsão de Entrega</Label>
                <Input
                  type="date"
                  value={form.delivery_date || ''}
                  onChange={(e) => setForm({ ...form, delivery_date: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-xs font-semibold">Modalidade de Frete</Label>
                <Select
                  value={form.freight_type || 'CIF'}
                  onValueChange={(v) => setForm({ ...form, freight_type: v })}
                >
                  <SelectTrigger className="mt-1 focus-visible:ring-[#005B2E]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FREIGHT_TYPES.map((f) => (
                      <SelectItem key={f} value={f}>
                        {f}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs font-semibold">Transportadora</Label>
                <Select
                  value={form.carrier_name || ''}
                  onValueChange={(v) => setForm({ ...form, carrier_name: v })}
                >
                  <SelectTrigger className="mt-1 focus-visible:ring-[#005B2E]">
                    <SelectValue placeholder="Selecione a transportadora" />
                  </SelectTrigger>
                  <SelectContent>
                    {carriers.map((c) => (
                      <SelectItem key={c.id as string} value={(c.name as string) || ''}>
                        {c.name as string}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label className="text-xs font-semibold">Endereço de Entrega</Label>
              <Input
                value={form.delivery_address || ''}
                onChange={(e) => setForm({ ...form, delivery_address: e.target.value })}
                className="mt-1 text-xs"
                placeholder="Rua, número, complemento, bairro, cidade - UF, CEP"
              />
            </div>
          </TabsContent>

          {/* ABA 6: ANEXOS E HISTÓRICO */}
          <TabsContent value="historico" className="space-y-4 pt-3">
            <div className="space-y-2">
              <Label className="text-xs font-semibold">Observações Internas (Não impressas)</Label>
              <Textarea
                value={form.internal_notes || ''}
                onChange={(e) => setForm({ ...form, internal_notes: e.target.value })}
                rows={3}
                className="text-xs"
                placeholder="Anotações comerciais, instruções de faturamento, aprovações de exceção..."
              />
            </div>

            <div className="border rounded-lg p-3 bg-muted/20 space-y-2">
              <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <History className="w-4 h-4 text-muted-foreground" />
                Trilha de Auditoria e Histórico de Eventos
              </span>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {order?.history && order.history.length > 0 ? (
                  order.history.map((h, i) => (
                    <div key={i} className="text-xs border-b pb-1.5 flex justify-between">
                      <div>
                        <strong>{h.action}</strong>
                        {h.note && <p className="text-muted-foreground text-[11px]">{h.note}</p>}
                      </div>
                      <div className="text-right text-[11px] text-muted-foreground">
                        <span>{h.user}</span> •{' '}
                        <span>{new Date(h.date).toLocaleString('pt-BR')}</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-muted-foreground">Nenhum evento registrado ainda.</p>
                )}
              </div>
            </div>
          </TabsContent>
        </Tabs>

        {/* 3. Resumo Financeiro Consolidado Fixo */}
        <StandardOrderSummary
          grossValue={grossValue}
          discountsValue={discountsValue}
          additionsValue={additionsValue}
          freightValue={freightValue}
          insuranceValue={insuranceValue}
          expensesValue={expensesValue}
          totalValue={totalValue}
          estimatedMarginPercent={totalMarginPercent}
          estimatedMarginValue={totalMarginValue}
          showMargin={true}
          creditLimitAvailable={
            selectedPartner
              ? parseFloat(String(selectedPartner.credit_limit || '0')) - totalValue
              : undefined
          }
        />

        {/* 4. Barra de Ações Padronizada */}
        <StandardOrderActions
          status={currentStatus}
          loading={saving}
          onSaveDraft={() => handleSaveOrder('Rascunho')}
          onValidate={runValidation}
          onSubmitApproval={() => handleSaveOrder('Aguardando Aprovação')}
          onConfirm={() => handleSaveOrder('Confirmado')}
          onPrint={handlePrint}
          onCancel={() => handleSaveOrder('Cancelado')}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  )
}
