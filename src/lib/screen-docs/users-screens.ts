import type { ScreenDocEntry } from './types'

/**
 * Documentação técnica da Central de Usuários (/admin/usuarios).
 * Consolidação 1 (revisao-operacao.md §2): tela ÚNICA do processo de usuários.
 * A antiga tela de usuários de Cadastros (/admin/cadastros/usuarios) foi desativada
 * e redireciona para cá, preservando o acesso autorizado.
 */
export const USERS_SCREEN_DOCS: Record<string, ScreenDocEntry> = {
  '/admin/usuarios': {
    route: '/admin/usuarios',
    title: 'Usuários',
    moduleGroup: 'Administração',
    docVersion: '1.0.0',
    lastUpdated: '2026-12-13',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Ser a TELA ÚNICA de gestão de usuários e auditoria de acessos do Huram ERP: concentra a listagem de usuários com seus dados de acesso, o detalhamento por usuário (histórico de autenticação, sessões ativas e alertas de segurança), a exportação de auditoria e a configuração da política de retenção de dados. Consolidação 1 do plano de revisão de operação (revisao-operacao.md §2): as telas duplicadas de usuários foram unificadas aqui e a rota legada /admin/cadastros/usuarios redireciona para esta tela, sem quebrar links antigos e preservando o gate de autorização.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Tabela de Usuários (UsersTable): lista todos os usuários carregados do overview de auditoria, com atualização manual (botão refresh) e seleção de um usuário para abrir os detalhes.\n- Detalhes do Usuário (UserDetailsScreen): visão completa do usuário selecionado com histórico de eventos de autenticação, sessões ativas e alertas de segurança; botões Voltar e Atualizar (recarrega as três consultas do usuário).\n- Exportação de auditoria: habilitada somente para perfis autorizados (canExportUserAudit).\n- Encerramento de sessões: ação de encerrar sessões do usuário disponível somente para perfis autorizados (canTerminateUserSessions).\n- Coordenadas precisas de geolocalização nos eventos: exibidas somente para perfis autorizados (canViewUserPreciseCoords).\n- Política de retenção (RetentionPolicyDialog): diálogo de configuração da retenção de dados de auditoria, aberto apenas para perfis com canManageRetentionPolicy.\n- Tela de bloqueio "Acesso Restrito": usuários sem autorização veem aviso claro com botão de volta ao painel, em vez da tela.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Acesso autorizado somente quando canManageUsers(userRole) é verdadeiro — administradores e supervisores (SUP); qualquer outro perfil vê o bloqueio "Acesso Restrito" e as consultas não são disparadas.\n- Cada capacidade (exportar auditoria, encerrar sessões, ver coordenadas precisas, gerenciar retenção) é gate independente avaliado por perfil (prata, ouro, gerencial, ADM, master) via src/lib/permissions — o mesmo usuário pode ver a lista sem poder exportar, por exemplo.\n- A flag pode_desconto_acima é EXCLUSIVA do Huram e somente para usuário SUP: o front faz o gate e o guard do backend (users_discount_flag_guard.js) recusa com 403 tentativa de usuário não-SUP.\n- Consolidação: /admin/cadastros/usuarios (tela antiga desativada) redireciona para /admin/usuarios; a entrada no menu é única (Administracao > Usuários, ordem alfabética).\n- Ao selecionar um usuário, as três consultas de detalhe (histórico, sessões, alertas) rodam em paralelo; enquanto carregam, é exibido o estado "Carregando histórico completo de acessos...".',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. Usuário autorizado abre /admin/usuarios (menu lateral) ou é redirecionado da rota legada /admin/cadastros/usuarios.\n2. A tela consulta o overview de auditoria (fetchUsersAuditOverview) e monta a tabela de usuários.\n3. O usuário clica em um registro da tabela: a tela troca para o modo detalhe e dispara em paralelo fetchUserAuthHistory (por id e e-mail), fetchUserSessions e fetchUserAlerts.\n4. No detalhe, conforme o perfil, o operador exporta a auditoria, encerra sessões, visualiza coordenadas precisas ou atualiza os dados.\n5. "Voltar" retorna à tabela; a configuração de retenção é aberta pelo diálogo quando o perfil tem permissão.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Serviço src/services/user-audit-service.ts: fetchUsersAuditOverview (lista consolidada de usuários UserAuditRecord), fetchUserAuthHistory (eventos AuthEvent), fetchUserSessions (sessões AuditSession) e fetchUserAlerts (alertas AuditAlert).\n- Coleções PocketBase de usuários e auditoria de acessos, via cliente src/lib/pocketbase/client.ts.\n- Papel do usuário logado via hook use-auth (userRole).',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Guard backend users_discount_flag_guard.js (pb_hooks): protege a flag pode_desconto_acima (403 para não-SUP) — complemento servidor das gates de front.\n- Hook de permissões src/lib/permissions.ts (canManageUsers, canViewUserPreciseCoords, canTerminateUserSessions, canExportUserAudit, canManageRetentionPolicy).\n- Diálogo de retenção de dados (src/components/users/retention-policy-dialog.tsx).',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Entrada na tela: canManageUsers (administradores e SUP). Sem autorização: bloqueio "Acesso Restrito", sem carregamento de dados.\n- Exportação de auditoria: canExportUserAudit.\n- Encerramento de sessões: canTerminateUserSessions.\n- Visualização de coordenadas precisas: canViewUserPreciseCoords.\n- Política de retenção: canManageRetentionPolicy.\n- Flag pode_desconto_acima: exclusiva do Huram, somente SUP (gate no front + guard users_discount_flag_guard.js no backend).',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Página: src/pages/UsersAdminPage.tsx.\n- Componentes: src/components/users/users-table.tsx, src/components/users/user-details-screen.tsx, src/components/users/retention-policy-dialog.tsx.\n- Serviço: src/services/user-audit-service.ts. Permissões: src/lib/permissions.ts.\n- shadcn/ui (Button) e react-router-dom (Link do bloqueio de acesso).',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Acesso não autorizado: bloqueio renderizado com ícone de escudo, mensagem explicativa e botão "Voltar para o Painel" — não é erro, é gate.\n- Falha nas consultas do usuário selecionado: o carregamento termina (finally) e os detalhes exibem o que foi obtido; atualização disponível pelo botão da tela.\n- Estado vazio/refresh: a tabela pode ser recarregada manualmente a qualquer momento pelo botão de atualização.',
    },
  },
}
