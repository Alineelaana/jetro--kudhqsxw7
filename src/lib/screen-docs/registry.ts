import type { ScreenDocEntry } from './types'
import { DP_SCREEN_DOCS } from './dp-screens'
import { RH_SCREEN_DOCS } from './rh-screens'
import { SST_SCREEN_DOCS } from './sst-screens'
import { CADASTROS_SCREEN_DOCS } from './cadastros-screens'
import { FINANCIAL_SCREEN_DOCS } from './financial-screens'
import { INDUSTRY_SCREEN_DOCS } from './industry-screens'
import { LOGISTICS_SCREEN_DOCS } from './logistics-screens'
import { STOCK_SCREEN_DOCS } from './stock-screens'
import { FISCAL_SCREEN_DOCS } from './fiscal-screens'
import { COMMERCIAL_SCREEN_DOCS } from './commercial-screens'
import { MARKETING_SCREEN_DOCS } from './marketing-screens'
import { INTELIGENCIA_SCREEN_DOCS } from './inteligencia-screens'
import { CONTROLADORIA_SCREEN_DOCS } from './controladoria-screens'
import { IA_SCREEN_DOCS } from './ia-screen-docs'
import { GOVERNANCA_SCREEN_DOCS } from './governanca-screens'
import { ROTINAS_SCREEN_DOCS } from './rotinas-screens'
import { AUTH_SCREEN_DOCS } from './auth-screens'
import { CHAMADOS_SCREEN_DOCS } from './chamados-screens'
import { USERS_SCREEN_DOCS } from './users-screens'

/**
 * REGISTRO CENTRAL DE DOCUMENTAÇÃO TÉCNICA DAS TELAS DO ERP HURAM
 *
 * Regra crítica da Engenharia Huram:
 * "Não deverão ser criadas descrições genéricas ou funcionalidades inexistentes.
 * Caso alguma informação não possa ser identificada, sinalize como 'Pendente de validação técnica'."
 *
 * Cada entrada contém os 9 tópicos obrigatórios:
 * 1. Objetivo
 * 2. Funcionalidades
 * 3. Regras de negócio
 * 4. Fluxo de funcionamento
 * 5. Origem dos dados
 * 6. Integrações
 * 7. Permissões
 * 8. Dependências
 * 9. Tratamento de erros
 */

