import type { ScreenDocEntry } from './types'

/**
 * Documentação técnica ("Lógica da Tela") do MÓDULO CHAMADOS e do MENU LATERAL.
 * Conteúdos em UMA linha com \n literal (regra do projeto — quebra de linha real
 * dentro de string de aspas simples quebra o build).
 */
export const CHAMADOS_SCREEN_DOCS: Record<string, ScreenDocEntry> = {
  '/admin/chamados': {
    route: '/admin/chamados',
    title: 'Central de Chamados',
    moduleGroup: 'Chamados',
    docVersion: '1.0.0',
    lastUpdated: '2026-12-13',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Unificar Meus Chamados e Novo Chamado em uma única Central com sub-abas: o usuário abre, acompanha e responde suas solicitações corporativas em um só lugar.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Sub-abas "Meus Chamados" e "Novo Chamado" dentro da Central.\n- Listagem dos chamados do próprio usuário com filtros e busca.\n- Exportação (exportTitle "Central de Chamados — Huram ERP").\n- Detalhes do chamado com timeline de interações.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Cada usuário vê apenas os chamados vinculados a ele (aberto por ele ou onde é atendente).\n- Perfis operacionais (COMERCIAL, FINANCEIRO, SDR, Vendedor) enxergam SOMENTE a Central — Painel e SLA são restritos a gestão.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O usuário acessa Chamados > Central de Chamados pelo menu lateral.\n2. Na sub-aba "Meus Chamados", acompanha e responde suas solicitações.\n3. Na sub-aba "Novo Chamado", registra uma nova solicitação com categoria, prioridade e descrição.\n4. O detalhe do chamado abre em painel dedicado com timeline de interações.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleção `chamados` (PocketBase), filtrada pelo usuário logado; categorias e SLA das coleções de configuração do módulo.\n- Pendente de validação técnica: nome exato das coleções de categorias/interações.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Widget "Central de Chamados Corporativa" na tela inicial (central-chamados-home-widget).\n- Relatório de chamados em HTML para impressão (relatorio-chamados-modal).',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Menu: item visível apenas com canViewChamados (SUP, PADRAO, GESTAO, DIRETORIA, COMERCIAL, FINANCEIRO, SDR, Vendedor).\n- Gate de URL direta: Layout.tsx + checkProfileScreenAccess (perfil dinâmico via perfis_permissoes).',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- `src/pages/ChamadosPage.tsx` (roteador por slug).\n- `src/components/chamados/screens/screen-central-chamados.tsx`.\n- `src/components/chamados/chamado-detalhes-screen.tsx`, `meus-chamados-screen.tsx`, `novo-chamado-screen.tsx`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Falha ao carregar a listagem: painel vazio com botão de recarregar; erros de rede exibem toast traduzido (translatePbMessage).',
    },
  },

  '/admin/chamados/painel': {
    route: '/admin/chamados/painel',
    title: 'Painel de Chamados',
    moduleGroup: 'Chamados',
    docVersion: '1.0.0',
    lastUpdated: '2026-12-13',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Visão operacional/gerencial da fila de chamados da empresa: distribuição, fila por atendente, tempos e gargalos.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Fila consolidada de todos os chamados (não só os do usuário).\n- Filtros por status, prioridade, categoria e atendente.\n- Ações de triagem: atribuir, mudar status, responder.\n- Relatório de chamados para impressão.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Exclusivo para perfis de gestão: canViewPainelChamados (SUP, GESTAO, DIRETORIA).\n- Perfis operacionais (COMERCIAL, FINANCEIRO, SDR, Vendedor) NÃO veem o Painel — enxergam apenas a Central.\n- Isolamento por empresa ativa (multitenancy) nos filtros de listagem.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O gestor acessa Chamados > Painel de Chamados pelo menu lateral.\n2. Aplica filtros de status/prioridade/categoria/atendente.\n3. Abre um chamado para triagem: atribui atendente, muda status, responde.\n4. Gera relatório para impressão quando necessário.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleção `chamados` (PocketBase), visão consolidada da empresa ativa.\n- Pendente de validação técnica: nome exato das coleções de atendentes/categorias.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Relatório de chamados (relatorio-chamados-modal) com impressão HTML.\n- Agendamento de relatório "Painel Central de Chamados" no report-schedule-registry.',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Menu: item visível apenas com canViewPainelChamados (SUP, GESTAO, DIRETORIA).\n- Gate de URL direta: Layout.tsx + checkProfileScreenAccess.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- `src/pages/ChamadosPage.tsx`.\n- `src/components/chamados/screens/screen-painel-chamados.tsx` → `painel-chamados-screen.tsx`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Falha ao carregar a fila: estado vazio com recarregar; erros exibem toast traduzido (translatePbMessage).',
    },
  },

  '/admin/chamados/sla': {
    route: '/admin/chamados/sla',
    title: 'SLA de Chamados',
    moduleGroup: 'Chamados',
    docVersion: '1.0.0',
    lastUpdated: '2026-12-13',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Configurar e monitorar os acordos de nível de serviço (SLA) de atendimento por categoria/prioridade dos chamados.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Configuração de SLA por categoria/prioridade (screen-sla).\n- Painel de SLA (screen-painel-sla) com monitoramento de prazos e estouro.\n- Cadastro de metas de tempo de primeira resposta e de resolução.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Exclusivo para perfis de gestão: canViewSlaChamados (SUP, GESTAO, DIRETORIA).\n- Perfis operacionais NÃO configuram SLA.\n- Rotas /admin/chamados/painel-sla e /admin/chamados/sla caem na mesma tela (roteador ChamadosPage).',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O gestor acessa Chamados > SLA pelo menu lateral.\n2. Configura metas por categoria/prioridade.\n3. Acompanha no painel de SLA os chamados dentro do prazo, próximos do vencimento e estourados.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções de configuração de SLA do módulo Chamados (PocketBase).\n- Pendente de validação técnica: nome exato das coleções de SLA.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Configuração de SLA (configuracao-sla-screen) alimenta os prazos usados no Painel e nas notificações.',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Menu: item visível apenas com canViewSlaChamados (SUP, GESTAO, DIRETORIA).\n- Gate de URL direta: Layout.tsx + checkProfileScreenAccess.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- `src/pages/ChamadosPage.tsx`.\n- `src/components/chamados/screens/screen-sla.tsx` e `screen-painel-sla.tsx`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Falha ao salvar a configuração: formulário permanece aberto com toast traduzido (translatePbMessage).',
    },
  },

  'menu-lateral': {
    route: 'menu-lateral',
    title: 'Menu Lateral (navegação global)',
    moduleGroup: 'Geral',
    docVersion: '1.1.0',
    lastUpdated: '2026-12-13',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Documentar o comportamento do menu lateral global do ERP HURAM (AdminSidebar), incluindo a fase 2 da revisão pré-operacional: acordeão por módulo, item ativo, busca e favoritos.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Acordeão por módulo: apenas um módulo aberto por vez; abrir um módulo fecha o anterior (estado em useState).\n- Item ativo destacado (admin-menu-link.tsx) por rota exata.\n- Persistência de rolagem em sessionStorage ao trocar de rota (F5 preserva a posição).\n- Busca com teclado: digitação filtra itens do menu, tolerante a acentos (normalização NFD); Enter abre o primeiro resultado; Esc limpa.\n- Favoritos por usuário: estrela em cada item, persistidos via use-user-preferences (coleção user_preferences, sem migração nova); seção "Favoritos" recolhível no topo.\n- Ordem alfabética pt-BR garantida por sortAdminMenu.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Regra inviolável do Jetro: navegação externa exclusivamente pelo menu lateral, com submenus de rota funcional própria, ordem alfabética e item ativo destacado.\n- Itens com `perm` são filtrados pela função estática de permissões (ex.: Chamados — Central/Painel/SLA).\n- Gate por URL direta permanece em Layout.tsx (checkProfileScreenAccess com perfis dinâmicos).\n- SUP vê todo o menu.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. Usuário abre/fecha módulos no acordeão; a rolagem é salva em sessionStorage e restaurada.\n2. Digita para buscar: resultados filtrados tolerantes a acentos; Enter navega.\n3. Marca estrela para favoritar; a seção Favoritos fica no topo e pode ser recolhida.\n4. Clica no item: rota abre com o item ativo destacado.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- `src/lib/admin-menu-config.ts` (estrutura do menu) e `src/lib/permissions.ts` (perm).\n- Favoritos: `src/hooks/use-user-preferences.tsx` → coleção `user_preferences`.\n- Rolagem: sessionStorage.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Layout.tsx (gate por URL direta), GlobalSearchBar, ScreenLogicDrawer (botão Lógica da Tela).',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Menu por perfil: itens com perm + checkProfileScreenAccess dinâmico; Chamados — Central liberada para perfis operacionais, Painel e SLA restritos a gestão.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- `src/components/admin-sidebar.tsx`, `src/components/admin-menu-link.tsx`, `src/lib/admin-menu-config.ts`, `src/hooks/use-user-preferences.tsx`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Falha ao carregar preferências: menu segue com favoritos vazios (graceful degradation, sem bloqueio de navegação).',
    },
  },
}
