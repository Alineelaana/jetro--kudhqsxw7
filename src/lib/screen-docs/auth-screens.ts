import type { ScreenDocEntry } from './types'

/**
 * Documentação (Lógica da Tela) das telas de AUTENTICAÇÃO do HURAM.
 * Conteúdo FIEL ao implementado em src/pages/Login.tsx e src/hooks/use-auth.tsx.
 */
export const AUTH_SCREEN_DOCS: Record<string, ScreenDocEntry> = {
  '/login': {
    route: '/login',
    title: 'Login Huram',
    moduleGroup: 'Acesso',
    docVersion: '1.0.0',
    lastUpdated: '2026-11-30',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Autenticar o usuário no ERP Huram com identidade visual própria (verde #063D30 e dourado #C69B45), resolvendo a empresa informada por texto com logo redonda de pré-visualização e aplicando o gate de vínculo empresa↔usuário antes de conceder a sessão.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Painel esquerdo com a logomarca Huram sobre fundo verde #063D30 com brilhos decorativos dourados.\n- Card branco com título "Bem-vindo ao Huram" e campos: Empresa (com datalist de sugestões das empresas ativas), Usuário e Senha (com botão de exibir/ocultar).\n- Botão de lupa ao lado do campo Empresa: resolve a empresa digitada por nome, nome fantasia, razão social, marca ou código e exibe abaixo do campo a logo REDONDA da empresa (upload marca_logo/logo → resolveOfficialLogoFallback → iniciais sobre marca_cor_primaria) com nome e razão social; quando não resolve, exibe o aviso "Empresa não encontrada. Verifique o nome digitado."\n- Checkbox "Lembrar meu acesso neste computador": grava {empresaId, empresaNome, username} em localStorage `huram_login_lembrado` — NUNCA a senha — e pré-preenche empresa e usuário no próximo acesso.\n- Aviso de inatividade (mensagem recebida do InactivityTracker via router state) exibido no card.\n- Desafio MFA: quando o usuário tem MFA ativo, a tela troca para o componente MfaVerifyScreen e só conclui a sessão após a verificação do segundo fator (com o MESMO gate de vínculo do fluxo regular).\n- Rodapé do card: "Acesso protegido pelo backend Huram. Nunca compartilhe sua senha."\n- Rodapé da página: "© 2026 Huram — Sistema Inteligente de Gestão." e crédito clicável "SAF TECNOLOGIA E GESTAO LTDA — CNPJ 65.768.215/0001-00" (abre https://saftecnologiaegestao.com.br/ em nova aba, rel noopener noreferrer).',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Gate de vínculo empresa↔usuário: a empresa digitada é resolvida por texto (resolverEmpresaPorTexto: nome/nome fantasia/razão social/marca/código) e o login valida se o usuário tem vínculo com ela — SUP passa sempre; usuário sem vínculo NÃO entra: é desautenticado, a sessão não é mantida, o bloqueio é registrado em auditoria (login_failed/sem_vinculo_empresa) e é exibida a mensagem "Usuário sem vínculo com esta empresa. Verifique a empresa selecionada ou solicite acesso ao administrador."\n- O MESMO gate vale no fluxo pós-MFA: quem entra com segundo fator passa pela mesma validação de vínculo, com o mesmo bloqueio e auditoria.\n- Multiempresa: o usuário entra com a empresa digitada como empresa ATIVA da sessão (empresaAtivaId); trocas posteriores continuam pelo seletor de empresa do shell do ERP.\n- "Lembrar login": grava apenas empresa + usuário em localStorage (huram_login_lembrado); a senha é nunca gravada em qualquer armazenamento.\n- A empresa digitada é opcional: sem empresa, o login segue o fluxo normal sem gate de vínculo e usa a empresa ativa do contexto/BrandProvider.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O usuário informa a empresa (opcional), usuário e senha e clica em Entrar.\n2. A empresa digitada é resolvida por texto; se não resolver, o formulário bloqueia com "Empresa não encontrada. Verifique o nome digitado ou clique na lupa."\n3. Ao clicar na lupa com empresa válida, a logo redonda é exibida abaixo do campo com nome/razão social.\n4. O login valida credenciais (authWithPassword) e, quando aplicável, o desafio MFA (secure-login + verificação do código).\n5. Após validar credenciais (e o segundo fator, quando houver), o gate de vínculo confere a empresa informada contra o vínculo do usuário (empresas_ids do record via getCurrentUserTenant; SUP passa sempre).\n6. Sem vínculo: desautentica, registra auditoria login_failed/sem_vinculo_empresa e exibe a mensagem de bloqueio, sem entrar.\n7. Com vínculo: define a empresa ativa (empresaAtivaId), grava o "lembrar login" (empresa + usuário, nunca senha) se marcado e navega para /admin.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleção PocketBase `empresas` (via contexto use-brand): nome, nome_fantasia, razao_social, marca_nome_exibicao, marca_cor_primaria, marca_logo, logo, code e o vínculo de empresas_ids lido do record `users` por getCurrentUserTenant.\n- localStorage `huram_login_lembrado` para o pré-preenchimento do "lembrar login".\n- Rota POST /backend/v1/audit/auth para auditoria de login.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- src/hooks/use-auth.tsx: login, mfaLoginVerify, mfaRequired, mfaCancel e gate validarVinculoEmpresa compartilhado entre o fluxo regular e o fluxo pós-MFA (helper bloquearLoginSemVinculo para desautenticação + auditoria).\n- src/hooks/use-brand.tsx: empresasDisponiveis, setEmpresaAtivaId, getFileUrl e resolveOfficialLogoFallback (fallback oficial de logo).\n- src/components/mfa-verify-screen.tsx: verificação do segundo fator (MFA).\n- src/components/auth/force-password-reset-screen.tsx: fluxo de redefinição obrigatória de senha quando exigido pelo backend.',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Tela pública: qualquer visitante autentica com usuário/senha válidos. O gate de vínculo é avaliado por usuário: SUP passa sempre; demais perfis precisam de vínculo com a empresa informada para entrar com ela ativa.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: Input, Label e Checkbox do kit shadcn/ui; ícones lucide-react (Building2, Search, Lock, Eye, EyeOff, Clock, AlertCircle, Loader2); MfaVerifyScreen.\n- Assets: logomarca Huram em src/assets/logo-huram-em-verde-e-dourado-1-6c1c1.png e paleta HURAM_PALETTE (src/lib/brand-assets).\n- Hooks: use-auth e use-brand.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Empresa digitada que não resolve por texto: bloqueia o submit com "Empresa não encontrada. Verifique o nome digitado ou clique na lupa." e, na lupa, exibe o aviso "Empresa não encontrada. Verifique o nome digitado." abaixo do campo.\n- Sem vínculo com a empresa informada (exceto SUP): bloqueio impeditivo do login — desautentica, registra auditoria login_failed/sem_vinculo_empresa e exibe "Usuário sem vínculo com esta empresa. Verifique a empresa selecionada ou solicite acesso ao administrador."\n- Erros de campo do backend (e-mail/usuário/senha) exibidos sob os respectivos inputs; erro geral em alerta com role="alert".\n- Falha do desafio MFA: retorna o erro real do backend ao MfaVerifyScreen e permanece no desafio até cancelar ou concluir a verificação; cancelar limpa o estado do desafio e volta ao formulário.',
    },
  },
}