export const SCREEN_DOCS_REGISTRY: Record<string, ScreenDocEntry> = {
  // -------------------------------------------------------------
  // TELA INICIAL / DASHBOARD PÓS-LOGIN (BANNER DE SAUDAÇÃO + AGENDA)
  // -------------------------------------------------------------
  '/admin': {
    route: '/admin',
    title: 'Tela Inicial',
    moduleGroup: 'Geral',
    docVersion: '2.0.0',
    lastUpdated: '2026-11-30',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Ser o ponto de partida do dia do usuário após o login: apresentar uma saudação personalizada (Bom dia / Boa tarde / Boa noite) com foto de perfil no banner institucional da empresa ativa e concentrar a Agenda Corporativa — calendário mensal premium com compromissos, tarefas, convites e feriados nacionais — no horário oficial de Brasília. Redesenho visual v2: acabamento de peça gráfica premium (hierarquia tipográfica, whitespace generoso, cards com sombras suaves e cantos arredondados consistentes) usando a identidade verde/branco/dourado do HURAM com o dourado apenas como acento, neutro para todas as empresas (nenhuma logomarca fixa — as cores seguem a marca da empresa ativa).',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Banner de Saudação Premium (v2 — texto longo de boas-vindas ELIMINADO): badge institucional discreta ("{Marca} — Sistema Inteligente de Gestão"), foto de perfil do usuário (com fallback elegante para iniciais), rótulo do período ("Bom dia"/"Boa tarde"/"Boa noite" com ícone) e saudação principal "Bom dia, {PrimeiroNome}!" em destaque. Uma única linha de orientação curta convida a conferir a agenda corporativa abaixo.\n- Foto de Perfil Revalidada: sincronizada com o PocketBase ao focar a aba ou ao voltar para a tela (visibilitychange), com cache-busting por versão.\n- Botão "Chamar HURAM On-line": abre o painel lateral do assistente HURAM On-line (mesma ação do balão flutuante do canto direito).\n- Calendário e Agenda Corporativa (widget JetroCalendar refatorado como widget premium): navegação entre meses com botões limpos (ícone puro + acessível) e botão "Hoje"; cabeçalho tipográfico (mês em destaque, ano discreto); grade mensal domingo a sábado com o dia atual em círculo verde-escuro (#063D30) e contorno dourado sutil, dias com compromissos marcados por pílulas coloridas por status, finais de semana em fundo alternado, hover suave nas células.\n- Filtros rápidos por Tipo, Prioridade e Status; legenda de categorias em pontos de cor discretos.\n- Botões "Convites", "Convites Recusados", "Minhas Tarefas (N)" e "Novo Compromisso".\n- Checklist de Tarefas do dia selecionado (abaixo da grade) com marcação de conclusão rápida e botão "+" no hover de cada dia para criar compromisso naquela data.\n- Rodapé informativo dos feriados nacionais do mês exibido.\n- Saúdação reavaliada automaticamente: ao voltar para a aba, na virada de período (05:00/12:00/18:00) e como salvaguarda a cada 30 segundos — sem necessidade de F5.\n- Respeita a preferência de redução de animações da Central de Personalização (motion-reduce).',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Fuso horário: todos os cálculos de data, saudação e calendário usam o horário oficial de Brasília (America/Sao_Paulo) via serviço `src/services/holidays` (getBrasiliaDate/getBrasiliaYearMonth); se o usuário tiver `fuso_horario`/`timezone` cadastrado e válido, ele tem prioridade — caso contrário, fallback seguro para Brasília.\n- Períodos de saudação: Bom dia até 12:00, Boa tarde até 18:00, Boa noite depois; calculados no fuso do cliente, nunca no servidor.\n- Nome exibido: primeiro nome real extraído do cadastro (users.name, fallback e-mail); nunca fixo ou fictício.\n- Cores do banner seguem a marca da EMPRESA ATIVA (use-brand): padrão HURAM verde #063D30 + dourado #C69B45; Gran Romano marrom; Dec Eldorado azul royal. Nenhuma logomarca fixa é renderizada na tela — redesign neutro para multitenancy.\n- Dourado (#C69B45) é usado somente como acento (filete superior do banner, dia selecionado, contorno do dia atual), nunca como massa.\n- Feriados nacionais brasileiros oficiais integrados por ano (getHolidaysMapForYear) e destacados com pílula rosa discreta + tooltip com descrição.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O usuário autenticado acessa a rota /admin (rota raiz "/" redireciona para /admin quando há sessão).\n2. O banner de saudação é renderizado com o período correto do fuso do usuário e a foto de perfil revalidada do PocketBase.\n3. O calendário carrega os compromissos do usuário (fetchUserAppointments) e monta a grade mensal de Brasília com feriados, filtros e legenda.\n4. O usuário navega entre meses, seleciona dias (checklist do dia atualiza), filtra por tipo/prioridade/status, marca tarefas como concluídas, gerencia convites ou cria novos compromissos (botão "+" no dia ou "Novo Compromisso").\n5. O botão "Chamar HURAM On-line" abre o assistente lateral para suporte.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `users` (nome, e-mail, avatar, fuso horário) via cliente `src/lib/pocketbase/client.ts`.\n- Compromissos/convites da agenda via serviço `src/services/jetro-agenda.ts` (fetchUserAppointments, toggleAppointmentStatus).\n- Feriados nacionais via `src/services/holidays.ts`.\n- Marca/cores da empresa ativa via hook `src/hooks/use-brand.tsx` (shadeHexColor para variações do gradiente).\n- Preferências de animação via hook `src/hooks/use-user-preferences.ts`.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- HURAM On-line (assistente flutuante) via hook `use-jetro-online` (setIsFloatingOpen).\n- Componentes da agenda: JetroCalendar, AppointmentModal, TasksListViewModal, DayTasksChecklist, InvitationsManagementDialog (pasta src/components/jetro-agenda/).',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Tela acessível a todo usuário autenticado com sessão válida (roteamento pós-login); não há gate de perfil específico — a agenda mostra os compromissos do próprio usuário logado.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componente principal: `src/components/intelligent-home-screen.tsx`.\n- Calendário: `src/components/jetro-agenda/jetro-calendar.tsx`.\n- Utilitários: `src/lib/jetro-greeting.ts` (getSaudacaoAtual, formatarSaudacaoCompleta, extrairPrimeiroNome, getMsAteProximaVirada, resolveSafeTimeZone), `src/lib/brand-assets.ts` (HURAM_PALETTE), shadcn/ui (Avatar, Button, Select, Tooltip).',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Falha ao revalidar o perfil/avatar do usuário: ignorada silenciosamente — a tela segue com os dados em cache (graceful degradation).\n- Fuso horário inválido ou ausente no cadastro: fallback seguro para America/Sao_Paulo (resolveSafeTimeZone).\n- Falha ao carregar compromissos: registrada em console e a grade segue vazia, com botão de recarregar (RefreshCw) disponível.\n- Foto de perfil ausente: fallback para iniciais do nome sobre gradiente da marca.',
    },
  },

  // -------------------------------------------------------------
  // PEDIDO DE VENDA (FLUXO PADRONIZADO E PAINEL OFICIAL)
  // -------------------------------------------------------------
  '/admin/vendas/pedidos': {
    route: '/admin/vendas/pedidos',
    title: 'Pedido de Venda',
    moduleGroup: 'Comercial',
    docVersion: '2.7.0',
    lastUpdated: '2026-11-30',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Controlar o ciclo de vida completo dos pedidos de venda do ERP HURAM em arquitetura Master-Detalhe com esteira operacional oficial e Wizard Visual de criação em 2 etapas: Etapa 1 (Cabeçalho com pré-preenchimento automático da Empresa Emissora ativa do contexto do sistema, mantendo o campo editável, seleção de cliente, vendedores unificados RCA + internos vinculados à empresa, determinação automática de CGO/CFOP/natureza e condições comerciais dinâmicas da tabela com média de prazo ponderada) → Etapa 2 (Produtos com catálogo em tempo real, validação estrita de estoque disponível e teto de desconto autorizado) → Conferência e Finalização com geração transacional de numeração oficial somente numérica sequencial de 6 dígitos (ex.: 000007), sem prefixo, via endpoint dedicado, criação de reservas de estoque e encaminhamento automático para a Central de Faturamento.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Botão "＋ Novo Pedido de Venda": Acionamento direto no cabeçalho da página abrindo o SalesOrderWizardDialog.\n- Wizard Visual com Indicador de Etapas: Etapa 1 (Cabeçalho), Etapa 2 (Produtos) e Etapa 3 (Conferência).\n- Pré-preenchimento de Empresa Emissora: O campo "Empresa Emissora" na Etapa 1 inicia pré-selecionado por padrão com a empresa ativa no contexto global do sistema (`empresaAtivaId` / `brand.empresaId` / storage `huram_empresa_ativa_id`), sincronizado após carregamento de empresas ativas (`active != false`), permitindo alteração manual e ajustando dinamicamente vendedor e tabela de preços compatíveis. Caso não haja empresa ativa no contexto e existam múltiplas empresas, o campo permanece vazio para escolha normal do operador.\n- Cabeçalho Comercial Inteligente: Empresa emissora, cliente com busca, vendedor unificado (RCAs de representantes + vendedores internos + usuários), determinação automática de CFOP estadual/interestadual e natureza da operação a partir do CGO e UF da empresa/cliente, e tabela de preços com regras de parcelamento.\n- Condições de Pagamento Dinâmicas: Respeito às opções configuradas na tabela (PIX, transferência bancária, boletos) e cálculo em tempo real da média de prazo ponderada em dias.\n- Catálogo e Inclusão de Produtos: Busca por código, descrição e EAN; visualização de estoque disponível líquido (estoque físico menos reservas ativas de stock_reservations); bloqueio estrito de quantidades nulas ou superiores ao disponível; controle de desconto percentual com trava de teto máximo da tabela/produto.\n- Coluna "FLEX %" na Grade de Itens (Etapa 2): campo numérico por item (com 2 casas decimais) em que o operador informa o percentual de FLEX aplicado ao item; o valor de FLEX do item é calculado como (percentual ÷ 100) × (quantidade × preço unitário) e validado no momento de salvar (ver Regras de Negócio — Regra FLEX).\n- Conferência e Finalização: Resumo detalhado dos dados fiscais, prazos e consolidado financeiro (bruto, descontos e líquido). Botões para retornar e retificar cabeçalho ou produtos.\n- Salvar Pedido com Revalidação Concorrente: Consulta atômica ao saldo de estoque e reservas no momento da gravação, impedindo que dois operadores vendam o mesmo item; obtenção de número sequencial transacional via endpoint `/backend/v1/sales-numbers/next` (somente numérico, sem prefixo, 6 dígitos, ex.: 000007; contador reposicionado pelo maior número já gravado); criação de reservas de estoque em `stock_reservations`; registro em auditoria comercial e disponibilidade imediata na Central de Faturamento.\n- Arquitetura Master-Detalhe Existente Preservada: JetroTable com filtros rápidos de status (Pendente Faturamento, Pendente Liberação, Faturado, Cancelado, Todos), inspeção de itens selecionados e ações da esteira (Confirmar, Confirmar Separação, Liberar Faturamento e Cancelar com Estorno).',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Pré-seleção da Empresa Emissora: O wizard inicializa o campo com a empresa ativa no contexto da sessão/seletor global caso ela esteja ativa e no escopo de acesso do usuário. Caso não haja empresa selecionada no contexto, o campo aguarda seleção pelo operador.\n- Vínculo Dinâmico dos Cadastros: A alteração ou inicialização da empresa emissora ajusta o vendedor e a tabela de preços compatíveis automaticamente.\n- Bonificação (v0.0.803): pedido de bonificação recebido pela API Avatar FV (POST /backend/v1/erp/pedidos) só é gravado com o pedido de venda vinculado (bonificacao_pedido_venda) existente, não cancelado, do MESMO cliente ou de cliente da MESMA rede (partners.network_id) e digitado no MESMO DIA; inválido responde HTTP 422 sem gravação. Válido nasce com restricao_comercial = "pendente_analise", status "Aguardando Aprovação" e bonificacao_vinculo_validado = true, indo para a Liberações Comerciais (tipo bonificacao).\n- Regra FLEX por Item (v0.0.819 — grupo Gran Romano): A coluna "FLEX %" da grade informa o percentual de FLEX de cada item e o valor de FLEX do item é (percentual ÷ 100) × (quantidade × preço unitário). No "Salvar Pedido", o limite por item é lido via GET `/backend/v1/erp/flex-config` da empresa resolvida por `marca_nome_exibicao` (mesma rota da tela Saldo FLEX; campo `empresas.flex_percent_limite`, com fallback 10 quando não configurado) e a regra vale EXCLUSIVAMENTE para as 3 empresas do grupo Gran Romano. |FLEX| do item acima do limite configurado (valendo para cima e para baixo) gera BLOQUEIO IMPEDITIVO: o pedido não grava e a tela exibe o toast "FLEX acima do limite configurado — corrija os itens destacados antes de salvar." com os erros por item. |FLEX| dentro do limite com FLEX aplicado: o pedido grava com status "Aguardando Aprovação", restricao_comercial = "pendente_analise" e restricao_motivo = FLEX_PENDING_REASON ("FLEX aplicado nos itens — pendente de análise comercial"), indo para a Liberações Comerciais — mesma regra do POST /pedidos da API Avatar FV.\n- Autorização de Natureza do Vendedor (v0.0.819): No "Salvar Pedido", a natureza do pedido (mapeada do tipo de operação: "Venda Padrão" → venda, "Bonificação" → bonificacao, "Consumo Próprio" → consumo_proprio) é validada contra a autorização do VENDEDOR do pedido (usuário vinculado via responsible_user do cadastro de vendedores): flags users.autorizado_digitar_pedidos e users.naturezas_autorizadas (migração 0383). A natureza "venda" é sempre autorizada; demais naturezas exigem a flag e constarem na lista. Natureza não autorizada BLOQUEIA a gravação com a mensagem "Vendedor X sem autorização para digitar pedidos de natureza "Y". Solicite a liberação ao administrador (Configurações → Usuários).\n- Numeração Imutável: O número sequencial do pedido é atribuído exclusivamente pelo endpoint transacional `/backend/v1/sales-numbers/next` (somente numérico sequencial, sem prefixo, 6 dígitos, ex.: 000007), impedindo edição manual ou duplicidade por concorrência.\n- Vendedores Unificados: Seleção comercial agrega tanto representantes autônomos (RCAs da coleção representantes) quanto vendedores internos da empresa faturadora.\n- Motor Fiscal e Natureza Automática: Operação fiscal CGO combinada com as UFs da empresa emissora e do cliente determina automaticamente o CFOP (ex: 5102 interno / 6102 interestadual) e a natureza da operação de forma travada.\n- Prazos e Condições pela Tabela: Formas de pagamento e parcelamentos permitidos são lidos dinamicamente da tabela de preços selecionada; a média de prazo exibida é calculada de forma ponderada pelas parcelas.\n- Trava Estrita de Estoque: Nenhum produto pode ser inserido ou confirmado com quantidade superior ao estoque disponível físico menos reservas ativas; na finalização ocorre revalidação mandatória contra concorrência.\n- Trava Estrita de Desconto: O desconto por item não pode ultrapassar a margem percentual autorizada na tabela de preços/cadastro do item (limite geral do parâmetro max_discount do módulo Vendas).\n- Controle de Desconto Comercial (empresas Gran Romano — t4wx2m5n5jucy9z, y44jlxfap2sdcyq, 0gaubzi9jasu4ci): o vendedor sem a marca "Pode vender com desconto acima do permitido" (users.pode_desconto_acima) NÃO consegue salvar pedido com desconto acima do limite (erro de validação no editor; via API AvatarFV o POST /pedidos é recusado com HTTP 422, sem gravar pedido). O vendedor COM a marca pode salvar, mas o pedido é gravado obrigatoriamente com restricao_comercial = "pendente_analise", restricao_motivo "Pendente de análise comercial (desconto acima do permitido)" e status "Aguardando Aprovação", ficando impedido de seguir para faturamento até a liberação comercial (tela Liberações).\n- Ciclo Operacional: Novos pedidos são criados confirmados, com reservas ativas e faturamento_status = "pendente_faturamento", preservando o ciclo sem gerar títulos nem NF automaticamente antes da etapa de faturamento.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O operador clica em "＋ Novo Pedido de Venda" no topo da tela `/admin/vendas/pedidos`.\n2. Etapa 1 (Cabeçalho): O sistema pré-carrega a empresa emissora ativa no contexto do app (mantendo o seletor editável). O operador seleciona cliente, vendedor (RCA/interno), CGO (com preenchimento automático do CFOP/natureza), tabela de preços e prazos de pagamento. Clica em "Salvar Cabeçalho e Continuar".\n3. Etapa 2 (Produtos): Busca e adiciona produtos, definindo quantidades e descontos autorizados sob validação em tempo real de estoque disponível. Clica em "Avançar para Conferência".\n4. Etapa 3 (Conferência): Confere os dados fiscais, comerciais e financeiros consolidados. Pode retornar para retificar o cabeçalho ou os produtos.\n5. Clica em "Salvar Pedido": O sistema revalida concorrentemente o estoque, consome o próximo número sequencial numérico no endpoint transacional, cria o pedido e as reservas em `stock_reservations` e atualiza a listagem na tela.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `sales_orders`, `sales_order_items`, `empresas`, `partners` (clientes), `representantes`, `vendedores`, `users`, `price_tables`, `fiscal_operations`, `products`, `stock_reservations`, `numerations` (contadores de numeração).\n- Endpoint transacional: `/backend/v1/sales-numbers/next`.\n- Endpoint de limite de FLEX: `/backend/v1/erp/flex-config` (hook pocketbase/hooks/flex_saldo_api.js), lido pelo editor com o id da empresa resolvida por `marca_nome_exibicao`.\n- Regras compartilhadas: `src/lib/flex-rules.ts` (validateFlexItems, isNaturezaAutorizada, FLEX_PENDING_REASON) e `src/lib/commercial-discount-config.ts` (ids das empresas Gran Romano).',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Serviço central: `src/services/sales-invoicing-flow.ts` e `src/services/sales.ts`.\n- Endpoint transacional de numeração de pedidos `pocketbase/hooks/sales_numbers_next.js`.\n- Motor fiscal `fiscalCfopService` e tabela de operações fiscais.\n- Central de Faturamento `/admin/vendas/faturamento` para emissão fiscal subsequente.',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Acesso comercial controlado por `canViewSales(role)` (perfis SUP, COMERCIAL, Vendedor, DIRETORIA). Ações de criação, cancelamento e liberação requerem perfil comercial autorizado.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: `SalesOrdersPage`, `SalesOrderWizardDialog`, `JetroTable`, `sales-page-wrapper`.\n- Serviços: `sales-invoicing-flow`, `sales`, `fiscal-cfop-service`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Validação obrigatória dos campos de cabeçalho antes de liberar o avanço para produtos.\n- Bloqueio imediato na interface para desconto superior ao teto autorizado.\n- FLEX acima do limite configurado da empresa do grupo Gran Romano: bloqueio impeditivo sem gravar o pedido, com toast "FLEX acima do limite configurado — corrija os itens destacados antes de salvar." e mensagem por item indicando o FLEX informado e o limite permitido.\n- Natureza do pedido não autorizada para o vendedor (flags users.autorizado_digitar_pedidos / users.naturezas_autorizadas): gravação bloqueada com a mensagem "Vendedor X sem autorização para digitar pedidos de natureza "Y". Solicite a liberação ao administrador (Configurações → Usuários)." (a natureza "venda" é sempre autorizada).\n- Falha na leitura da rota /backend/v1/erp/flex-config (rede/erro): o limite de FLEX volta ao fallback 10 e a regra permanece aplicável às empresas do grupo Gran Romano.\n- Para vendedor com a marca users.pode_desconto_acima, o desconto acima do teto não bloqueia a gravação: o pedido é enviado para pendência de análise comercial (status "Aguardando Aprovação", restricao_comercial = "pendente_analise") e exibido com aviso "Pedido com desconto acima do permitido — gravado como pendente de análise comercial.".\n- Bonificação sem vínculo válido (sem pedido de venda informado, venda inexistente/cancelada, de outro cliente/rede ou digitada em outro dia) é recusada pela API Avatar FV com HTTP 422 e mensagem explicativa, sem gravar o pedido.\n- Bloqueio imediato para quantidade zerada, negativa ou superior ao estoque disponível líquido.\n- Revalidação atômica e concorrente de estoque no momento da gravação com recusa explicativa em toast caso outro operador tenha reservado o saldo.',
    },
  },

  // -------------------------------------------------------------
  // CENTRAL DE FATURAMENTO (EMISSÃO E GESTÃO DE NF-E)
  // -------------------------------------------------------------
  '/admin/vendas/faturamento': {
    route: '/admin/vendas/faturamento',
    title: 'Central de Faturamento',
    moduleGroup: 'Comercial',
    docVersion: '1.6.0',
    lastUpdated: '2026-11-29',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Centralizar a fila de pedidos de venda liberados para faturamento, permitindo a geração oficial de notas fiscais eletrônicas (NF-e modelo 55) com resolução automática de série e ambiente da empresa emissora via Focus NFe, numeração sequencial alinhada (Série 2 iniciando em número 2 para produção Gran Romano), baixa definitiva de estoque, conversão de provisões financeiras em títulos reais a receber e emissão/download do DANFE via Focus NFe.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Fila de Pedidos Liberados: Tabela dedicada exibindo exclusivamente os pedidos prontos para faturamento (`faturamento_status = "pendente_faturamento"` e `is_invoiced != true`).\n- Painel Detalhe do Pedido Selecionado: Inspeção imediata dos itens, valores unitários, CFOPs associados, cliente e impostos previstos.\n- Ação "Faturar Pedido": Disparo seguro da operação `invoiceSalesOrder` no serviço `sales-invoicing-flow`, consultando a configuração da empresa ativa em `fiscal_focus_nfe_config` para aplicar a série (ex: série 2 para Gran Romano) e o ambiente correto (produção/homologação), gerando o XML oficial e registrando em `nfe_records` com sincronização automática do retorno Focus NFe (status SEFAZ, protocolo, motivo e DANFE).\n- Resolução Resiliente de Empresa Emissora: O faturamento resolve e valida a empresa emissora tanto por ID quanto por campos equivalentes (`empresa_id`, `company_id` e `company`), garantindo compatibilidade entre pedidos gerados pelo novo wizard e o motor fiscal `/backend/v1/huram/fiscal/nfe-generate`.\n- Tratamento Transparente de Erros Fiscais: Em caso de falha de validação ou recusa na geração fiscal, a Central de Faturamento extrai e exibe o motivo real retornado pelo servidor em vez de mensagens genéricas ("Something went wrong").\n- Faturamento em Lote: Capacidade de faturar múltiplos pedidos selecionados sequencialmente.\n- Histórico de Notas Emitidas (aba "Notas Emitidas"): Tabela com número da NF, pedido de origem, cliente, data de emissão, transportadora, valor total e status SEFAZ/Focus NFe. A fonte primária da aba é a coleção `nfe_records`: TODA NF gerada/transmitida pelo motor fiscal (Focus NFe) — incluindo as autorizadas — aparece na lista, ordenada da mais recente para a mais antiga. Notas legadas gravadas apenas em `sales_invoices` (fluxo antigo) são mantidas como linhas adicionais; o registro fiscal correspondente é unido à linha (diretamente quando a linha vem de `nfe_records`, ou via `invoice_id`, `sales_order_id`/`order_id` ou `sales_order_number` para notas legadas), com deduplicação por chave de acesso para não repetir a mesma NF. É desse registro fiscal que vêm o status exibido (Pendente Envio, Autorizada, Rejeitada ou outro status retornado pela SEFAZ) e a chave de acesso.\n- Ações sobre a Nota (aba "Notas Emitidas"): Visualizar Nota/DANFE (espelho local com itens e totais), Impressão local do espelho fiscal, e abertura do diálogo de Transmissão Focus NFe. Para notas AUTORIZADAS (status SEFAZ `autorizado`/`Autorizada`), aparecem também os botões "Baixar DANFE (PDF)" e "Baixar XML", que chamam os endpoints backend existentes `/backend/v1/huram/fiscal/focus-nfe/danfe/{chave}` e `/backend/v1/huram/fiscal/focus-nfe/xml/{chave}` (os mesmos da tela Fiscal). Para notas não autorizadas esses dois botões NÃO são exibidos.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Apenas pedidos previamente liberados na esteira operacional podem ser faturados.\n- Bloqueio de Pendência de Análise Comercial (regra Gran Romano — desconto acima do permitido): pedido com restricao_comercial = "pendente_analise" ou status "Aguardando Aprovação" NÃO pode ser faturado; a tentativa é recusada com a mensagem "Pedido X pendente de análise comercial (desconto acima do permitido) — não pode ser faturado até a liberação." e o pedido segue na fila somente após a liberação comercial (tela Liberações).\n- O bloqueio vale para TODAS as pendências de análise comercial, incluindo bonificação: pedido de bonificação gravado pela API Avatar FV nasce com restricao_comercial = "pendente_analise" e status "Aguardando Aprovação" e permanece bloqueado para faturamento até a liberação na tela Liberações Comerciais.\n- O faturamento busca a parametrização em `fiscal_focus_nfe_config` da empresa para definir a série e ambiente efetivos da nota, nunca fixando série 1 quando houver série configurada.\n- O faturamento cria obrigatoriamente a NF referenciando o pedido de origem (sales_order_id e order_number no registro fiscal).\n- Títulos a receber são criados automaticamente a partir das condições de pagamento do pedido e a provisão é liquidada.\n- O estoque é baixado em definitivo, consumindo a reserva efetuada na etapa de confirmação.\n- A transmissão de NF-e utiliza o provedor Focus NFe conforme emitente configurado (ex: emitente 282422 para Gran Romano), atualizando `nfe_records` com os dados da autorização/rejeição SEFAZ.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O faturista acessa a Central de Faturamento na rota `/admin/vendas/faturamento`.\n2. Visualiza os pedidos liberados pelo setor de expedição/comercial.\n3. Seleciona o pedido desejado e confere os itens e totais na tabela de detalhes.\n4. Clica no botão "Faturar Pedido" e confirma a operação no diálogo informativo.\n5. O sistema gera a nota fiscal, atualiza o pedido para "faturado", grava as duplicatas e disponibiliza as ações de Visualizar Nota e Imprimir DANFE.\n\
6. Na aba "Notas Emitidas", notas com status autorizado e chave de acesso exibem os botões "Baixar DANFE (PDF)" e "Baixar XML", que buscam o arquivo diretamente na Focus NFe pelos mesmos endpoints já usados pela tela Fiscal (/backend/v1/huram/fiscal/focus-nfe/danfe/{chave} e /xml/{chave}) e salvam o arquivo no dispositivo.\n\
7. Na aba "Notas Emitidas", notas com status Autorizada (status SEFAZ `autorizado`) exibem também o botão "Cancelar NF-e" (ícone de proibido), que abre o diálogo de cancelamento: o diálogo mostra a data/hora de autorização da nota, alerta que o prazo legal de cancelamento na SEFAZ é de 24 horas após a autorização (avisando que, expirado o prazo, a SEFAZ provavelmente rejeitará e o caminho será emitir NF-e de devolução/entrada), exige JUSTIFICATIVA de 15 a 255 caracteres (com contador e bloqueio do botão abaixo do mínimo) e chama o endpoint POST /backend/v1/huram/fiscal/focus-nfe/cancel com a chave de acesso e a justificativa. Em caso de sucesso, o status da nota passa a "Cancelada" na lista (sincronizado em `nfe_records` e no artefato fiscal, com protocolo do evento e motivo gravados); se a SEFAZ/Focus rejeitar (ex.: prazo expirado ou nota com circulação de mercadoria), a mensagem de rejeição retornada é exibida na tela. Notas em qualquer outro status não exibem o botão de cancelar.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `sales_orders`, `sales_order_items`, `nfe_records` (fonte primária da aba Notas Emitidas), `sales_invoices` (notas legadas), `fiscal_focus_nfe_config`, `financial_receivables`.\n- Migração `0310_sales_invoicing_redesign.js`.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Serviço central `sales-invoicing-flow.ts` para orquestração fiscal/estoque/financeiro.\n- Focus NFe API (pb_hooks) para autorização e DANFE em PDF.\n- Rota vinculada ao menu lateral Comercial em ordem alfabética.',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Restrito a operadores autorizados do setor fiscal e comercial via política `canViewSales(role)` e `canEmitNfe`.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: `InvoicingPage`, `JetroTable`, `sales-page-wrapper`.\n- Serviços: `sales-invoicing-flow`, `nfe-transmission`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Extração e apresentação direta do erro específico retornado pelo servidor fiscal (`genResp.error` ou corpo da resposta HTTP) no toast da interface, sem máscaras genéricas.\n- Validação de inconsistências cadastrais ou tributárias antes da emissão.\n- Notificação de toast em caso de indisponibilidade de comunicação com o provedor Focus NFe.\n- Tentativa de faturar pedido pendente de análise comercial (regra Gran Romano de desconto ou bonificação): recusa imediata com toast explicativo antes de abrir o diálogo e bloqueio defensivo em confirmarLiberação/confirmação/invoiceSalesOrder, sem qualquer geração de NF, título ou baixa de estoque.',
    },
  },

  // -------------------------------------------------------------
  // PEDIDO DE COMPRA (FLUXO PADRONIZADO E PAINEL OFICIAL)
  // -------------------------------------------------------------
  '/admin/compras/pedidos': {
    route: '/admin/compras/pedidos',
    title: 'Pedido de Compra',
    moduleGroup: 'Comercial',
    docVersion: '1.0.0',
    lastUpdated: '2026-04-20',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Centralizar a gestão e emissão dos pedidos de compra a fornecedores do ERP HURAM através de painel com listagem, busca, importação de planilhas e editor padronizado com governança orçamentária e alçadas de aprovação.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Painel de Pedidos: Listagem de pedidos de compra com busca textual por número e fornecedor, filtro por status, importação via planilha Excel e novo pedido.\n- Cabeçalho Padronizado: Exibição estruturada com número automático sequencial, empresa compradora, operação, datas de emissão e previsão de recebimento, situação, comprador responsável, dados do fornecedor oficial (CNPJ/contato) e condição de pagamento.\n- 6 Abas Padronizadas: 1. Dados Gerais (seleção do fornecedor homologado, comprador, cotação vinculada opcional e empresa/filial); 2. Produtos e Valores (grid de insumos/itens a adquirir com código, quantidade, unidade, preço negociado, desconto, subtotal e quadro de saldo pendente); 3. Financeiro (condição de pagamento, forma, descontos globais, frete previsto, outras despesas e notas de governança orçamentária); 4. Fiscal (enquadramento fiscal previsto com CFOP de entrada 1102/2102 e regime tributário); 5. Logística e Entrega (previsão de recebimento, local de entrega/docas e quadro de saldos pendentes para conferência física/fiscal); 6. Anexos e Histórico (instruções de compra, justificativas de alçada e histórico auditado de eventos).\n- Resumo Financeiro Fixo: Totalizadores consolidados de produtos, descontos, frete, despesas e valor total estimado, com monitoramento de orçamento disponível.\n- Barra de Ações: Ações contextualizadas por status (Salvar Rascunho, Validar, Enviar para Aprovação, Confirmar/Aprovar, Imprimir/PDF, Cancelar e Fechar).\n- Impressão e Relatório: Geração de espelho para conferência e envio ao fornecedor via janela de impressão formatada.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Fluxo Oficial de Status: Rascunho → Validado → Aguardando Aprovação → Aprovado → Enviado ao Fornecedor → Recebimento Parcial / Recebimento Total → Concluído. Transições registradas com histórico e validadas conforme o motor de regras e migração 0299.\n- Regras do Motor order-purchase-rules: Validação de fornecedor homologado; alçada de aprovação gerencial conforme valor limite (`approvalThreshold`); conferência de orçamento disponível; e controle de tolerância percentual contra cotação vinculada.\n- Preço Negociado NÃO Altera Custo Oficial: O preço acordado no Pedido de Compra reflete apenas a negociação comercial. O custo médio ponderado oficial do estoque só é apurado estritamente na entrada fiscal (`purchase_invoices`) via XML.\n- Não Geração de Obrigação Financeira Duplicada: A confirmação/aprovação do pedido de compra reserva orçamento interno, mas NÃO gera duplicatas definitivas no Contas a Pagar (título oficial gerado pela entrada da NF-e).\n- Saldo Pendente por Item: Monitoramento automático de quantidade solicitada vs. quantidade recebida para suporte à conferência física e recebimento parcial.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. Comprador acessa `/admin/compras/pedidos` no menu Comercial.\n2. Cria novo pedido ou importa itens via planilha, associando o fornecedor homologado.\n3. Informa quantidades e preços negociados; o sistema calcula totais e monitora saldos pendentes.\n4. Ao acionar "Validar", o motor confere itens e alçadas; pedidos acima do teto de autoaprovação são encaminhados para "Aguardando Aprovação".\n5. Com status "Aprovado" / "Enviado ao Fornecedor", o pedido aguarda a chegada da mercadoria para conferência física e importação fiscal em Compras e Entradas.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `purchase_orders`, `suppliers`, `products`, `users`, `purchasing_parameters`.\n- Esquema aditivo de campos e saldos pendentes via migração `0299_standardized_orders_evolution.js`.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Motor de regras de compra: `src/lib/order-purchase-rules.ts`.\n- Importador de planilhas: `src/components/purchasing/purchase-order-import-dialog.tsx`.\n- Módulo Fiscal (Compras e Entradas - `/admin/fiscal/compras-entradas`) para conferência e importação definitiva do XML da NF-e.',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Controlada pela política de compras e suprimentos `canViewPurchasing(role)` ou `canViewSales(role)` (perfis SUP, COMPRADOR, COMERCIAL, DIRETORIA). Aprovações de alçada restritas a gestores de compras.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: `PurchaseOrdersPanel`, `PurchaseOrderStandardEditor`, `PurchaseOrderImportDialog`, `StandardOrderHeader`, `StandardOrderSummary`, `StandardOrderActions`.\n- Utilitários: `order-purchase-rules`, `purchasing-types`, `services/purchasing`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Mensagens impeditivas de erro quando fornecedor não for informado ou itens tiverem quantidades/preços inválidos.\n- Alertas informativos de estouro de alçada ou divergência de cotação.\n- Notificações de toast para sucesso ou falha em operações assíncronas.',
    },
  },

  // -------------------------------------------------------------
  // CENTRAL DE APROVAÇÕES DE PEDIDOS (NOVA TELA v0.0.651)
  // -------------------------------------------------------------
  '/admin/aprovacoes/pedidos': {
    route: '/admin/aprovacoes/pedidos',
    title: 'Central de Aprovações de Pedidos',
    moduleGroup: 'Comercial',
    docVersion: '1.0.0',
    lastUpdated: '2026-04-20',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Centralizar a governança, análise de crédito, alçadas hierárquicas e fluxo de liberação ou rejeição de pedidos de Venda e Compra pendentes de aprovação no ERP HURAM.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Fila Unificada de Aprovações: Painel operacional com pedidos de Venda e Compra em estágio "Aguardando Aprovação", totalizadores de quantidade e valor em tempo real, e filtros por tipo (Venda/Compra), empresa e valor.\n- Cartão de Alçada Conectada: Exibição da faixa de alçada máxima do usuário logado (definida na matriz `order_approval_tiers` ou SUP irrestrito) e status de permissão para liberação de crédito.\n- Inspeção e Detalhes do Pedido: Modal com dados da contraparte (cliente/fornecedor), itens, valores, motivos de retenção (estouro de desconto, limite de crédito, margem de contribuição ou teto de compra) e histórico interno.\n- Ação de Aprovação: Liberação do pedido dentro do teto de alçada do perfil com registro de notas de governança, transição de status (Venda → "Confirmado", Compra → "Aprovado") e reserva de estoque.\n- Ação de Rejeição: Cancelamento do pedido com obrigatoriedade estrita de justificativa detalhada e transição para "Cancelado".\n- Trilha de Auditoria e Histórico: Exibição da linha do tempo das decisões em `order_approval_records` e registro sincronizado em `audit_logs`.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Matriz de Alçadas Hierárquicas: A aprovação é estritamente condicionada ao teto de valor configurado na coleção `order_approval_tiers` para o perfil do usuário (ou teto padrão de sistema), salvo Superusuário (SUP) com alçada irrestrita.\n- Segregação de Funções: O usuário solicitante (vendedor ou comprador responsável) é estritamente impedido de aprovar seu próprio pedido, prevenindo conflito de interesses.\n- Isolamento Multiempresa: Pedidos pertencentes a outra empresa do grupo não podem ser aprovados por operadores de filial distinta, exceto perfil SUP.\n- Justificativa Obrigatória na Rejeição: Nenhuma rejeição é processada sem preenchimento de motivo formal, gravado de forma imutável no pedido e na trilha auditável.\n- Transição e Efeitos Automáticos: Pedidos de venda aprovados recebem marcação de reserva de estoque (`stock_reserved = true`) e transição para "Confirmado"; pedidos de compra avançam para "Aprovado".',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. Pedidos com estouro de desconto, margem insuficiente, limite de crédito excedido ou valor acima do teto de autoaprovação entram na fila com status "Aguardando Aprovação".\n2. O gestor acessa `/admin/aprovacoes/pedidos` no menu Comercial e localiza os pedidos pendentes.\n3. Aciona "Inspecionar" para avaliar motivos de retenção, dados do parceiro e trilha prévia.\n4. Aciona "Aprovar" (com notas opcionais) ou "Rejeitar" (com motivo obrigatório).\n5. O backend valida alçada, segregação de funções e isolamento da empresa via hook `order_approval_process.js`, atualiza o pedido, registra em `order_approval_records` e `audit_logs`, e emite notificação ao solicitante.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `sales_orders`, `purchase_orders`, `order_approval_tiers`, `order_approval_records`, `audit_logs`, `notifications`, `users`.\n- Estrutura de alçadas e trilha criada pela migração `0304_order_approvals_engine.js`.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Endpoint seguro de aprovação: `POST /backend/v1/orders/approval/action` via hook `order_approval_process.js`.\n- Serviço de frontend: `src/services/order-approvals.ts`.\n- Sistema de notificações do ERP HURAM para aviso em tempo real ao solicitante.',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Visualização da fila disponível para perfis com permissão comercial ou de compras (`canViewSales(role)` / `canViewPurchasing(role)`).\n- Ações de aprovação e rejeição exigem perfil SUP, DIRETORIA, FINANCEIRO, COMERCIAL ou gestão com alçada ativa em `order_approval_tiers`.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: `OrderApprovalsPage`, `OrderApprovalsHubScreen`, `SalesPageWrapper`.\n- Serviços e tipos: `src/services/order-approvals.ts`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Bloqueio com erro 403 caso o valor do pedido exceda a alçada do aprovador.\n- Bloqueio com erro 403 em tentativa de autoaprovação pelo solicitante.\n- Validação impeditiva de motivo vazio na rejeição no frontend e no backend.\n- Notificações de toast para respostas de gravação e tratamento resiliente de erros de rede.',
    },
  },

  // -------------------------------------------------------------
  // GESTÃO INTERNA PORTAL B2B - APROVAÇÃO DE ACESSOS (v0.0.658 / v0.0.659)
  // -------------------------------------------------------------
  '/admin/b2b/acessos': {
    route: '/admin/b2b/acessos',
    title: 'Portal B2B • Central de Aprovação de Acessos',
    moduleGroup: 'Portal B2B',
    docVersion: '1.0.0',
    lastUpdated: '2026-04-20',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Analisar, aprovar ou rejeitar solicitações de acesso ao Portal B2B submetidas por novos clientes no auto-cadastro público, vinculando o cadastro a um parceiro existente ou criando novo parceiro no ERP.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Visualização de solicitações de acesso B2B pendentes, aprovadas e rejeitadas.\n- Comparador de dados da solicitação com parceiros existentes do HURAM por CNPJ/Razão Social.\n- Seletor inteligente de parceiro no modal de aprovação com opção de vincular a cliente existente ou cadastrar novo parceiro.\n- Configuração imediata da flag `exibir_limite_credito` no momento da aprovação.\n- Rejeição fundamentada com registro de justificativa comercial.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Decisão 1: Clientes cadastrados na página pública que não possuem aprovação prévia permanecem com status pendente e visualizam estritamente a tela "Cadastro em Análise" até que esta deliberação seja concluída.\n- Decisão 3: Por padrão a flag `exibir_limite_credito` nasce desmarcada, garantindo que o cliente não veja limite de crédito a menos que expressamente autorizado.\n- A aprovação ativa o registro de autenticação em `clients` e sincroniza o campo `b2b_status = "ativo"` em `partners`.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. Cliente envia auto-cadastro na página pública `/portal/cadastro`.\n2. A solicitação é gravada em `b2b_access_requests` e notifica os gestores.\n3. O operador do HURAM abre `/admin/b2b/acessos`, revisa a solicitação e clica em Aprovar.\n4. Seleciona o parceiro correspondente do ERP, define se exibirá limite de crédito e confirma.\n5. O status é alterado para "aprovado" e o cliente tem acesso imediato liberado.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `b2b_access_requests`, `partners`, `clients`, `audit_logs`, `notifications`.\n- Estrutura consolidada pela migração `0306_b2b_access_approval_engine.js`.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Endpoints de aprovação: `POST /backend/v1/b2b/admin/approve-access` e `GET /backend/v1/b2b/admin/access-requests` via hook `b2b_portal_endpoints.js`.\n- Integração com o cadastro mestre de parceiros (`partners`).',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Acesso exclusivo a operadores internos do ERP com perfil SUP, COMERCIAL, FINANCEIRO ou gestão administrativa.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: `AdminB2BAccessRequestsScreen`, `Dialog`, `Select`, `Badge`, `Switch`, `Table`.\n- Serviço: `b2bService.adminApproveAccessRequest`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Bloqueio impeditivo de aprovação sem parceiro selecionado ou rejeição sem motivo.\n- Notificações de erro via toast e tratamento resiliente de falhas de comunicação.',
    },
  },

  // -------------------------------------------------------------
  // GESTÃO INTERNA PORTAL B2B - CLIENTES (NOVA TELA v0.0.658)
  // -------------------------------------------------------------
  '/admin/b2b/clientes': {
    route: '/admin/b2b/clientes',
    title: 'Portal B2B • Gestão de Clientes e Governança de Crédito',
    moduleGroup: 'Portal B2B',
    docVersion: '1.0.0',
    lastUpdated: '2026-04-20',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Controlar o acesso dos clientes corporativos ao Portal de Autosserviço B2B e gerenciar individualmente a flag de exibição de saldo e limite de crédito no portal.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Listagem de parceiros comerciais cadastrados com filtro por Razão Social, CNPJ ou e-mail.\n- Alternador de status de acesso B2B (Ativar / Suspender acesso).\n- Controle de Governança de Crédito: interruptor individual para o campo `exibir_limite_credito` (por padrão desligado, atendendo à Decisão 3).\n- Exibição de limite cadastrado e limite disponível do ERP para conferência rápida pelo operador.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Decisão 3: Não exibir limite de crédito por padrão aos clientes no Portal B2B. Apenas quando a flag `exibir_limite_credito` for explicitamente ativada neste painel pelo usuário interno, o cliente passará a ver o saldo de crédito na área logada.\n- Bloqueio imediato do acesso B2B impede login e submissão de novos pedidos pelo cliente.\n- Toda alteração na flag de crédito ou no status de acesso gera log auditável em `audit_logs`.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. Operador comercial/financeiro acessa o menu lateral em Portal B2B → Clientes do Portal.\n2. Localiza o cliente pelo CNPJ ou Razão Social.\n3. Aciona a chave "Exibir Limite de Crédito" para liberar a visualização no portal após conferência cadastral.\n4. O backend atualiza o parceiro e emite auditoria imediata.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `partners`, `clients`, `audit_logs`.\n- Campos B2B e `exibir_limite_credito` definidos na migração `0305_portal_b2b_architecture.js`.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Endpoints seguros: `POST /backend/v1/b2b/admin/toggle-credit-flag` e `POST /backend/v1/b2b/admin/toggle-client-status`.\n- Trilha de auditoria interna: `audit_logs`.',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Acesso restrito a usuários internos do ERP com permissão comercial ou administrativa (`canViewSales(role)` / `canManageConfiguracoes(role)` / SUP).',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: `AdminB2BClientsScreen`, `Switch`, `Table`, `Badge`.\n- Serviços: `b2bService.adminToggleCreditFlag`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Notificações de toast para confirmação e reversão automática do switch em caso de falha de comunicação com o servidor.',
    },
  },

  // -------------------------------------------------------------
  // GESTÃO INTERNA PORTAL B2B - PEDIDOS (NOVA TELA v0.0.658)
  // -------------------------------------------------------------
  '/admin/b2b/pedidos': {
    route: '/admin/b2b/pedidos',
    title: 'Portal B2B • Pedidos Recebidos',
    moduleGroup: 'Portal B2B',
    docVersion: '1.0.0',
    lastUpdated: '2026-04-20',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Monitorar todos os pedidos gerados pelos clientes corporativos no Portal de Autosserviço B2B e direcionar para o fluxo de deliberação na Central de Aprovações.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Listagem em tempo real de pedidos de venda com canal "Portal B2B".\n- Exibição de número do pedido (formato B2B-AAAA-XXXX), cliente, CNPJ, data, valor total e status.\n- Atalho direto para deliberação na Central de Aprovações de Pedidos (/admin/aprovacoes/pedidos).',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Decisão 2: O pedido montado pelo cliente entra diretamente no fluxo de aprovação existente do ERP, nascendo com status "Aguardando Aprovação".\n- Multitenancy preservado por empresa e filial da transação.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. Cliente monta pedido no portal público B2B e finaliza a compra.\n2. O pedido é registrado no ERP com status "Aguardando Aprovação" e aparece nesta tela e na Central de Aprovações.\n3. O gestor visualiza os dados e aciona o fluxo de liberação ou cancelamento.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `sales_orders`, `order_approval_records`, `partners`.\n- Criado na migração `0305_portal_b2b_architecture.js`.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Integração nativa com a Central de Aprovações (`/admin/aprovacoes/pedidos`) e motor `order_approval_process.js`.',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Usuários internos com acesso ao módulo comercial ou financeiro (`canViewSales(role)`).',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: `AdminB2BOrdersScreen`, `Table`, `Badge`, `Button`.\n- Serviço: PocketBase `sales_orders`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Tratamento defensivo de conexão e indicação de lista vazia quando nenhum pedido foi emitido.',
    },
  },

  // -------------------------------------------------------------
  // PORTAL PÚBLICO B2B - AUTOSSERVIÇO DO CLIENTE (v0.0.658 / v0.0.659)
  // -------------------------------------------------------------
  '/portal/catalogo': {
    route: '/portal/catalogo',
    title: 'Portal B2B • Catálogo de Produtos e Preços',
    moduleGroup: 'Portal B2B (Cliente)',
    docVersion: '1.0.0',
    lastUpdated: '2026-04-20',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Apresentar o catálogo comercial de produtos com preços de atacado B2B e permitir montagem de pedidos diretamente pelo cliente cadastrado e aprovado.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Busca e filtragem de produtos por categoria, código e nome.\n- Exibição de preços unitários B2B, lote mínimo e disponibilidade.\n- Adição e ajuste de quantidades no carrinho de compras corporativo.\n- Indicador de limite de crédito condicional (visível estritamente quando `exibir_limite_credito === true`).',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Decisão 1: Clientes com cadastro pendente não têm acesso ao catálogo e são barrados no layout com aviso de "Cadastro em Análise".\n- Decisão 3: Nenhum limite de crédito é exibido a menos que a flag esteja marcada no parceiro.\n- Bloqueio de submissão para clientes inativos.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. Cliente aprovado faz login em `/portal/login` e acessa o catálogo.\n2. Seleciona itens desejados e adiciona ao carrinho.\n3. Navega para `/portal/carrinho` para concluir a montagem do pedido de venda.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `products`, `clients`, `partners`.\n- Endpoint `GET /backend/v1/b2b/products`.',
    },
    integrations: {
      title: 'Integrações',
      content: '- API B2B `/backend/v1/b2b/products` e contexto `useB2B()`.',
    },
    permissions: {
      title: 'Permissões',
      content: '- Clientes B2B autenticados na coleção `clients` com status ativo.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: `B2BCatalogScreen`, `B2BPortalLayout`, `Card`, `Badge`, `Button`.\n- Contexto: `B2BProvider`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Exibição de mensagem informativa caso o catálogo esteja vazio ou haja indisponibilidade de rede.',
    },
  },

  '/portal/carrinho': {
    route: '/portal/carrinho',
    title: 'Portal B2B • Carrinho e Fechamento de Pedido',
    moduleGroup: 'Portal B2B (Cliente)',
    docVersion: '1.0.0',
    lastUpdated: '2026-04-20',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Permitir a conferência dos itens selecionados, inserção de dados de entrega e finalização do pedido de venda B2B integrado ao fluxo de aprovação do HURAM ERP.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Listagem detalhada de itens com alteração de quantidade e remoção.\n- Cálculo automático de subtotal e valor bruto do pedido.\n- Preenchimento de endereço de entrega, forma de pagamento e observações.\n- Submissão direta para o motor de aprovação do ERP HURAM.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Decisão 2: O pedido é gravado em `sales_orders` com estágio "Aguardando Aprovação" e em `order_approval_records`, integrado à Central de Aprovações em `/admin/aprovacoes/pedidos` com notificação aos aprovadores internos.\n- O carrinho é esvaziado automaticamente após submissão bem-sucedida.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. Cliente revisa itens no carrinho.\n2. Clica em "Finalizar Pedido B2B".\n3. O backend gera o número B2B-AAAA-XXXX, cria o registro em `sales_orders` e na fila de aprovações.\n4. O cliente é direcionado para a tela Meus Pedidos.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `sales_orders`, `order_approval_records`, `notifications`, `b2b_audit_trail`.\n- Endpoint `POST /backend/v1/b2b/orders/create`.',
    },
    integrations: {
      title: 'Integrações',
      content: '- Motor de aprovações do HURAM e Central de Aprovações de Pedidos.',
    },
    permissions: {
      title: 'Permissões',
      content: '- Clientes B2B autenticados com status aprovado/ativo.',
    },
    dependencies: {
      title: 'Dependências',
      content: '- Componentes: `B2BCartScreen`, `b2bService.createOrder`.\n- Contexto: `useB2B()`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Validação impeditiva de carrinho vazio e tratamento de respostas de falha com avisos claros ao cliente.',
    },
  },

  '/portal/pedidos': {
    route: '/portal/pedidos',
    title: 'Portal B2B • Meus Pedidos',
    moduleGroup: 'Portal B2B (Cliente)',
    docVersion: '1.0.0',
    lastUpdated: '2026-04-20',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Permitir que o cliente corporativo acompanhe o status em tempo real de aprovação, faturamento e histórico de todos os pedidos realizados no Portal B2B.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Listagem de pedidos de venda emitidos pelo cliente com paginação e ordenação decrescente por data.\n- Visualização de status de aprovação ("Aguardando Aprovação", "Aprovado", "Faturado", "Cancelado").\n- Detalhamento de itens, valores e histórico de deliberação do pedido.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Exibe apenas pedidos vinculados ao `client_id` ou `b2b_client_id` do usuário logado.\n- Status sincronizado diretamente com as deliberações ocorridas na Central de Aprovações do ERP.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. Cliente acessa "Meus Pedidos" no menu superior do Portal B2B.\n2. Visualiza a lista de pedidos e clica em um registro para ver os detalhes da aprovação.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content: '- Coleção PocketBase `sales_orders` via endpoint `GET /backend/v1/b2b/orders`.',
    },
    integrations: {
      title: 'Integrações',
      content: '- API B2B `/backend/v1/b2b/orders` e sincronização com a Central de Aprovações.',
    },
    permissions: {
      title: 'Permissões',
      content: '- Clientes B2B autenticados com status aprovado/ativo.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: `B2BOrdersScreen`, `Table`, `Badge`, `Dialog`.\n- Serviço: `b2bService.listOrders`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Tratamento defensivo de conexão e exibição de mensagem acolhedora se ainda não houver pedidos emitidos.',
    },
  },
}

