/**
 * redes-clientes-screen.tsx — Tela "Redes de Clientes" (menu Cadastros).
 * Lista de redes com busca + formulário completo:
 *  - Código sequencial de 4 dígitos gerado pelo backend (GET
 *    /backend/v1/cadastro-code/redes/next), exibido TRAVADO (readonly).
 *  - Seleção de 2+ clientes do Cadastro Oficial (coleção partners),
 *    lista completa sem digitar + busca por razão social, CNPJ ou código,
 *    marcar/desmarcar via checkbox.
 *  - Uma ou várias tabelas de preço (coleção price_tables).
 *  - Vários gerentes/supervisores/coordenadores (users) via botão "+".
 *  - Vários responsáveis por compras (nome, telefone, e-mail) via "+".
 * Regra permanente: navegação só no menu lateral — nada de abas internas.
 */
import { useEffect, useMemo, useState } from 'react'
import pb from '@/lib/pocketbase/client'
import { cn } from '@/lib/utils'
import { useToast } from '@/hooks/use-toast'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Plus, Trash2, Search, Network, Users, ShoppingCart } from 'lucide-react'

interface PartnerLite {
  id: string
  full_name?: string
  company_name?: string
  trade_name?: string
  cnpj?: string
  cpf?: string
  codigo_oficial?: string
  cliente?: boolean
  partner_type?: string
}

interface PriceTableLite {
  id: string
  name?: string
  description?: string
}

interface ManagerLite {
  id: string
  name: string
  role: string
}

interface PurchaseContact {
  nome: string
  telefone: string
  email: string
}

interface NetworkRecord {
  id: string
  code: string
  name: string
  corporate_name?: string
  status?: string
  credit_limit?: string
  member_ids: string[]
  manager_ids: string[]
  price_table_ids: string[]
  purchase_contacts: PurchaseContact[]
  expand?: {
    member_ids?: PartnerLite[]
    manager_ids?: ManagerLite[]
    price_table_ids?: PriceTableLite[]
  }
}

const EMPTY_CONTACT: PurchaseContact = { nome: '', telefone: '', email: '' }

function partnerLabel(p: PartnerLite): string {
  return (
    p.full_name ||
    p.company_name ||
    p.trade_name ||
    (p as unknown as { razao_social?: string }).razao_social ||
    '(sem nome)'
  )
}

function partnerDoc(p: PartnerLite): string {
  return p.cnpj || p.cpf || '—'
}

