import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { SANKHYA_LABELS, sankhyaFieldType } from '@/lib/product-sankhya-fields'
import { cn } from '@/lib/utils'

interface SankhyaFieldRowProps {
  name: string
  value: string
  onChange: (name: string, value: string) => void
}

function SankhyaFieldRow({ name, value, onChange }: SankhyaFieldRowProps) {
  const type = sankhyaFieldType(name)
  const label = SANKHYA_LABELS[name]
  const isFlag =
    type === 'text' &&
    /^(TEM|USA|UTILIZA|EXIGE|INTEGRA|ENVIA|BLOQ|PERM|IMPL|RASTRE|CONTROLE|CONTROLADO|CONFERE|COMPONOBRIG|SOLCOMPRA|REMETER|BALANCA|PROD|RECUP|USACODBARRASQTD|USAPONTOS|LISTALPM|ONEROSO|TERMOLABIL|RECEITUARIO|APURAPRODEPE|INDESPPRODEPE|IMPORDEMCORTE|UTILORDCORTE|HRDOBRADA|SELECIONADO|CONFIRMAIMP|IMPRIMIR|GERACUSTCOMPSEG|PROMOCAO|FIXOAGENDA|VISIVELAPPOS|ATUNUVERSAO|INTEGRAFOX|OBRACONSTCIVIL|PRODUZAUT|PERMCOMPPROD|REGISTRARPESO|FRAGMENTALOTE|INCPESOBRUTO|INCPESOLIQUIDO|EXCLUIRCONF|NOTIFCONF|IMPETIQCONF|IMPETIQSEPWMS|UTILIZAENDFLUT|UTILSMARTCARD|TEMCRED|CREDPISCOFINSAQUIPAR|TEMMEDICAO|CONSPRODCAT42|USALOTEDTVAL|USALOTEDTFAB|EXIBCOMPEXPKIT|GRADEPADRAO|PRODINTERNO|OBTSTANTMEDENT|PARTICIPAADRCST|PRODSUJFECOP|GERIMPNRETREINFAQ|PRODALIADRCST|VENCOMPINDIV|COMERCIALIZACAOAGRI|CALCDIFAL|FORCAEXPECONECT|SERVPARAINDUST|EXIGELASTROCAMADAS|UTILIMP)/.test(
      name,
    )
  return (
    <div className="space-y-1.5">
      <Label htmlFor={`sk-${name}`} className="text-xs font-medium text-muted-foreground">
        {label ?? name.replace(/_/g, ' ')}
        <span className="ml-1 font-mono text-[10px] text-muted-foreground/60">({name})</span>
      </Label>
      {isFlag ? (
        <div className="flex h-9 items-center gap-2">
          <Switch
            id={`sk-${name}`}
            checked={value === 'S' || value === 'true' || value === '1'}
            onCheckedChange={(checked) => onChange(name, checked ? 'S' : 'N')}
          />
          <span className="text-xs text-muted-foreground">
            {value === 'S' || value === 'true' || value === '1' ? 'Sim' : 'Não'}
          </span>
        </div>
      ) : (
        <Input
          id={`sk-${name}`}
          type={type === 'number' ? 'number' : type === 'date' ? 'date' : 'text'}
          inputMode={type === 'number' ? 'decimal' : undefined}
          value={value}
          onChange={(e) => onChange(name, e.target.value)}
          className="h-9"
        />
      )}
    </div>
  )
}

interface SankhyaSectionGridProps {
  fields: string[]
  values: Record<string, string>
  onChange: (name: string, value: string) => void
  columns?: 2 | 3 | 4
}

/** Grade responsiva dos campos Sankhya de uma subseção. */
export function SankhyaSectionGrid({
  fields,
  values,
  onChange,
  columns = 3,
}: SankhyaSectionGridProps) {
  return (
    <div
      className={cn(
        'grid gap-4',
        columns === 2 && 'sm:grid-cols-2',
        columns === 3 && 'sm:grid-cols-2 lg:grid-cols-3',
        columns === 4 && 'sm:grid-cols-2 lg:grid-cols-4',
      )}
    >
      {fields.map((name) => (
        <SankhyaFieldRow key={name} name={name} value={values[name] ?? ''} onChange={onChange} />
      ))}
    </div>
  )
}

interface SankhyaSubsectionProps {
  title: string
  description?: string
  fields: string[]
  values: Record<string, string>
  onChange: (name: string, value: string) => void
  columns?: 2 | 3 | 4
  defaultOpen?: boolean
}

/** Subseção colapsável dentro de uma aba. */
export function SankhyaSubsection({
  title,
  description,
  fields,
  values,
  onChange,
  columns = 3,
  defaultOpen = true,
}: SankhyaSubsectionProps) {
  const [open, setOpen] = useState(defaultOpen)
  if (fields.length === 0) return null
  return (
    <div className="rounded-lg border">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left"
        aria-expanded={open}
      >
        <div>
          <p className="text-sm font-medium">{title}</p>
          {description && <p className="text-xs text-muted-foreground">{description}</p>}
        </div>
        <span
          className={cn(
            'shrink-0 text-muted-foreground transition-transform',
            open && 'rotate-180',
          )}
        >
          ▾
        </span>
      </button>
      {open && (
        <div className="border-t px-4 py-4">
          <SankhyaSectionGrid
            fields={fields}
            values={values}
            onChange={onChange}
            columns={columns}
          />
        </div>
      )}
    </div>
  )
}