/**
 * Módulos agregados que compõem o catálogo completo do ERP HURAM.
 */
const ALL_MODULE_DOCS: Record<string, ScreenDocEntry>[] = [
  SCREEN_DOCS_REGISTRY,
  DP_SCREEN_DOCS,
  RH_SCREEN_DOCS,
  SST_SCREEN_DOCS,
  CADASTROS_SCREEN_DOCS,
  FINANCIAL_SCREEN_DOCS,
  INDUSTRY_SCREEN_DOCS,
  LOGISTICS_SCREEN_DOCS,
  STOCK_SCREEN_DOCS,
  FISCAL_SCREEN_DOCS,
  COMMERCIAL_SCREEN_DOCS,
  MARKETING_SCREEN_DOCS,
  INTELIGENCIA_SCREEN_DOCS,
  CONTROLADORIA_SCREEN_DOCS,
  IA_SCREEN_DOCS,
  GOVERNANCA_SCREEN_DOCS,
  ROTINAS_SCREEN_DOCS,
  AUTH_SCREEN_DOCS,
  CHAMADOS_SCREEN_DOCS,
  USERS_SCREEN_DOCS,
]

/**
 * Mapa unificado de todas as telas registradas no ERP, indexadas por rota.
 */
const UNIFIED_DOCS_MAP: Record<string, ScreenDocEntry> = (() => {
  const map: Record<string, ScreenDocEntry> = {}
  for (const moduleDocs of ALL_MODULE_DOCS) {
    if (moduleDocs && typeof moduleDocs === 'object') {
      for (const [route, entry] of Object.entries(moduleDocs)) {
        map[route] = entry
      }
    }
  }
  return map
})()