export function RedesClientesScreen() {
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [networks, setNetworks] = useState<NetworkRecord[]>([])
  const [partners, setPartners] = useState<PartnerLite[]>([])
  const [priceTables, setPriceTables] = useState<PriceTableLite[]>([])
  const [managers, setManagers] = useState<ManagerLite[]>([])
  const [dialogOpen, setDialogOpen] = useState(false)
  const [saving, setSaving] = useState(false)

  // Formulário
  const [editingId, setEditingId] = useState<string | null>(null)
  const [networkCode, setNetworkCode] = useState('')
  const [networkName, setNetworkName] = useState('')
  const [corporateName, setCorporateName] = useState('')
  const [status, setStatus] = useState('Ativa')
  const [creditLimit, setCreditLimit] = useState('')
  const [selectedMembers, setSelectedMembers] = useState<string[]>([])
  const [memberSearch, setMemberSearch] = useState('')
  const [selectedTables, setSelectedTables] = useState<string[]>([])
  const [managerIds, setManagerIds] = useState<string[]>([''])
  const [purchaseContacts, setPurchaseContacts] = useState<PurchaseContact[]>([
    { ...EMPTY_CONTACT },
  ])

  const loadAll = async () => {
    setLoading(true)
    try {
      const [nets, pts, tls] = await Promise.all([
        pb.collection('client_networks').getList<NetworkRecord>(1, 200, {
          sort: 'code',
          expand: 'member_ids,manager_ids,price_table_ids',
        }),
        pb.collection('partners').getFullList<PartnerLite>(2000, {
          filter: "cliente = true || partner_type = 'Cliente' || partner_type = 'Fornecedor'",
          sort: 'full_name',
        }),
        pb.collection('price_tables').getFullList<PriceTableLite>(500, { sort: 'name' }),
      ])
      setNetworks(nets.items as unknown as NetworkRecord[])
      setPartners(pts)
      setPriceTables(tls)
      try {
        const us = await pb
          .collection('users')
          .getFullList<Record<string, unknown> & { name?: string; role?: string; perfil?: string }>(
            500,
            {
              filter: "role = 'GERENTE' || role = 'SUPERVISOR' || role = 'COORDENADOR'",
              sort: 'name',
            },
          )
        setManagers(
          us.map((u) => ({
            id: String(u.id),
            name: String(u.name || u.email || u.id),
            role: String(u.role || u.perfil || ''),
          })),
        )
      } catch (_) {
        setManagers([])
      }
    } catch (err) {
      toast({
        title: 'Erro ao carregar dados',
        description: err instanceof Error ? err.message : String(err),
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadAll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const filteredPartners = useMemo(() => {
    const q = memberSearch.trim().toLowerCase()
    if (!q) return partners
    return partners.filter((p) => {
      const nome = partnerLabel(p).toLowerCase()
      const doc = partnerDoc(p).replace(/\D/g, '')
      const qDigits = q.replace(/\D/g, '')
      const codigo = String(p.codigo_oficial || '').toLowerCase()
      return nome.includes(q) || codigo.includes(q) || (qDigits.length > 0 && doc.includes(qDigits))
    })
  }, [partners, memberSearch])

  const resetForm = () => {
    setEditingId(null)
    setNetworkCode('')
    setNetworkName('')
    setCorporateName('')
    setStatus('Ativa')
    setCreditLimit('')
    setSelectedMembers([])
    setMemberSearch('')
    setSelectedTables([])
    setManagerIds([''])
    setPurchaseContacts([{ ...EMPTY_CONTACT }])
  }

  const openCreate = async () => {
    resetForm()
    setDialogOpen(true)
    try {
      const res = await pb.send<{ number: string; sequence: number }>(
        '/backend/v1/cadastro-code/redes/next',
        {},
      )
      setNetworkCode(res.number)
    } catch (err) {
      toast({
        title: 'Não foi possível reservar o código da rede',
        description: err instanceof Error ? err.message : String(err),
        variant: 'destructive',
      })
      setDialogOpen(false)
    }
  }

  const openEdit = async (n: NetworkRecord) => {
    setEditingId(n.id)
    setNetworkCode(String(n.code || ''))
    setNetworkName(n.name || '')
    setCorporateName(n.corporate_name || '')
    setStatus(n.status || 'Ativa')
    setCreditLimit(n.credit_limit || '')
    setSelectedMembers([...(n.member_ids || [])])
    setSelectedTables([...(n.price_table_ids || [])])
    setManagerIds((n.manager_ids || []).length > 0 ? [...n.manager_ids] : [''])
    const contacts = Array.isArray(n.purchase_contacts) ? n.purchase_contacts : []
    setPurchaseContacts(
      contacts.length > 0 ? contacts.map((c) => ({ ...c })) : [{ ...EMPTY_CONTACT }],
    )
    setDialogOpen(true)
  }

  const toggleMember = (id: string) => {
    setSelectedMembers((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const toggleTable = (id: string) => {
    setSelectedTables((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const save = async () => {
    const members = selectedMembers.filter(Boolean)
    if (!networkName.trim()) {
      toast({ title: 'Informe o nome da rede.', variant: 'destructive' })
      return
    }
    if (members.length < 2) {
      toast({
        title: 'Selecione pelo menos 2 clientes para fazer parte da rede.',
        variant: 'destructive',
      })
      return
    }
    // Tabela de preço exclusiva por rede: uma tabela já exclusiva de OUTRA
    // rede não pode ser marcada aqui — valida ANTES de gravar qualquer coisa.
    for (const tid of selectedTables) {
      const table = priceTables.find((t) => t.id === tid)
      const currentNet = String(
        (table as unknown as { network_id?: string } | undefined)?.network_id || '',
      )
      if (currentNet && currentNet !== editingId) {
        toast({
          title: 'Tabela de preço já é exclusiva de outra rede',
          description: `A tabela "${table?.name || table?.description || tid}" está vinculada a outra rede. Desvincule-a lá antes de usá-la nesta.`,
          variant: 'destructive',
        })
        return
      }
    }
    setSaving(true)
    try {
      const data: Record<string, unknown> = {
        code: networkCode,
        name: networkName.trim(),
        corporate_name: corporateName.trim(),
        status,
        credit_limit: creditLimit,
        member_ids: members,
        manager_ids: managerIds.filter(Boolean),
        price_table_ids: selectedTables,
        purchase_contacts: purchaseContacts.filter(
          (c) => c.nome.trim() || c.telefone.trim() || c.email.trim(),
        ),
      }
      let savedNetworkId = editingId || ''
      if (editingId) {
        await pb.collection('client_networks').update(editingId, data)
        toast({ title: 'Rede atualizada com sucesso.' })
      } else {
        const created = await pb.collection('client_networks').create(data)
        savedNetworkId = created.id
        toast({ title: 'Rede criada com sucesso.' })
      }

      // Tabelas que saíram da rede (desmarcadas no dialog): limpa o vínculo
      // imediatamente, ANTES do hook de membros propagar/limpar partners.

      // Tabela de preço exclusiva por rede: grava o vínculo network_id na
      // própria tabela (price_tables.network_id) e limpa tabelas desmarcadas
      // (a conferência de conflito com outra rede já aconteceu antes).
      const previousTables = editingId
        ? networks.find((n) => n.id === editingId)?.price_table_ids || []
        : []
      for (const tid of previousTables) {
        if (selectedTables.includes(tid)) continue
        try {
          await pb.collection('price_tables').update(tid, { network_id: '' })
        } catch {
          /* tabela removida em outra sessão — segue */
        }
      }
      for (const tid of selectedTables) {
        const table = priceTables.find((t) => t.id === tid)
        const currentNet = String(
          (table as unknown as { network_id?: string } | undefined)?.network_id || '',
        )
        if (currentNet !== savedNetworkId) {
          try {
            await pb.collection('price_tables').update(tid, { network_id: savedNetworkId })
          } catch {
            /* tabela removida em outra sessão — segue */
          }
        }
      }

      setDialogOpen(false)
      await loadAll()
    } catch (err) {
      toast({
        title: 'Erro ao salvar a rede',
        description: err instanceof Error ? err.message : String(err),
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const removeNetwork = async (n: NetworkRecord) => {
    if (!window.confirm(`Excluir a rede "${n.name}"? Esta ação não pode ser desfeita.`)) return
    try {
      await pb.collection('client_networks').delete(n.id)
      toast({ title: 'Rede excluída.' })
      await loadAll()
    } catch (err) {
      toast({
        title: 'Erro ao excluir',
        description: err instanceof Error ? err.message : String(err),
        variant: 'destructive',
      })
    }
  }

  return (
    <div className="space-y-4 p-4 md:p-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold">
            <Network className="h-5 w-5" /> Redes de Clientes
          </h1>
          <p className="text-sm text-muted-foreground">
            Agrupe clientes em redes com crédito, gerência e tabelas de preço compartilhados.
          </p>
        </div>
        <Button onClick={() => void openCreate()}>
          <Plus className="mr-2 h-4 w-4" /> Criar nova rede
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Redes cadastradas</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Carregando…</p>
          ) : networks.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Nenhuma rede cadastrada. Use o botão "Criar nova rede".
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-20">Código</TableHead>
                    <TableHead>Nome da rede</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Clientes</TableHead>
                    <TableHead>Tabelas de preço</TableHead>
                    <TableHead>Gerentes</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {networks.map((n) => (
                    <TableRow key={n.id}>
                      <TableCell className="font-mono">{n.code || '—'}</TableCell>
                      <TableCell className="font-medium">{n.name}</TableCell>
                      <TableCell>
                        <Badge variant={n.status === 'Ativa' ? 'default' : 'secondary'}>
                          {n.status || '—'}
                        </Badge>
                      </TableCell>
                      <TableCell>{(n.member_ids || []).length}</TableCell>
                      <TableCell>{(n.price_table_ids || []).length}</TableCell>
                      <TableCell>{(n.manager_ids || []).length}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="outline" onClick={() => void openEdit(n)}>
                            Editar
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => void removeNetwork(n)}
                            aria-label={`Excluir rede ${n.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{editingId ? 'Editar rede' : 'Criar nova rede'}</DialogTitle>
          </DialogHeader>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="rede-code">Código da rede (automático)</Label>
              <Input id="rede-code" value={networkCode} readOnly disabled className="font-mono" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="rede-nome">Nome da rede *</Label>
              <Input
                id="rede-nome"
                value={networkName}
                onChange={(e) => setNetworkName(e.target.value)}
                placeholder="Ex.: Rede Supermercados Alfa"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="rede-razao">Razão social</Label>
              <Input
                id="rede-razao"
                value={corporateName}
                onChange={(e) => setCorporateName(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="rede-status">Status</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger id="rede-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Ativa">Ativa</SelectItem>
                    <SelectItem value="Inativa">Inativa</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="rede-limite">Limite de crédito da rede</Label>
                <Input
                  id="rede-limite"
                  inputMode="decimal"
                  value={creditLimit}
                  onChange={(e) => setCreditLimit(e.target.value)}
                  placeholder="0,00"
                />
              </div>
            </div>
          </div>

          {/* 2. Clientes da rede */}
          <div className="rounded-lg border p-3 space-y-3">
            <div className="flex items-center justify-between">
              <Label className="flex items-center gap-2">
                <Users className="h-4 w-4" /> Clientes da rede (mínimo 2) *
              </Label>
              <Badge variant="secondary">{selectedMembers.length} selecionado(s)</Badge>
            </div>
            <div className="relative">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Buscar por razão social, CNPJ ou código do cliente"
                className="pl-8"
                aria-label="Buscar clientes"
              />
            </div>
            <ScrollArea className="h-52 rounded-md border">
              <div className="p-2">
                {filteredPartners.length === 0 ? (
                  <p className="p-3 text-sm text-muted-foreground">Nenhum cliente encontrado.</p>
                ) : (
                  filteredPartners.map((p) => (
                    <label
                      key={p.id}
                      className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-accent"
                    >
                      <Checkbox
                        checked={selectedMembers.includes(p.id)}
                        onCheckedChange={() => toggleMember(p.id)}
                        aria-label={`Selecionar ${partnerLabel(p)}`}
                      />
                      <span className="flex-1 truncate text-sm">{partnerLabel(p)}</span>
                      <span className="font-mono text-xs text-muted-foreground">
                        {partnerDoc(p)}
                      </span>
                      {p.codigo_oficial ? (
                        <span className="font-mono text-xs text-muted-foreground">
                          {p.codigo_oficial}
                        </span>
                      ) : null}
                    </label>
                  ))
                )}
              </div>
            </ScrollArea>
          </div>

          {/* 3. Tabelas de preço */}
          <div className="rounded-lg border p-3 space-y-3">
            <div className="flex items-center justify-between">
              <Label className="flex items-center gap-2">
                <ShoppingCart className="h-4 w-4" /> Tabelas de preço da rede
              </Label>
              <Badge variant="secondary">{selectedTables.length} selecionada(s)</Badge>
            </div>
            <div className="grid max-h-40 gap-2 overflow-y-auto rounded-md border p-2 md:grid-cols-2">
              {priceTables.length === 0 ? (
                <p className="p-2 text-sm text-muted-foreground">
                  Nenhuma tabela de preço cadastrada.
                </p>
              ) : (
                priceTables.map((t) => (
                  <label
                    key={t.id}
                    className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-accent"
                  >
                    <Checkbox
                      checked={selectedTables.includes(t.id)}
                      onCheckedChange={() => toggleTable(t.id)}
                      aria-label={`Selecionar tabela ${t.name || t.description || t.id}`}
                    />
                    <span className="flex-1 truncate text-sm">
                      {t.name || t.description || t.id}
                    </span>
                  </label>
                ))
              )}
            </div>
          </div>

          {/* 4. Gerentes responsáveis */}
          <div className="rounded-lg border p-3 space-y-3">
            <Label>Gerente(s), supervisor(es) e coordenador(es) responsável(is) pela rede</Label>
            {managerIds.map((mid, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <Select
                  value={mid || undefined}
                  onValueChange={(v) =>
                    setManagerIds((prev) => prev.map((x, i) => (i === idx ? v : x)))
                  }
                >
                  <SelectTrigger className="w-full" aria-label={`Responsável pela rede ${idx + 1}`}>
                    <SelectValue placeholder="Selecione o responsável" />
                  </SelectTrigger>
                  <SelectContent>
                    {managers.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.name} {m.role ? `(${m.role})` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {idx === managerIds.length - 1 && (
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    aria-label="Mais responsáveis pela rede"
                    onClick={() => setManagerIds((prev) => [...prev, ''])}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                )}
                {managerIds.length > 1 && (
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={`Remover responsável ${idx + 1}`}
                    onClick={() => setManagerIds((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))}
            {managers.length === 0 && (
              <p className="text-xs text-muted-foreground">
                Nenhum gerente/supervisor/coordenador encontrado no cadastro de usuários.
              </p>
            )}
          </div>

          {/* 5. Responsáveis por compras */}
          <div className="rounded-lg border p-3 space-y-3">
            <Label>Responsável(is) por compras na rede</Label>
            {purchaseContacts.map((c, idx) => (
              <div key={idx} className="grid gap-2 md:grid-cols-[1fr_1fr_1fr_auto]">
                <div className="space-y-1">
                  <Label htmlFor={`compra-nome-${idx}`} className="text-xs">
                    Nome
                  </Label>
                  <Input
                    id={`compra-nome-${idx}`}
                    value={c.nome}
                    onChange={(e) =>
                      setPurchaseContacts((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, nome: e.target.value } : x)),
                      )
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`compra-tel-${idx}`} className="text-xs">
                    Telefone
                  </Label>
                  <Input
                    id={`compra-tel-${idx}`}
                    type="tel"
                    value={c.telefone}
                    onChange={(e) =>
                      setPurchaseContacts((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, telefone: e.target.value } : x)),
                      )
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`compra-email-${idx}`} className="text-xs">
                    E-mail
                  </Label>
                  <Input
                    id={`compra-email-${idx}`}
                    type="email"
                    value={c.email}
                    onChange={(e) =>
                      setPurchaseContacts((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, email: e.target.value } : x)),
                      )
                    }
                  />
                </div>
                <div className="flex items-end gap-2">
                  {idx === purchaseContacts.length - 1 && (
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      aria-label="Mais responsáveis por compras"
                      onClick={() => setPurchaseContacts((prev) => [...prev, { ...EMPTY_CONTACT }])}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  )}
                  {purchaseContacts.length > 1 && (
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`Remover responsável por compras ${idx + 1}`}
                      onClick={() =>
                        setPurchaseContacts((prev) => prev.filter((_, i) => i !== idx))
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={() => void save()} disabled={saving}>
              {saving ? 'Salvando…' : 'Salvar rede'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default RedesClientesScreen
