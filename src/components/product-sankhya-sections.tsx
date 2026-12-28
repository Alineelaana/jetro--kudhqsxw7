/**
 * Distribuição dos grupos Sankhya (catálogo da migração 0417) pelas abas do
 * ProductFormDialog e o bloco renderizado de cada aba — mantém o
 * product-form-dialog.tsx enxuto.
 */
import { SankhyaSubsection } from '@/components/product-sankhya-fields'
import { SANKHYA_GROUPS, type SankhyaGroup } from '@/lib/product-sankhya-fields'

export type SankhyaTabId = 'general' | 'tax' | 'prices' | 'stock' | 'integracoes'

/** Aba de destino de cada grupo do catálogo (SANKHYA_GROUPS). */
export const SANKHYA_TAB_BY_GROUP: Record<string, SankhyaTabId> = {
  identificacao: 'general',
  codigos: 'general',
  embalagem: 'general',
  classificacao: 'tax',
  tributos: 'tax',
  estoque_wms: 'stock',
  comercial_contabil: 'prices',
  integracoes: 'integracoes',
  especificos: 'integracoes',
  outros: 'integracoes',
}

export function getSankhyaGroupsForTab(tab: SankhyaTabId): SankhyaGroup[] {
  return SANKHYA_GROUPS.filter((g) => (SANKHYA_TAB_BY_GROUP[g.id] ?? 'integracoes') === tab)
}

interface SankhyaTabSectionProps {
  tab: SankhyaTabId
  values: Record<string, string>
  onChange: (name: string, value: string) => void
}

/** Blocos Sankhya de UMA aba, renderizados abaixo dos campos próprios da aba. */
export function SankhyaTabSection({ tab, values, onChange }: SankhyaTabSectionProps) {
  const grupos = getSankhyaGroupsForTab(tab)
  if (grupos.length === 0) return null
  return (
    <div className="mt-8 space-y-4 border-t pt-6">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Campos Sankhya (planilha TGFPRO) — todos opcionais
      </p>
      {grupos.map((g) => (
        <SankhyaSubsection
          key={g.id}
          title={g.title}
          description={g.description}
          fields={g.fields}
          values={values}
          onChange={onChange}
          columns={4}
          defaultOpen={false}
        />
      ))}
    </div>
  )
}