/**
 * Cria uma entrada padrão para rotas cuja documentação técnica ainda está em levantamento.
 */
function createPendingDocEntry(route: string): ScreenDocEntry {
  const segments = route.split('/').filter(Boolean)
  const rawTitle = segments[segments.length - 1] || 'Visão Geral'
  const title = rawTitle
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')

  const moduleName =
    segments.length > 1
      ? segments[1].charAt(0).toUpperCase() + segments[1].slice(1)
      : 'Administração'

  const pendingText = 'Pendente de validação técnica.'

  return {
    route,
    title,
    moduleGroup: moduleName,
    docVersion: '1.0.0',
    lastUpdated: '2026-04-20',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content: pendingText,
      pendingValidation: true,
    },
    features: {
      title: 'Funcionalidades',
      content: pendingText,
      pendingValidation: true,
    },
    businessRules: {
      title: 'Regras de Negócio',
      content: pendingText,
      pendingValidation: true,
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content: pendingText,
      pendingValidation: true,
    },
    dataSource: {
      title: 'Origem dos Dados',
      content: pendingText,
      pendingValidation: true,
    },
    integrations: {
      title: 'Integrações',
      content: pendingText,
      pendingValidation: true,
    },
    permissions: {
      title: 'Permissões',
      content: pendingText,
      pendingValidation: true,
    },
    dependencies: {
      title: 'Dependências',
      content: pendingText,
      pendingValidation: true,
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content: pendingText,
      pendingValidation: true,
    },
  }
}

