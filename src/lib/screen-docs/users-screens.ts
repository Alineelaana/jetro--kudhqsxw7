import type { ScreenDocEntry } from './types'

/**
 * DOCS DAS TELAS DE USUÁRIOS — CONSOLIDAÇÃO 1 (§2 do revisao-operacao.md)
 *
 * Tela única em /admin/usuarios (UsersAdminPage) reunindo:
 * - Aba Gestão: CRUD integral de usuários (UserManagement, antes órfão em
 *   /admin/cadastros/usuarios, rota hoje apenas redirecionada para cá).
 * - Aba Auditoria de Acessos: UsersTable + UserDetailsScreen + RetentionPolicyDialog.
 *
 * ATENÇÃO: conteúdos em UMA linha com \n literal (quebra real dentro da string quebra o build).
 */
export const USERS_SCREEN_DOCS: Record<string, ScreenDocEntry> = {
  '/admin/usuarios': {
    route: '/admin/usuarios',
    title: 'Central de Usuários',
    moduleGroup: 'Cadastros',
    docVersion: '1.0.0',
    lastUpdated: '2026-12-13',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Tela ÚNICA de usuários do ERP HURAM (Consolidação 1 do plano de revisão pré-operatório): reunir em uma entrada principal a GESTÃO DE CADASTRO de usuários (criação, edição, ativar/desativar, exclusão e busca — CRUD integral do antigo UserManagement) e a AUDITORIA DE ACESSOS (histórico de autenticação, sessões, alertas e política de retenção), em abas internas, preservando campos, validações, realtime, logs de auditoria e gates de permissão de cada recurso.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Abas internas: "Gestão" (CRUD de cadastro) e "Auditoria de Acessos" (visão auditiva), renderizadas conforme os gates de permissão.\n- Aba GESTÃO (componente UserManagement): listagem de usuários com busca textual; criação via "Novo Cadastro" com código sequencial automático (máximo existente + 1); edição via UserEditDialog; toggle ativo/inativo; exclusão; realtime (acompanha alterações de outros operadores sem recarregar).\n- Formulário de criação/edição: login único global, senha com política (mínimo 8 caracteres, "criar nova senha no próximo login" com log de auditoria), CPF validado com dígitos verificadores e formatado, perfil vinculado a perfis_permissoes (getPerfisPermissoes), setor/role legado, cargo, multiempresa com seleção de empresas (empresas_ids), empresa padrão e filial (gravado em usuarios_empresas), timeout de inatividade entre 1 e 480 minutos (padrão 480), avatar com limite de 2MB, toggle "Pode vender com desconto acima do permitido" (exclusivo de usuário SUP e das 3 empresas Gran Romano).\n- Aba AUDITORIA DE ACESSOS (UsersTable + UserDetailsScreen): visão geral de usuários com indicadores de risco, detalhe por usuário com histórico de eventos de autenticação, sessões ativas (com encerramento, conforme gate), alertas e coordenadas precisas (conforme gate); exportação (conforme gate) e configuração da política de retenção via RetentionPolicyDialog (conforme gate).\n- Rotas: /admin/usuarios é a entrada principal; /admin/cadastros/usuarios (endereço antigo) apenas redireciona para /admin/usuarios (Navigate replace), mantido como encaminhamento de link antigo.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Apenas usuários com papel autorizado criam novos usuários (bloqueio no servidor pelo hook on_user_create).\n- Senha mínima de 8 caracteres e tempo de inatividade entre 1 e 480 minutos (padrão corporativo: 480 min).\n- CPF validado com dígitos verificadores quando informado; foto de perfil limitada a 2MB.\n- Login é único globalmente entre todas as empresas do grupo (validado preventivamente antes da gravação).\n- Usuário criado nasce verificado (verified = true no hook de banco, pós-validação), conseguindo logar no primeiro acesso com a senha definida no cadastro.\n- Campos de MFA nunca podem ser definidos manualmente na criação.\n- Vínculos multiempresa gravados na coleção usuarios_empresas (usuario, empresa, filial_padrao, ativo); se nenhuma empresa for informada, a criação é revertida (o usuário não fica gravado sem vínculo); falha ao gravar o vínculo reverte a criação (usuário recém-criado é excluído, sem registro órfão).\n- O código sequencial é calculado como máximo existente + 1; como a criação falha é revertida por completo, não há furo na sequência.\n- Toggle "Pode vender com desconto acima do permitido": liberado EXCLUSIVAMENTE pelo Huram e por usuário SUP (nível irrestrito) — admin comum não vê nem altera o campo, e a integração Avatar FV (rotas /backend/v1/erp e /backend/v2/erp) não tem autorização para defini-lo/alterá-lo (hook users_discount_flag_guard.js recusa com 403 qualquer mudança por chamador não-SUP); visível/alterável apenas quando o usuário pertence a uma das 3 empresas Gran Romano.\n- As permissões de Gestão (SUP) e as capacidades de Auditoria são regras SEPARADAS, mantidas sem fundir (decisão a validar pelo usuário).',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O administrador acessa Cadastros > Usuários no menu lateral (rota /admin/usuarios; o endereço antigo /admin/cadastros/usuarios redireciona para cá).\n2. Na aba GESTÃO, clica em "Novo Cadastro"; o sistema pré-carrega o próximo código sequencial. Preenche os dados, marca as empresas vinculadas e salva; em erro de validação o formulário permanece aberto com o erro traduzido campo a campo; em sucesso o modal fecha, a listagem recarrega (realtime) e um toast confirma.\n3. Na mesma aba pode editar (UserEditDialog), ativar/desativar, excluir e buscar usuários.\n4. Na aba AUDITORIA DE ACESSOS (visível conforme gates), seleciona um usuário na tabela para abrir o detalhe com eventos, sessões e alertas; pode exportar, encerrar sessões e configurar a política de retenção conforme suas permissões.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `users`, `usuarios_empresas`, `empresas`, `filiais`, `perfis_permissoes`, `audit_logs` (via `src/services/users.ts`, `src/lib/profile-permissions.ts` e `src/services/user-audit-service.ts`).',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Hook de servidor `pocketbase/hooks/on_user_create.js`: autorização de criação (apenas SUP), sanitização pós-validação (role padrão, limpeza de MFA, verified = true) e finalização da gravação via e.next().\n- Hook `pocketbase/hooks/users_discount_flag_guard.js`: defende o campo pode_desconto_acima (403 para não-SUP).\n- Hook `pocketbase/hooks/auth_audit_user_security.js`: trata pode_desconto_acima como campo sensível (bloqueio de elevação e auditoria).\n- Tradução de erros de validação `src/lib/pocketbase/translate.ts` (reexportada em errors.ts).\n- Auditoria `registerAuditLog` quando a opção "Criar nova senha no próximo login" é ativada ou o toggle de desconto é alterado pelo SUP.\n- Serviço de auditoria `src/services/user-audit-service.ts` (fetchUsersAuditOverview, fetchUserAuthHistory, fetchUserSessions, fetchUserAlerts).',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Acesso à tela (e à aba GESTÃO): `canManageUsers(role)` de @/lib/permissions — perfis SUP/administradores; sem o gate a tela exibe bloqueio "Acesso Restrito".\n- Ações internas do CRUD (criar, editar, ativar/desativar, excluir): guard `isAdmin` do hook de auth, regra vigente preservada dentro do componente UserManagement.\n- Aba AUDITORIA DE ACESSOS: exibida quando o perfil tem qualquer capacidade auditiva — `canExportUserAudit`, `canManageRetentionPolicy`, `canTerminateUserSessions` ou `canViewUserPreciseCoords`; cada ação interna respeita o seu gate específico (exportação, retenção, encerramento de sessões, coordenadas precisas).\n- Criação também recusada no servidor para não-SUP (erro traduzido).',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: `UsersAdminPage` (src/pages/UsersAdminPage.tsx, abas), `UserManagement` + `UserEditDialog` (src/components/user-management.tsx), `UsersTable`, `UserDetailsScreen`, `RetentionPolicyDialog` (src/components/users/).\n- Serviços: `src/services/users.ts` (createUser, updateUser, getUsers, getNextUserCodigo, isLoginTakenGlobally), `src/services/user-audit-service.ts`, `src/services/audit-logs.ts`.\n- Configuração: rota /admin/usuarios + redirect /admin/cadastros/usuarios no App.tsx; item de menu em Cadastros (admin-menu-config.ts).',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Falha no vínculo com a empresa (usuarios_empresas) reverte a criação do usuário e exibe erro explícito no modal — nunca toast de sucesso com código, e não deixa usuário órfão.\n- Erros de validação do PocketBase são traduzidos campo a campo com rótulo amigável em português (translatePbMessage).\n- Falha de rede/consulta na auditoria: a listagem segue carregável com estado de erro/refresh na tabela.\n- Acesso sem permissão: tela de bloqueio com botão de retorno ao painel.',
    },
  },
}
