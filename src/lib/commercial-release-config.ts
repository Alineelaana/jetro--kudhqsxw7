/**
 * commercial-release-config.ts
 * Configuração central da flag "Liberador" (v0.0.797).
 *
 * users.liberador: bool — usuário pode emitir liberações comerciais.
 * users.liberador_tipos: json — array de tipos que ele pode liberar.
 * Estrutura extensível: novos tipos entram apenas nesta lista.
 */

export const RELEASE_TYPES = [
  'bonificacao',
  'consumo_proprio',
  'desconto_acima',
  'restricao_financeira',
  'flex',
] as const

export type ReleaseType = (typeof RELEASE_TYPES)[number]

export const RELEASE_TYPE_LABELS: Record<ReleaseType, string> = {
  bonificacao: 'Pedidos de bonificação',
  consumo_proprio: 'Pedidos de consumo próprio',
  desconto_acima: 'Pedidos com desconto acima do permitido nos itens',
  restricao_financeira: 'Pedidos com restrição financeira',
  flex: 'Pedidos com FLEX acima de 10% do item',
}

/** Tipos marcados no usuário (campo json pode vir string, array ou vazio). */
export function parseLiberadorTipos(value: unknown): ReleaseType[] {
  if (!value) return []
  let arr: unknown[] = []
  if (Array.isArray(value)) arr = value
  else if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value)
      arr = Array.isArray(parsed) ? parsed : [parsed]
    } catch {
      arr = value
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    }
  }
  return arr
    .map((t) => String(t).trim())
    .filter((t): t is ReleaseType => (RELEASE_TYPES as readonly string[]).includes(t))
}

/** Usuário pode liberar pedidos deste tipo? (SUP sempre pode — avaliado pelo chamador.) */
export function canReleaseType(
  user: { liberador?: unknown; liberador_tipos?: unknown } | null | undefined,
  type: ReleaseType,
): boolean {
  if (!user) return false
  if (!user.liberador) return false
  return parseLiberadorTipos(user.liberador_tipos).includes(type)
}

/** Motivo de pendência gravado em restricao_motivo para bonificação. */
export const BONIFICACAO_PENDING_REASON =
  'Pedido de bonificação aguardando liberação comercial (vínculo com pedido de venda validado)'
