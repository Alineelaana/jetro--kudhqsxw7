import { useEffect, useRef, useState } from 'react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Command, CommandGroup, CommandItem, CommandList } from '@/components/ui/command'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Loader2, Search } from 'lucide-react'
import {
  searchClientesReceber,
  type ClienteOption,
} from '@/services/financial-receivable-numeracao'

interface ClienteSearchSelectProps {
  value: string
  onChange: (nome: string, clienteId: string) => void
  disabled?: boolean
}

/**
 * Campo "Cliente / Sacado" do modal de título a receber: busca com lista de
 * clientes já cadastrados na base (coleção partners, cliente = true). Ao
 * selecionar, devolve o NOME (gravado no campo texto cliente) e o ID do
 * cadastro (gravado em client_id, vínculo real com o cliente).
 */
export function ClienteSearchSelect({ value, onChange, disabled }: ClienteSearchSelectProps) {
  const [open, setOpen] = useState(false)
  const [term, setTerm] = useState(value || '')
  const [results, setResults] = useState<ClienteOption[]>([])
  const [searching, setSearching] = useState(false)
  const lastEmitted = useRef<string>(value || '')

  useEffect(() => {
    setTerm(value || '')
    lastEmitted.current = value || ''
  }, [value])

  useEffect(() => {
    if (!open) return
    let active = true
    setSearching(true)
    const timer = setTimeout(async () => {
      const rows = await searchClientesReceber(term)
      if (active) {
        setResults(rows)
        setSearching(false)
      }
    }, 250)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [term, open])

  const selectCliente = (c: ClienteOption) => {
    lastEmitted.current = c.nome
    setTerm(c.nome)
    setOpen(false)
    onChange(c.nome, c.id)
  }

  return (
    <div className="space-y-1">
      <Label className="text-xs">Cliente / Sacado *</Label>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={term}
              onChange={(e2) => {
                setTerm(e2.target.value)
                setOpen(true)
              }}
              onFocus={() => setOpen(true)}
              placeholder="Digite para buscar cliente cadastrado"
              disabled={disabled}
              autoComplete="off"
              aria-label="Cliente / Sacado — buscar cliente cadastrado"
              className="h-8 pl-8 pr-8 text-xs focus-visible:ring-[#005B2E]"
            />
            {searching && (
              <Loader2 className="absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-muted-foreground" />
            )}
          </div>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          onOpenAutoFocus={(e2) => e2.preventDefault()}
          className="w-[--radix-popover-trigger-width] p-0"
        >
          <Command shouldFilter={false}>
            <CommandList>
              {results.length === 0 && !searching && (
                <div className="px-3 py-4 text-xs text-muted-foreground text-center">
                  {term.trim()
                    ? 'Nenhum cliente cadastrado encontrado para "' + term.trim() + '".'
                    : 'Nenhum cliente cadastrado na base.'}
                </div>
              )}
              {results.length > 0 && (
                <CommandGroup heading="Clientes cadastrados">
                  {results.map((c) => (
                    <CommandItem
                      key={c.id}
                      value={c.id}
                      onSelect={() => selectCliente(c)}
                      className="text-xs"
                    >
                      <div className="flex flex-col">
                        <span className="font-medium">{c.nome}</span>
                        {c.documento && (
                          <span className="text-muted-foreground">{c.documento}</span>
                        )}
                      </div>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      <p className="text-[10px] text-muted-foreground">
        Selecione um cliente da base — o título fica vinculado ao cadastro.
      </p>
    </div>
  )
}
