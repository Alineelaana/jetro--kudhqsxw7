/**
 * Configuração central da regra especial de desconto comercial por vendedor
 * (regra Gran Romano). A regra vale EXCLUSIVAMENTE para as 3 empresas do grupo:
 * - t4wx2m5n5jucy9z — matriz GRAN-ROMANO (raiz CNPJ 33516806000196)
 * - y44jlxfap2sdcyq — filial
 * - 0gaubzi9jasu4ci — filial
 * O front-end usa esta lista para exibir/editar a marca do vendedor; o backend
 * (AvatarFV) repete a mesma lista inline (JSVM não compartilha módulos do SPA).
 */
export const GRAN_ROMANO_EMPRESA_IDS = [
  't4wx2m5n5jucy9z',
  'y44jlxfap2sdcyq',
  '0gaubzi9jasu4ci',
] as const

/**
 * Retorna true quando algum dos IDs informados pertence ao grupo Gran Romano.
 * Aceita um único id, um array de ids (empresas_ids) ou lista mista.
 */
export function isGranRomanoEmpresa(empresaIds: string | string[] | undefined | null): boolean {
  if (!empresaIds) return false
  const list = Array.isArray(empresaIds) ? empresaIds : [empresaIds]
  return list.some((id) => (GRAN_ROMANO_EMPRESA_IDS as readonly string[]).includes(String(id)))
}

/** Motivo padrão gravado no pedido pendente de análise comercial. */
export const COMMERCIAL_ANALYSIS_PENDING_REASON =
  'Desconto acima do limite — pendente de análise comercial'
