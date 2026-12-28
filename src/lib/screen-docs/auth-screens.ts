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
    docVersion: '1.4.1',
    lastUpdated: '2026-12-29',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Autenticar o usuário no ERP Huram com identidade visual própria (verde #063D30 e dourado #C69B45), buscando a empresa por texto com lista de resultados clicáveis, selecionando-a com a logo redonda de pré-visualização e aplicando o gate de vínculo empresa↔usuário antes de conceder a sessão. Abaixo do card, a frase institucional sobre agentes de IA; à direita, um painel com a logomarca no centro e um anel/órbita girando de funcionalidades do sistema.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Painel ESQUERDO (intacto): card branco com título "Bem-vindo ao Huram" e campos Empresa (com datalist de sugestões das empresas ativas), Usuário e Senha (com botão de exibir/ocultar).\n- Botão de lupa ao lado do campo Empresa: busca (resolverEmpresasPorTexto) TODAS as empresas que casam com o termo digitado — por nome, nome fantasia, razão social, marca de exibição ou código, sem acento e insensível a maiúsculas, sem limite artificial de resultados (casamentos exatos primeiro, depois prefixo, depois "contém").\n- Lista de resultados clicável: cada item mostra a logo redonda pequena, o nome de exibição e a razão social; ao clicar, a empresa é SELECIONADA — o campo Empresa recebe o nome dela, a lista fecha e a logo REDONDA da empresa (upload marca_logo/logo → resolveOfficialLogoFallback → iniciais sobre marca_cor_primaria) aparece abaixo do campo com um check.\n- Busca com casamento único: seleciona a empresa automaticamente (comportamento da versão anterior preservado).\n- Busca sem resultado: exibe o aviso "Empresa não encontrada. Verifique o nome digitado." abaixo do campo.\n- NÃO existe mais a opção "Lembrar meu acesso neste computador" (nem a gravação em localStorage `huram_login_lembrado`).\n- Aviso de inatividade (mensagem recebida do InactivityTracker via router state) exibido no card.\n- Desafio MFA: quando o usuário tem MFA ativo, a tela troca para o componente MfaVerifyScreen e só conclui a sessão após a verificação do segundo fator (com o MESMO gate de vínculo do fluxo regular).\n- Frase institucional no lado ESQUERDO, abaixo do card de login (com ícone Sparkles dourado): "Gestão inteligente com agentes de IA nativos conectando comercial, financeiro, fiscal, logística e indústria." — campos, MFA e lógica de login intactos.\n- Painel DIREITO (LoginOrbitPanel): fundo verde institucional #063D30 com brilhos decorativos verde-esmeralda/dourados; logomarca Huram no CENTRO do painel; ao redor, um ANEL/ÓRBITA de 8 chips (cartões arredondados com ícone lucide + rótulo) com os módulos principais: Gestão Industrial, Segurança, Gestão Inteligente, Marketing Automatizado, Agentes de IA Nativos, ERP Inteligente, Gestão Financeira e Inteligência Comercial (Logística, Fiscal, Comercial e Manutenção saíram — com 12 os chips se sobrepunham na rotação); trilhos concêntricos dourados guiam o anel.\n- A órbita GIRA continuamente (rotação CSS de 48s em loop, apenas transform); cada chip ocupa uma POSIÇÃO ANGULAR fixa (i*45°, oito posições) a um raio real de 40% do palco — slot .orbita-slot-login ancorado no topo central do anel com transform-origin no centro do anel (nunca translateY em %, que resolvia contra o próprio elemento e empilhava os chips sobre a logo) — e o chip é centrado no ponto do anel pela âncora .orbita-anchor-login; o texto fica SEMPRE na horizontal (rotate(-ang) estático + contra-rotação .orbita-counter-login sincronizada com o anel, mesma duração); ao passar o mouse sobre a área ou focar um chip via teclado, a rotação PAUSA (animation-play-state, sem salto de posição) e o chip se destaca (scale + brilho dourado); cada chip tem aria-label próprio e é focável por teclado.\n- prefers-reduced-motion: a rotação fica desligada (chips estáticos no anel), sem perda de conteúdo.\n- Responsivo: em telas estreitas (< lg) o painel de órbita empilha ABAIXO do card de login (anel reduzido, sem vazar); no desktop ficam lado a lado (login ~42-45%, órbita ~55-58%).\n- Rodapé do card: "Acesso protegido pelo backend Huram. Nunca compartilhe sua senha."\n- Rodapé da página: "© 2026 Huram — Sistema Inteligente de Gestão." e crédito clicável "SAF TECNOLOGIA E GESTAO LTDA — CNPJ 65.768.215/0001-00" (abre https://saftecnologiaegestao.com.br/ em nova aba, rel noopener noreferrer).',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Gate de vínculo empresa↔usuário: a empresa é resolvida por texto (resolverEmpresasPorTexto: nome/nome fantasia/razão social/marca/código, com a empresa SELECIONADA na lista priorizada sobre a resolução automática) e o login valida se o usuário tem vínculo com ela — SUP passa sempre; usuário sem vínculo NÃO entra: é desautenticado, a sessão não é mantida, o bloqueio é registrado em auditoria (login_failed/sem_vinculo_empresa) e é exibida a mensagem "Usuário sem vínculo com esta empresa. Verifique a empresa selecionada ou solicite acesso ao administrador."\n- O MESMO gate vale no fluxo pós-MFA: quem entra com segundo fator passa pela mesma validação de vínculo, com o mesmo bloqueio e auditoria.\n- Multiempresa: o usuário entra com a empresa selecionada como empresa ATIVA da sessão (empresaAtivaId); trocas posteriores continuam pelo seletor de empresa do shell do ERP.\n- Nada do login é gravado em localStorage para reuso no próximo acesso (o recurso "Lembrar meu acesso neste computador" foi removido; a senha nunca foi gravada).\n- A empresa digitada é opcional: sem empresa, o login segue o fluxo normal sem gate de vínculo e usa a empresa ativa do contexto/BrandProvider.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O usuário digita o termo da empresa e clica na lupa (ou escolhe uma sugestão do datalist).\n2. A busca lista TODAS as empresas que casam com o termo; clicar num item o SELECIONA (preenche o campo Empresa, fecha a lista e mostra a logo redonda abaixo); com um único casamento a seleção é automática; sem casamentos, exibe "Empresa não encontrada. Verifique o nome digitado."\n3. O usuário informa usuário e senha e clica em Entrar; termo digitado que não resolve em empresa nenhuma bloqueia o submit com "Empresa não encontrada. Verifique o nome digitado ou clique na lupa."\n4. O login valida credenciais (authWithPassword) e, quando aplicável, o desafio MFA (secure-login + verificação do código).\n5. Após validar credenciais (e o segundo fator, quando houver), o gate de vínculo confere a empresa informada contra o vínculo do usuário (empresas_ids do record via getCurrentUserTenant; SUP passa sempre).\n6. Sem vínculo: desautentica, registra auditoria login_failed/sem_vinculo_empresa e exibe a mensagem de bloqueio, sem entrar.\n7. Com vínculo: define a empresa ativa (empresaAtivaId) e navega para /admin.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleção PocketBase `empresas` (via contexto use-brand): nome, nome_fantasia, razao_social, marca_nome_exibicao, marca_cor_primaria, marca_logo, logo, code e o vínculo de empresas_ids lido do record `users` por getCurrentUserTenant.\n- Rota POST /backend/v1/audit/auth para auditoria de login.',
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
        '- Componentes: Input e Label do kit shadcn/ui; ícones lucide-react (Building2, Search, Lock, Eye, EyeOff, Clock, AlertCircle, Loader2, Check); MfaVerifyScreen.\n- Painel de órbita: src/components/auth/login-orbit-panel.tsx (LoginOrbitPanel), com animações CSS .animate-orbita-login (anel) e .orbita-counter-login (contra-rotação), slots .orbita-slot-login/.orbita-anchor-login e chip .orbita-chip-login definidos em src/main.css.\n- Assets: logomarca Huram (medalhão circular dourado/verde) em src/assets/emblema-circular-huram-dourado-e-verde-4259e.png e paleta HURAM_PALETTE (src/lib/brand-assets).\n- Hooks: use-auth e use-brand.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Empresa digitada que não resolve por texto: bloqueia o submit com "Empresa não encontrada. Verifique o nome digitado ou clique na lupa." e, na lupa, exibe o aviso "Empresa não encontrada. Verifique o nome digitado." abaixo do campo.\n- Sem vínculo com a empresa informada (exceto SUP): bloqueio impeditivo do login — desautentica, registra auditoria login_failed/sem_vinculo_empresa e exibe "Usuário sem vínculo com esta empresa. Verifique a empresa selecionada ou solicite acesso ao administrador."\n- Erros de campo do backend (e-mail/usuário/senha) exibidos sob os respectivos inputs; erro geral em alerta com role="alert".\n- Falha do desafio MFA: retorna o erro real do backend ao MfaVerifyScreen e permanece no desafio até cancelar ou concluir a verificação; cancelar limpa o estado do desafio e volta ao formulário.',
    },
  },

  '/redefinir-senha': {
    route: '/redefinir-senha',
    title: 'Redefinir Senha (link do e-mail)',
    moduleGroup: 'Acesso',
    docVersion: '1.0.0',
    lastUpdated: '2026-12-01',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Destino do link enviado pelo e-mail de "Esqueci minha senha": permitir que o usuário defina uma nova senha para a coleção `users` usando o token do e-mail, sem estar logado.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Leitura dos parâmetros `token` e `email` da query string do link.\n- Campos "Nova senha" e "Confirmar nova senha" com botão de exibir/ocultar.\n- Validação local: senhas preenchidas, iguais e com no mínimo 8 caracteres.\n- Botão "Redefinir senha" chama confirmPasswordReset (nova senha + confirmação + token) da coleção `users`.\n- Sucesso: tela de confirmação com botão para ir ao login.\n- Token ausente: tela informa que o link é inválido e desabilita o envio.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- O token é de uso único e vale por tempo limitado (PocketBase); usado uma vez, é consumido e o usuário deve logar com a nova senha.\n- A tela é pública (não exige sessão) e acessível apenas via link do e-mail de recuperação.\n- Não revela se o e-mail existe: a mensagem de sucesso do pedido de recuperação (na tela anterior) é genérica.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. Usuário pede a recuperação em /admin/recuperar-senha (link "Esqueci minha senha" no login).\n2. Recebe o e-mail com o botão "Redefinir minha senha" apontando para /redefinir-senha?token=...&email=...\n3. Abre o link: a tela lê token e e-mail da URL.\n4. Digita nova senha + confirmação e clica em "Redefinir senha".\n5. confirmPasswordReset valida o token no backend e grava a nova senha; a tela mostra confirmação e direciona ao login.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Query string do link (token, email).\n- API nativa do PocketBase: requestPasswordReset / confirmPasswordReset da coleção `users`.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- pb.collection("users").confirmPasswordReset(email, token, senha).\n- E-mail de redefinição gerado pelo hook pocketbase/hooks/auth_password_reset_email.js, que reescreve o link do template para a origem atual (preview, domínio próprio ou produção).',
    },
    permissions: {
      title: 'Permissões',
      content: '- Rota pública: exige apenas o token válido do e-mail; não exige sessão.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: Card, Input, Label, Button do kit shadcn/ui; ícones lucide-react (KeyRound, AlertCircle, CheckCircle, Loader2, ArrowLeft, Eye, EyeOff, ShieldAlert).\n- pb client de src/lib/pocketbase/client.ts.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Token ausente na URL: "Link inválido: token de redefinição ausente. Solicite um novo link."\n- Token inválido/expirado (erro do backend com "token"): "Token inválido ou expirado. Solicite um novo link de redefinição." e o formulário é desabilitado.\n- Senhas não conferem: "As senhas não conferem."\n- Senha curta: "A nova senha deve ter pelo menos 8 caracteres."\n- Falha genérica: "Não foi possível redefinir a senha. Solicite um novo link."',
    },
  },
}