/**
 * Retorna a especificação técnica de uma tela pela sua rota.
 * Se a rota não estiver mapeada, retorna um objeto estruturado marcado como "Pendente de validação técnica".
 */
export function getScreenDocByRoute(currentRoute: string): ScreenDocEntry {
  if (!currentRoute) {
    return createPendingDocEntry('/admin')
  }

  // Busca exata
  if (UNIFIED_DOCS_MAP[currentRoute]) {
    return UNIFIED_DOCS_MAP[currentRoute]
  }

  // Tenta remover barra final ou parâmetros de consulta
  const cleanRoute = currentRoute.split('?')[0].replace(/\/$/, '')
  if (UNIFIED_DOCS_MAP[cleanRoute]) {
    return UNIFIED_DOCS_MAP[cleanRoute]
  }

  // Fallback: busca por prefixo mais longo
  const matchingRoutes = Object.keys(UNIFIED_DOCS_MAP).filter((r) => cleanRoute.startsWith(r))
  if (matchingRoutes.length > 0) {
    matchingRoutes.sort((a, b) => b.length - a.length)
    return UNIFIED_DOCS_MAP[matchingRoutes[0]]
  }

  return createPendingDocEntry(cleanRoute || currentRoute)
}

/**
 * Retorna a lista completa de todas as especificações técnicas de telas registradas no ERP.
 */
export function getAllScreenDocs(): ScreenDocEntry[] {
  return Object.values(UNIFIED_DOCS_MAP)
}
