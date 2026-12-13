import { useParams } from 'react-router-dom'
import { Navigate } from 'react-router-dom'
import { CadastrosPanel } from '@/components/cadastros/cadastros-panel'
import { PerfisPermissoesUnifiedScreen } from '@/components/configuracoes/perfis-permissoes-unified-screen'
import { RedesClientesScreen } from '@/components/cadastros/redes-clientes-screen'
import { ProductsImportScreen } from '@/components/cadastros/products-import-screen'

// Rotas antigas de Clientes/Fornecedores redirecionam para a base unificada Parceiros
const LEGACY_PARTNER_ROUTES: Record<string, string> = {
  clientes: 'parceiros',
  fornecedores: 'parceiros',
}

// Mapeamento de segmento de URL para a key de cadastro em CADASTROS
const ROUTE_TO_CADASTRO_KEY: Record<string, string> = {
  bancos: 'bancos',
  categorias: 'categorias',
  'centros-custo': 'centros_custo',
  'condicoes-pagamento': 'condicoes_pagamento',
  'contas-bancarias': 'contas_bancarias',
  empresas: 'empresas',
  filiais: 'filiais',
  'formas-pagamento': 'formas_pagamento',
  'importacao-produtos': 'importacao_produtos',
  marcas: 'marcas',
  parceiros: 'parceiros',
  'perfis-permissoes': 'perfis_permissoes',
  'plano-contas': 'plano_contas',
  produtos: 'produtos',
  'redes-clientes': 'redes_clientes',
  representantes: 'representantes',
  servicos: 'servicos',
  subcategorias: 'subcategorias',
  'tabelas-precos': 'tabelas_precos',
  transportadoras: 'transportadoras',
  'unidades-medida': 'unidades_medida',
  usuarios: 'usuarios',
  vendedores: 'vendedores',
}

interface CadastrosProps {
  screen?: string
}

export default function Cadastros({ screen }: CadastrosProps) {
  const params = useParams<{ screen?: string }>()
  const resolvedScreen = screen || params.screen || 'empresas'

  // Consolidação §2 do revisao-operacao.md (Usuários): a tela única de Usuários é /admin/usuarios
  // (UserManagement). Link antigo do grupo Cadastros redireciona preservando o acesso autorizado.
  if (resolvedScreen === 'usuarios') {
    return <Navigate to="/admin/usuarios" replace />
  }

  if (LEGACY_PARTNER_ROUTES[resolvedScreen]) {
    return <Navigate to="/admin/cadastros/parceiros" replace />
  }

  const cadastroKey = ROUTE_TO_CADASTRO_KEY[resolvedScreen] || resolvedScreen

  if (cadastroKey === 'perfis_permissoes') {
    return (
      <div className="p-4 sm:p-6">
        <PerfisPermissoesUnifiedScreen />
      </div>
    )
  }

  if (cadastroKey === 'redes_clientes') {
    return <RedesClientesScreen />
  }

  if (cadastroKey === 'importacao_produtos') {
    return (
      <div className="p-4 sm:p-6">
        <ProductsImportScreen />
      </div>
    )
  }

  return (
    <div className="p-4 sm:p-6">
      <CadastrosPanel cadastroKey={cadastroKey} />
    </div>
  )
}
