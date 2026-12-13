import type { ScreenDocEntry } from './types'

/**
 * DOCUMENTAÇÃO TÉCNICA E FUNCIONAL DAS TELAS OFICIAIS DO MÓDULO FINANCEIRO
 * Lida diretamente do código real em src/components/financial/screens/:
 * 1. Central Financeira (screen-central-financeira.tsx)
 * 2. Contas a Receber e Cobrança (screen-contas-receber-cobranca.tsx)
 * 3. Contas a Pagar e Tesouraria (screen-contas-pagar-tesouraria.tsx)
 * 4. Bancos e Conciliação (screen-bancos-conciliacao.tsx)
 * 5. Planejamento e Gestão (screen-planejamento-gestao.tsx)
 * 6. Configurações Financeiras (screen-configuracoes-financeiras.tsx)
 * 7. Configuração CNAB (screen-cnab-configuracoes.tsx)
 * 8. Remessa CNAB (screen-cnab-remessas.tsx)
 * 9. Retorno CNAB (screen-cnab-retornos.tsx)
 * 10. Configuração Daycoval (screen-daycoval-config.tsx)
 * 11. Remessa Daycoval (screen-daycoval-remessa-titulos.tsx)
 * 12. Histórico de Remessas Daycoval (screen-daycoval-historico.tsx)
 * 13. Retorno Daycoval (screen-daycoval-retorno.tsx)
 * 14. Configuração Santander (screen-santander-config.tsx)
 * 15. Histórico de Remessas Santander (screen-santander-historico.tsx)
 * 16. Remessa Santander (screen-santander-remessa-titulos.tsx)
 * 17. Retorno Santander (screen-santander-retorno.tsx)
 * 18. Dashboard Boletos (screen-dashboard-boletos.tsx)
 */
export const FINANCIAL_SCREEN_DOCS: Record<string, ScreenDocEntry> = {
  // -------------------------------------------------------------
  // 1. CENTRAL FINANCEIRA
  // -------------------------------------------------------------
  '/admin/financeiro': {
    route: '/admin/financeiro',
    title: 'Central Financeira',
    moduleGroup: 'Financeiro',
    docVersion: '2.0.0',
    lastUpdated: '2026-04-01',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Atuar como o cockpit executivo e centro de comando consolidado do Financeiro, exibindo em tempo real saldos bancários, valores a receber e a pagar, inadimplência, alçadas pendentes, capital de giro líquido, alertas operacionais de pagamentos duplicados e atalhos diretos para as telas operacionais.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Cards de indicadores-chave clicáveis: Saldo Bancário Consolidado (com quantidade de contas ativas), Contas a Receber (com destaque de vencidos), Contas a Pagar (com badge de valores aguardando alçada) e Capital de Giro Líquido com Índice de Liquidez Corrente.\n- Banner de Alertas Operacionais: detecção em tempo real de pagamentos duplicados suspeitos via inteligência antiduplicidade e sinalização de lançamentos sem centro de custo/categoria.\n- Posição detalhada por conta bancária com agência, conta e saldo atual.\n- Previsão de Entradas × Saídas das próximas 4 semanas cruzando parcelas faturadas com contas a pagar e provisão de folha do RH/DP.\n- Grade de atalhos diretos para os 6 módulos estruturados do financeiro.\n- Botão de exportação de KPIs executivos em Excel/PDF via ExportActions e atualização em tempo real via botão Refresh e hook useRealtime.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Saldo bancário total é a soma dos saldos de todas as contas ativas cadastradas em contas_bancarias.\n- O cálculo do Capital de Giro Líquido considera: Saldo Bancário + Títulos a Receber em Aberto - Títulos a Pagar em Aberto; Liquidez Corrente = (Saldo Bancário + Receber Aberto) / Pagar Aberto.\n- Títulos vencidos são apurados dinamicamente comparando data_vencimento com a data corrente para títulos com status diferente de Pago/Recebido/Cancelado.\n- Detecção de pagamentos duplicados compara favorecido/fornecedor, valor_original e data de vencimento entre títulos a pagar em aberto.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O gestor financeiro acessa a rota `/admin/financeiro`.\n2. O painel carrega em paralelo dados de `financial_receivables`, `financial_payables` e `contas_bancarias`.\n3. O sistema calcula os totais consolidados, liquidez corrente e varredura antiduplicidade.\n4. O usuário clica em qualquer card ou alerta para navegar diretamente até a tela operacional correspondente.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `financial_receivables`, `financial_payables`, `contas_bancarias`.\n- Hooks: `useRealtime` nas coleções `financial_receivables` e `financial_payables` para atualização instantânea.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Integração com Departamento Pessoal (DP) para provisão de folha na semana 3 da projeção.\n- Conexão com os módulos operacionais de Contas a Receber, Contas a Pagar, Bancos e Conciliação e Planejamento e Gestão.',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Visualização: controlada por `canViewFinancial(role)` (perfis SUP, ADMIN, FINANCEIRO e DIRETORIA).\n- Atualização de dados sincronizada automaticamente ou sob demanda.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: `ScreenCentralFinanceira`, `Card`, `Badge`, `Button`, `ExportActions`.\n- Serviços: `getReceivables`, `getPayables`, `finGetList` de `@/services/financial` e `financial-advanced-service.ts`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Falhas no carregamento de coleções são capturadas com fallback para listas vazias ou contas padrão simuladas sem travar a interface.\n- Notificação via toast sonner ao recarregar dados manualmente.',
    },
  },

  // -------------------------------------------------------------
  // 2. CONTAS A RECEBER E COBRANÇA
  // -------------------------------------------------------------
  '/admin/financeiro/contas-a-receber-cobranca': {
    route: '/admin/financeiro/contas-a-receber-cobranca',
    title: 'Contas a Receber e Cobrança',
    moduleGroup: 'Financeiro',
    docVersion: '2.1.0',
    lastUpdated: '2026-12-08',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Gerenciar integralmente o ciclo de contas a receber e cobrança da empresa, unificando a gestão de títulos, parcelas, régua automatizada de cobrança, acordos de renegociação com recálculo de juros/multa, emissão e liquidação por múltiplos meios (Boleto, PIX, Cartão, Cheque) e auditoria de cobrança.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- 6 Abas Internas estruturadas:\n  1. "Títulos": grade analítica completa com busca, filtros por status/cliente, indicadores no topo (Total Aberto, Vencidos, Recebido Mês, Negociado), badges de status e formulário de novo título com Nº gerado automaticamente (somente-leitura, sequencial único via contador no servidor) e campo Cliente/Sacado com busca na base (lista de clientes cadastrados da empresa ativa, vínculo gravado em client_id);\n  2. "Parcelas": controle de vencimentos por período (Hoje, 7 dias, 15 dias, 30 dias, Vencidas), cálculo automático de juros/multa por dias de atraso e ação de liquidação individual;\n  3. "Régua de Cobrança": automação parametrizada com disparos antes do vencimento (-3 dias), no dia (D-0), atraso moderado (+5 dias) e cobrança jurídica (+15 dias) via WhatsApp, E-mail e SMS;\n  4. "Renegociações": assistente de acordos de dívida com cálculo de desconto, entrada e parcelamento em até 12x com geração de novo título;\n  5. "Meios de Recebimento": gestão operacional de Boletos (emissão/remessa), PIX Dinâmico (QR Code e chave Copia e Cola), Cartões (taxa MDR e antecipação de recebíveis) e Cheques (custódia, compensação e devoluções);\n  6. "Histórico": log de auditoria de interações e ações de cobrança por cliente.\n- Exportação para Excel e PDF via `ExportActions` com filtros ativos.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Juros e multa moratórios são calculados automaticamente sobre títulos vencidos segundo os parâmetros configurados (padrão 2% de multa + 1% de juros ao mês pro-rata die).\n- O Nº do Título é atribuído automaticamente no servidor (hook `onRecordCreate` de `financial_receivables`, contador em `numerations`/document_type "titulos_receber", formato "PRV-PV-NNNNNN"): o campo é somente-leitura no modal e, se um número já gravado for informado, o servidor regenera — nunca há duplicidade, mesmo com dois usuários simultâneos.\n- O campo Cliente/Sacado busca clientes da coleção `partners` (cliente = true) da empresa ativa; ao selecionar, o título grava o nome no campo `cliente` e o vínculo na coleção em `client_id` (client_id vazio apenas quando o texto digitado não corresponde a cadastro).\n- A liquidação total de uma parcela atualiza o saldo devedor e comuta o status para "Recebido", registrando a data e forma de pagamento.\n- Renegociações cancelam os títulos vencidos originais e geram uma nova série parcelada atrelada ao número do acordo.\n- Cheques devolvidos alteram automaticamente o status para "Devolvido" e reabrem a cobrança do cliente correspondente.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O operador financeiro acessa a tela e monitora os indicadores de títulos em aberto e inadimplentes.\n2. Na aba "Títulos", cadastra ou importa novos recebíveis provenientes de pedidos de venda.\n3. Na aba "Parcelas", executa a liquidação das baixas recebidas no dia.\n4. A régua de cobrança automática dispara lembretes preventivos e de cobrança.\n5. Clientes inadimplentes são conduzidos na aba "Renegociações" para celebração de termo de acordo.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `financial_receivables`, `financial_collection_agreements`, `financial_collection_logs`, `financial_payment_methods`, `partners`.\n- Hooks: `useRealtime` na coleção `financial_receivables`.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Conexão com o módulo Comercial (Pedidos de Venda) para faturamento e geração de títulos.\n- Gateway de Boletos bancários (CNAB 240/400) e APIs de PIX Dinâmico com geração de QR Code.\n- Integração com Bancos e Conciliação para conciliação das liquidações de extrato.',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Consulta e Baixa: operadores financeiros autorizados por `canViewFinancial(role)`.\n- Concessão de descontos e renegociações: restrito a coordenadores e gerentes financeiros.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: `ScreenContasReceberCobranca`, `Tabs`, `Table`, `Dialog`, `ExportActions`.\n- Serviços: `@/services/financial` e `financial-advanced-service.ts`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Validação de valores zerados ou negativos no cadastro de títulos e parcelas.\n- Bloqueio de baixa sem seleção de forma de pagamento e conta de crédito.\n- Alertas sonner informando sucesso ou falha na emissão de boletos e QR Codes PIX.',
    },
  },

  // -------------------------------------------------------------
  // 3. CONTAS A PAGAR E TESOURARIA
  // -------------------------------------------------------------
  '/admin/financeiro/contas-a-pagar-tesouraria': {
    route: '/admin/financeiro/contas-a-pagar-tesouraria',
    title: 'Contas a Pagar e Tesouraria',
    moduleGroup: 'Financeiro',
    docVersion: '2.0.0',
    lastUpdated: '2026-04-01',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Centralizar o controle de obrigações financeiras, títulos a pagar, programação de desembolsos, esteira de aprovação por alçadas de valor com justificativa crítica, tesouraria, fluxo de caixa diário, gestão de comprovantes e cadastro de fornecedores com histórico de pontualidade.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- 6 Abas Internas estruturadas:\n  1. "Títulos": grade de contas a pagar com filtros por período e status, indicadores no topo (A Pagar Aberto, Vencidos, Pagos no Mês, Em Aprovação), alerta antiduplicidade e cadastro de novo título com rateio de centro de custo;\n  2. "Programação e Borderôs": agenda de pagamentos do dia/semana com geração de borderô de lote de pagamento e exportação bancária;\n  3. "Aprovações e Alçadas": esteira de deliberação com segregação de funções e diálogo de justificativa obrigatória (`CriticalJustificationDialog`) para pagamentos acima da alçada ou em duplicidade;\n  4. "Caixa e Tesouraria": controle de caixinha/fundo fixo (suprimento, sangria, saldo) e transferências entre contas bancárias internas;\n  5. "Comprovantes": repositório de comprovantes de pagamento e notas fiscais vinculadas ao título com visualização direta;\n  6. "Fornecedores": relação de parceiros de pagamento com volume transacionado, chave PIX e dados bancários.\n- Exportação para Excel e PDF via `ExportActions`.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Títulos com valor superior ao teto operacional do operador entram obrigatoriamente no status "Aguardando Aprovação".\n- Pagamentos suspeitos de duplicidade disparam bloqueio cautelar exigindo justificativa formal do gestor para liberação.\n- A liquidação de título no contas a pagar debita automaticamente o saldo da conta bancária ou caixinha selecionado.\n- Transferências entre contas internas geram par de lançamentos compensatórios de débito e crédito na tesouraria.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O setor de compras ou financeiro cadastra títulos a pagar vinculando fornecedor, centro de custo e vencimento.\n2. Títulos acima do limite entram na aba "Aprovações e Alçadas", onde o gestor autoriza ou rejeita com parecer.\n3. Na aba "Programação", os pagamentos aprovados são agrupados em borderô do dia para quitação bancária.\n4. O operador confirma a liquidação, anexa os comprovantes e o sistema atualiza o saldo das contas bancárias.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `financial_payables`, `financial_approvals`, `contas_bancarias`, `caixas_tesouraria`, `partners`.\n- Hooks: `useRealtime` na coleção `financial_payables`.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Conexão com Compras/Estoque para entrada automática de duplicatas de notas fiscais de entrada.\n- Integração com Departamento Pessoal para quitação das guias de FGTS, INSS e folha líquida.\n- Sincronização com Bancos e Conciliação para validação do débito em extrato.',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Cadastro e Operação: operadores financeiros autorizados por `canViewFinancial(role)`.\n- Aprovação de Alçadas Críticas: restrito a Coordenadores, Gerentes e Diretores conforme matriz de alçadas.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: `ScreenContasPagarTesouraria`, `CriticalJustificationDialog`, `Tabs`, `Table`, `ExportActions`.\n- Serviços: `@/services/financial` e `financial-advanced-service.ts`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Bloqueio de liquidação caso o saldo do caixinha/conta selecionado seja insuficiente.\n- Alerta impeditivo de aprovação caso a justificativa do gestor contenha menos de 10 caracteres em casos críticos.',
    },
  },

  // -------------------------------------------------------------
  // 4. BANCOS E CONCILIAÇÃO
  // -------------------------------------------------------------
  '/admin/financeiro/bancos-conciliacao': {
    route: '/admin/financeiro/bancos-conciliacao',
    title: 'Bancos e Conciliação',
    moduleGroup: 'Financeiro',
    docVersion: '2.0.0',
    lastUpdated: '2026-04-01',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Gerenciar as contas bancárias corporativas, extratos eletrônicos, importação de arquivos bancários OFX e CNAB com bloqueio nativo de duplicidade de transações, conciliação automática por inteligência de matching (data, valor e documento) e conciliação manual assistida.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- 4 Abas Internas estruturadas:\n  1. "Contas Bancárias": catálogo das contas da empresa (Itaú, Bradesco, Banco do Brasil, Santander, Inter, etc.) com agência, conta corrente, saldo atual, limite de cheque especial e status de conciliação;\n  2. "Importação OFX/CNAB": área de upload de arquivos bancários (.ofx, .ret, .cnab) com detecção automática de banco, contagem de transações e prevenção de transações duplicadas via hash/fitid;\n  3. "Conciliação": tela dividida (Lado Esquerdo: Extrato Bancário; Lado Direito: Razão do ERP) com motor de correspondência automática de 1 clique, sugestão de matching por tolerância de dias/valor e botão de conciliação manual vinculada;\n  4. "Histórico": log completo de extratos importados, lotes conciliados e estornos de conciliação efetuados.\n- Indicadores de topo: Saldo Consolidado, Transações Pendentes de Conciliação, Conciliadas no Mês e Diferença Apurada.\n- Exportação de extratos e relatórios de conciliação via `ExportActions`.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Transações importadas de OFX com o mesmo FITID (identificador único da transação bancária) ou mesma combinação de data, valor e documento já existente são descartadas como duplicadas.\n- O matching automático considera correspondência exata de valor (R$) e margem de até 2 dias de tolerância entre a data do extrato e a data de vencimento/pagamento do título no ERP.\n- Transações bancárias sem título prévio correspondente permitem a criação imediata de despesa/receita direta com centro de custo.\n- Títulos conciliados não podem ser alterados ou excluídos sem antes ser realizado o desfazimento formal da conciliação.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O operador acessa a aba "Importação OFX/CNAB" e carrega o arquivo de extrato fornecido pelo banco.\n2. O motor analisa o arquivo, bloqueia duplicidades e cadastra as linhas de extrato pendentes.\n3. Na aba "Conciliação", o operador clica em "Auto Conciliar (Inteligência Huram)", vinculando automaticamente as transações com 100% de confiança.\n4. Para itens divergentes, realiza o matching manual selecionando a transação de extrato e o título no ERP.\n5. O saldo da conta bancária no sistema passa a refletir exatamente o saldo real do extrato.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `contas_bancarias`, `extratos_bancarios`, `financial_receivables`, `financial_payables`, `conciliacoes_bancarias`.\n- Hooks: `useRealtime` nas coleções de contas e extratos bancários.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Padrões bancários FEBRABAN para arquivos CNAB 240/400 e padrão Open Financial Exchange (OFX).\n- Integração com Contas a Receber e Contas a Pagar para baixa automática dos títulos após conciliação.',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Visualização de Contas: operadores com permissão `canViewFinancial(role)`.\n- Importação de Arquivos e Efetivação de Conciliação: restrita a analistas financeiros seniores e tesouraria.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: `ScreenBancosConciliacao`, `Tabs`, `Table`, `ExportActions`, `Badge`, `Button`.\n- Serviços: `@/services/financial` e motor de conciliação bancária.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Rejeição de arquivos com formato inválido ou corrompido com mensagem clara.\n- Destaque em vermelho para diferenças de centavos entre o valor de extrato e valor do título.',
    },
  },

  // -------------------------------------------------------------
  // 5. PLANEJAMENTO E GESTÃO
  // -------------------------------------------------------------
  '/admin/financeiro/planejamento-gestao': {
    route: '/admin/financeiro/planejamento-gestao',
    title: 'Planejamento e Gestão',
    moduleGroup: 'Financeiro',
    docVersion: '2.0.0',
    lastUpdated: '2026-04-01',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Prover a governança e inteligência orçamentária do ERP, integrando Orçamento Empresarial (Previsto × Realizado), Fluxo de Caixa Projetado integrado à provisão de folha do RH/DP, DRE Gerencial analítica e sintética, análise de rentabilidade, simulação de cenários econômicos e fechamento mensal com trava de competência.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- 7 Abas Internas estruturadas:\n  1. "Orçamento (Previsto × Realizado)": acompanhamento por centro de custo e conta contábil, desvios percentuais e semáforo de estouro orçamentário;\n  2. "Fluxo de Caixa Projetado": visão diária, semanal e mensal de saldo inicial, entradas previstas, saídas compromissadas e provisões do DP, projetando saldo final acumulado com identificação de déficits;\n  3. "DRE Gerencial": Demonstração do Resultado do Exercício com Receita Bruta, Deduções, Receita Líquida, Custos Variáveis (CPV), Margem de Contribuição, Despesas Fixas, EBITDA e Lucro Líquido;\n  4. "Rentabilidade": margem de lucro por linha de negócio, canal de venda e centro de resultado;\n  5. "Cenários e Simulações": modelagem de cenários Otimista, Base e Pessimista com aplicação de estresse em receitas (-10% a -30%) e custos;\n  6. "Fechamento Mensal": checklist auditável de encerramento contábil/financeiro com bloqueio de movimentações retroativas;\n  7. "Relatórios": central de relatórios executivos com exportação e agendamento.\n- Exportação para Excel e PDF via `ExportActions`.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Centros de custo que atingem 100% do orçamento aprovado emitem alerta amarelo; desvios acima de 110% bloqueiam novas requisições de compra sem aprovação extraordinária da diretoria.\n- O cálculo da DRE adota o regime de competência para análise de resultado e regime de caixa para o Fluxo de Caixa Projetado.\n- O fechamento mensal trava a competência financeira impedindo inclusão, edição ou cancelamento de lançamentos na data encerrada.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. A diretoria e controladoria acessam a tela para acompanhar a evolução do DRE e fluxo projetado.\n2. Na aba "Orçamento", analisam os desvios entre orçado e realizado de cada setor.\n3. Na aba "Cenários", simulam o impacto de variações cambiais ou quebras de safra/vendas no caixa futuro.\n4. Ao término do mês, executam o checklist na aba "Fechamento Mensal" e ativam a trava de segurança da competência.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `financial_budget`, `financial_receivables`, `financial_payables`, `contas_bancarias`, `financial_closings`, `centros_custos`.\n- Dados cruzados com folha de pagamento do Departamento Pessoal (`dp_payroll`).',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Integração com Departamento Pessoal (DP) para incorporação das provisões de salários, encargos, 13º e férias no fluxo projetado.\n- Conexão com o módulo de Controladoria e Contabilidade para apuração contábil oficial e conciliação do DRE.',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Consulta de Orçamento: gestores de centro de custo para suas respectivas áreas.\n- Visualização de DRE, Fechamento de Mês e Cenários: restrito a Diretoria, Controladoria e Gerência Financeira (SUP, ADMIN, FINANCEIRO).',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: `ScreenPlanejamentoGestao`, `Tabs`, `Table`, `ExportActions`, `Card`.\n- Serviços: `@/services/financial` e `financial-advanced-service.ts`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Tratamento de divisão por zero em margens de contribuição quando receita líquida é nula.\n- Notificação impeditiva ao tentar encerrar o mês com conciliações bancárias pendentes.',
    },
  },

  // -------------------------------------------------------------
  // 6. CONFIGURAÇÕES FINANCEIRAS
  // -------------------------------------------------------------
  '/admin/financeiro/configuracoes-financeiras': {
    route: '/admin/financeiro/configuracoes-financeiras',
    title: 'Configurações Financeiras',
    moduleGroup: 'Financeiro',
    docVersion: '2.0.0',
    lastUpdated: '2026-04-01',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Centralizar em tela única a parametrização e manutenção dos 9 cadastros mestres e regras do módulo Financeiro: Contas Bancárias, Formas e Condições de Pagamento, Plano de Contas Gerencial, Centros de Custo, Regras de Juros e Multa, Parâmetros da Régua de Cobrança, Matriz de Alçadas de Pagamento, Integrações de Gateways e Alertas Críticos.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- 9 Abas Internas estruturadas:\n  1. "Contas Bancárias": CRUD das contas da empresa com agência, conta, convênio bancário e código do cedente;\n  2. "Formas e Condições": cadastro de formas (Boleto, PIX, Cartão, Transferência, Cheque) e condições de parcelamento (À Vista, 30DD, 30/60/90, etc.) com taxas de juros embutidas;\n  3. "Plano de Contas": árvore hierárquica das contas de receitas, custos, despesas operacionais e financeiras;\n  4. "Centros de Custo": estrutura de centros de custo e de resultado com código e responsável;\n  5. "Regras de Juros": parametrização percentual de multa por atraso, juros moratórios mensais e dias de carência tolerados;\n  6. "Parâmetros de Cobrança": modelos de mensagens (WhatsApp, E-mail, SMS) e prazos de acionamento da régua de cobrança;\n  7. "Alçadas de Pagamento": matriz de faixas de valor e níveis hierárquicos requeridos para autorização de desembolsos;\n  8. "Integrações": configuração de credenciais de bancos, chaves de API de PIX e adquirentes de cartão;\n  9. "Alertas": parametrização do limite de detecção antiduplicidade e notificações de saldo mínimo em conta.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Contas do Plano de Contas de nível sintético não recebem lançamentos diretos, apenas contas analíticas.\n- A exclusão de centro de custo ou conta contábil é bloqueada caso existam títulos vinculados com histórico ativo.\n- As faixas da matriz de alçadas não podem conter lacunas ou sobreposições de valores.\n- Credenciais de bancos e gateways são criptografadas e protegidas por segregação de acesso.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O administrador financeiro acessa a tela para parametrizar ou ajustar cadastros básicos.\n2. Na aba desejada, cria ou edita os registros com validação em tempo real.\n3. Ao salvar, as novas regras passam a vigorar imediatamente para todos os novos títulos e rotinas operacionais.\n4. Altera modelos da régua de cobrança e alçadas sem necessidade de deploys de código.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `contas_bancarias`, `formas_pagamento`, `condicoes_pagamento`, `plano_contas`, `centros_custos`, `financial_settings`, `financial_tiers`.\n- Persistência direta via serviços `@/services/financial`.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Fornece as tabelas de domínio mestres para todos os subsistemas financeiros (Receber, Pagar, Bancos, Orçamento) e Comercial (condições de faturamento de pedidos).',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Acesso e Edição: restrita a Administradores e Gerentes Financeiros com permissão `canViewConfiguracoes(role)` ou `canViewFinancial(role)` de nível executivo (SUP, ADMIN, GESTOR_FINANCEIRO).',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: `ScreenConfiguracoesFinanceiras`, `Tabs`, `Table`, `Dialog`, `Input`, `Switch`.\n- Serviços: `finGetList`, `finCreate`, `finUpdate`, `finDelete` de `@/services/financial`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Validação de campos obrigatórios (código contábil, nome da conta, agência) com aviso visual.\n- Alerta impeditivo de integridade referencial ao tentar deletar entidades em uso.',
    },
  },

  // -------------------------------------------------------------
  // 7. CONFIGURAÇÃO CNAB
  // -------------------------------------------------------------
  '/admin/financeiro/cnab-configuracoes': {
    route: '/admin/financeiro/cnab-configuracoes',
    title: 'Configuração CNAB',
    moduleGroup: 'Financeiro',
    docVersion: '1.0.0',
    lastUpdated: '2026-04-18',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Parametrizar e manter os convênios bancários multitenant FEBRABAN para geração de remessa e processamento de retornos nos padrões CNAB 240 e CNAB 400 por empresa e filial.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Cadastro completo de convênios por banco FEBRABAN (Banco do Brasil 001, Santander 033, Caixa 104, Bradesco 237, Itaú 341, Sicredi 748, Sicoob 756 e outros);\n- Definição do layout padrão (CNAB 240 como padrão recomendado e CNAB 400 para bancos legados);\n- Configuração de agência, conta, dígitos verificadores, carteira, variação de carteira, código do convênio e código do cedente/beneficiário;\n- Modalidade de cobrança: Boleto, PIX ou Híbrido com chave PIX do recebedor;\n- Ambiente operacional (Homologação ou Produção);\n- Parâmetros financeiros: percentual de multa por atraso, juros de mora diários, prazo de baixa/devolução e dias de protesto;\n- Instruções padrão impressas no boleto e controle automático do sequencial de remessa por convênio;\n- Listagem analítica via JetroTable com filtros, ordenação e exportação.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- A criação e alteração de convênios exige obrigatoriamente código do banco, agência, conta, carteira, convênio e código do cedente (validado no hook de backend);\n- Cada convênio controla seu próprio sequencial estrito de arquivo de remessa, incrementado automaticamente após cada geração bem-sucedida;\n- Respeita o isolamento multiempresa e permissões de acesso do ERP.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O gestor financeiro acessa a tela e clica em "Novo Convênio".\n2. Preenche os dados fornecidos pelo banco (agência, conta, convênio, carteira, cedente e instruções).\n3. Define se a cobrança será CNAB 240 ou 400 e se terá suporte a PIX híbrido.\n4. Ao salvar, a configuração fica disponível para o módulo de Remessas CNAB.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleção PocketBase `cnab_configs` com controle de RLS multiempresa.\n- Banco de códigos FEBRABAN oficial.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Integração com os módulos de Remessa CNAB (`cnab_remessas`) e Retorno CNAB (`cnab_retornos`).',
    },
    permissions: {
      title: 'Permissões',
      content: '- Visualização e edição: SUP, ADMIN e gestores do Financeiro.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: `ScreenCnabConfiguracoes`, `JetroTable`, `Dialog`, `Select`, `Input`, `Switch`.\n- Serviços: `CnabService` e `@/lib/cnab/types`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Validação visual de campos obrigatórios e bloqueio de exclusão em caso de falha de conexão.',
    },
  },

  // -------------------------------------------------------------
  // 8. REMESSA CNAB
  // -------------------------------------------------------------
  '/admin/financeiro/cnab-remessas': {
    route: '/admin/financeiro/cnab-remessas',
    title: 'Remessa CNAB',
    moduleGroup: 'Financeiro',
    docVersion: '1.0.0',
    lastUpdated: '2026-04-18',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Gerar arquivos de remessa bancária no padrão FEBRABAN CNAB 240 e CNAB 400 para registro de cobrança junto aos bancos homologados, garantindo a unicidade e auditoria dos títulos enviados.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Seleção de títulos em aberto de `financial_receivables` com filtros avançados por cliente, documento e período de vencimento;\n- Geração de arquivo CNAB 240: Header de Arquivo (0), Header de Lote (1), Segmento P (título), Segmento Q (sacado), Segmento R (multa/juros), Trailer de Lote (5) e Trailer de Arquivo (9) rigorosamente alinhados em 240 colunas;\n- Geração de arquivo CNAB 400: Registro 0 (Header), Registro 1 (Detalhe) e Registro 9 (Trailer) rigorosamente alinhados em 400 colunas;\n- Download automático imediato do arquivo .REM com nomenclatura sequencial padrão;\n- Histórico completo de lotes gerados na coleção `cnab_remessas` com checksum sha256 simples, quantidade e valor total dos títulos;\n- Cancelamento de lote de remessa com liberação automática dos títulos para novo envio;\n- Abas "Gerar Remessa" e "Histórico de Lotes" com JetroTable completa.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Unicidade estrita: títulos já remetidos em lote ativo (não cancelado) não podem ser reenviados;\n- Títulos liquidados (status "Recebido" ou "Pago") ou cancelados são bloqueados para envio (validado no hook de backend);\n- A geração incrementa automaticamente o sequencial do convênio bancário e gera registro na trilha imutável de auditoria (`audit_logs`);\n- O CNAB não altera o valor do título nem interfere no fluxo fiscal/faturamento.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O operador seleciona o convênio bancário desejado.\n2. Filtra os recebíveis por vencimento ou cliente e marca os títulos a serem remetidos.\n3. Clica em "Gerar Remessa (.REM)".\n4. O sistema valida as regras no backend, cria o registro do lote, incrementa o sequencial e inicia o download do arquivo .REM.\n5. O operador transmite o arquivo pelo internet banking da instituição financeira.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `financial_receivables`, `cnab_configs`, `cnab_remessas` e `audit_logs`.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Conexão direta com o Contas a Receber (`financial_receivables`) e Trilha de Auditoria do Huram ERP.',
    },
    permissions: {
      title: 'Permissões',
      content: '- Visualização e emissão: Administradores e Operadores Financeiros autorizados.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: `ScreenCnabRemessas`, `JetroTable`, `Tabs`, `Dialog`.\n- Geradores: `generateCnab240Remessa` e `generateCnab400Remessa`.\n- Serviço: `CnabService`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Rejeição de títulos em duplicidade com mensagem explicativa informando o lote ativo;\n- Bloqueio se o convênio bancário estiver com dados cadastrais incompletos.',
    },
  },

  // -------------------------------------------------------------
  // 9. RETORNO CNAB
  // -------------------------------------------------------------
  '/admin/financeiro/cnab-retornos': {
    route: '/admin/financeiro/cnab-retornos',
    title: 'Retorno CNAB',
    moduleGroup: 'Financeiro',
    docVersion: '1.0.0',
    lastUpdated: '2026-04-18',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Processar arquivos de retorno bancário (.RET / .TXT), decodificar ocorrências de liquidação, baixa e rejeição, conferir valores e liquidar automaticamente recebíveis compatíveis através do fluxo oficial de baixa do ERP.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Upload de arquivos de retorno nos padrões CNAB 240 (segmentos T e U) e CNAB 400 (registro 1);\n- Parser automático com identificação do layout, banco e decodificação de ocorrências (Liquidação, Baixa Simples, Devolução, Rejeição com motivos decodificados, Liquidação em Cartório, Abatimentos e Descontos);\n- Conferência lado a lado entre o registro bancário e o título em aberto no sistema (por número do título ou nosso número);\n- Classificação automática de conferência: Compatível, Divergente, Já Liquidado ou Não Localizado;\n- Ação "Baixar compatíveis": aplica a baixa utilizando exatamente o fluxo oficial de recebimento de `financial_receivables` com data de pagamento, valor pago, juros e descontos;\n- Bloqueio preventivo: divergências de valor e títulos não localizados não sofrem baixa automática;\n- Histórico de arquivos processados com auditoria de baixas, pendências e checksum.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- O retorno bancário não é fonte de verdade unilateral: títulos com divergência de valor permanecem abertos para conferência manual;\n- A liquidação reutiliza o mesmo caminho de baixa do Contas a Receber existente, preservando integrações contábeis e tesouraria;\n- Todo arquivo processado gera registro imutável em `cnab_retornos` e aciona trilha em `audit_logs`.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O operador faz upload do arquivo .RET baixado do internet banking.\n2. O parser analisa os registros e apresenta a conferência de cada ocorrência.\n3. O operador analisa o painel de divergências e clica em "Baixar Compatíveis".\n4. Os títulos compatíveis são liquidados no sistema e o histórico de processamento é arquivado.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Arquivos de retorno bancário (.RET / .TXT).\n- Coleções PocketBase: `financial_receivables`, `cnab_retornos`, `audit_logs`.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Fluxo nativo de baixa do Contas a Receber (`financial_receivables`), conciliação bancária e trilha de auditoria corporativa.',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Consulta e Liquidação: restrito a usuários do grupo Financeiro e Administradores.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: `ScreenCnabRetornos`, `JetroTable`, `Tabs`, `Dialog`.\n- Parsers: `parseCnab240Retorno` e `parseCnab400Retorno`.\n- Serviço: `CnabService`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Detecção de arquivos corrompidos ou com layout inválido com notificação imediata;\n- Isolamento de erros na liquidação de títulos individuais sem interromper os demais.',
    },
  },

  // -------------------------------------------------------------
  // 12. HISTÓRICO DE REMESSAS DAYCOVAL
  // -------------------------------------------------------------
  '/admin/financeiro/daycoval-historico': {
    route: '/admin/financeiro/daycoval-historico',
    title: 'Histórico de Remessas Daycoval',
    moduleGroup: 'Financeiro',
    docVersion: '1.2.0',
    lastUpdated: '2026-12-08',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Listar, para a empresa ativa, todas as remessas de boletos Banco Daycoval (707) já geradas — com data de geração, nome do arquivo TXT (ex.: DAY18111.TXT), sequência do dia, quantidade de títulos, valor total e status — e permitir reler cada remessa: baixar novamente o arquivo TXT gravado, exportar o PDF único dos boletos (BOLETOS_DAY{DDMM}{S}.PDF, gerador nativo sem bibliotecas) e inspecionar os títulos incluídos. O histórico é exclusivo da GR INDÚSTRIA DE ALIMENTOS S/A (CNPJ 33516806000196, cedente 9104321), única empresa com convênio Daycoval no ERP.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- JetroTable de remessas (status "gerada" da empresa ativa, da mais recente para a mais antiga) com colunas: expansor de títulos, Data de geração, Arquivo (fonte mono), Sequência, Títulos, Valor total (R$) e Status;\n- Coluna de ações por remessa com botões "TXT" (baixa novamente o arquivo gravado em conteudo_arquivo, com spinner por linha e desabilitado quando o conteúdo não foi persistido) e "PDF" (regera o BOLETOS_DAY{DDMM}{S}.PDF a partir dos boletos persistidos da remessa);\n- Expansão de linha mostra os títulos da remessa (número, cliente/sacado, vencimento e valor) e a faixa de Nosso Número consumida;\n- Filtro textual por nome de arquivo ou sequência;\n- Badge de cedente/convênio no cabeçalho (dados da config);\n- Estado vazio explicativo quando a empresa ativa não possui configuração Daycoval (ícone de banido), coerente com o gating de menu por empresa.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Somente remessas com status "gerada" aparecem (rascunhos não são histórico); todas as consultas filtram pela empresa ativa (mergeTenantFilter no serviço @/services/daycoval);\n- O item de menu e a rota são restritos à GR INDÚSTRIA DE ALIMENTOS S/A via empresasOnly (GR_INDUSTRIA_EMPRESA_ID), como nas demais telas Daycoval;\n- O TXT rebaixado é o conteúdo EXATO gravado na geração (campo conteudo_arquivo da remessa) — nada é regerado, garantindo que o arquivo enviado ao banco seja sempre o mesmo;\n- O nome do PDF segue a convenção BOLETOS_DAY{DDMM}{S}.PDF, com S derivado do sequencial gravado na remessa (fallback: sequenciaFromArquivoNome extraído do nome do TXT);\n- O PDF único é gerado pelo gerador nativo de src/lib/cnab/boleto-daycoval-pdf.ts (SEM bibliotecas — jsPDF quebra o build deste projeto e é proibido aqui), um boleto por página A4, barras ITF vetoriais;\n- Boletos da remessa são localizados por remessa_id ou pelo nome do arquivo (campo arquivo_nome), cobrindo remessas persistidas antes de o vínculo por id existir.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O operador acessa /admin/financeiro/daycoval-historico; a tela carrega em paralelo a config Daycoval, as remessas geradas da empresa e os boletos persistidos (skeletons durante a carga).\n2. Localiza a remessa desejada pelo filtro de arquivo/sequência ou pela listagem.\n3. "TXT": baixa novamente o arquivo gravado (Blob text/plain, nome original DAY{DDMM}{S}.TXT).\n4. "PDF": regera o PDF único dos boletos da remessa (nome BOLETOS_DAY{DDMM}{S}.PDF) e o baixa.\n5. Ícone de expansão abre a linha de títulos com número, sacado, vencimento e valor de cada título e a faixa de Nosso Número usada.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `financial_daycoval_remessas` (remessas status "gerada": arquivo, sequência, quantidade, valor total, faixa de Nosso Número e conteúdo do TXT em conteudo_arquivo), `financial_daycoval_boletos` (boletos por remessa) e `financial_daycoval_config` (badge do cedente/convênio);\n- Serviço: `@/services/daycoval` (getRemessasGeradas, getBoletosGerados, getDaycovalConfig);\n- Gerador de PDF: `@/lib/cnab/boleto-daycoval-pdf` (exportarBoletosDiaPdf, sequenciaFromArquivoNome).',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Tela Remessa Daycoval (/admin/financeiro/daycoval-remessa): origem dos registros listados aqui e caminho para gerar novas remessas;\n- Configuração Daycoval (/admin/financeiro/daycoval-configuracao): parâmetros exibidos no cabeçalho;\n- Sem chamadas externas: download de TXT/PDF e impressão ocorrem no navegador; transmissão ao banco segue manual (internet banking).',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Visualização: controlada por `canViewFinancial(role)` (perfis SUP, FINANCEIRO e COMERCIAL) + restrição por empresa (empresasOnly = [GR_INDUSTRIA_EMPRESA_ID] no item do menu).',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componente: `ScreenDaycovalHistorico` (src/components/financial/screens/screen-daycoval-historico.tsx), renderizado pela página Financeiro (screen="daycoval-historico");\n- Serviço: `@/services/daycoval`;\n- Libs: `@/lib/cnab/boleto-daycoval-pdf`;\n- Coleções: `financial_daycoval_remessas`, `financial_daycoval_boletos`, `financial_daycoval_config`;\n- UI: Card, Button, Input, Label, Badge, Skeleton, JetroTable e useToast.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Falha ao carregar config/remessas/boletos: toast destrutivo "Erro ao carregar", com os dados já obtidos mantidos;\n- Download de TXT sem conteudo_arquivo gravado: botão desabilitado e toast explicando que o conteúdo não foi persistido (registrar pela tela de Remessa);\n- Exportação de PDF sem boletos vinculados à remessa: toast destrutivo "Nenhum boleto para exportar";\n- Falha na exportação do PDF: mensagem real do erro em toast destrutivo;\n- Empresa sem configuração Daycoval: estado vazio explicativo (não é erro).',
    },
  },

  // -------------------------------------------------------------
  // 13. RETORNO DAYCOVAL (IMPORTAR ARQUIVO DE RETORNO)
  // -------------------------------------------------------------
  '/admin/financeiro/daycoval-retorno': {
    route: '/admin/financeiro/daycoval-retorno',
    title: 'Retorno Daycoval',
    moduleGroup: 'Financeiro',
    docVersion: '1.0.0',
    lastUpdated: '2026-12-07',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Importar o arquivo de retorno bancário (.TXT/.RET, CNAB400) do Banco Daycoval (707) referente aos boletos enviados pela remessa, decodificar as ocorrências do banco, exibir um resumo (total processado, liquidadas, baixas e rejeições com código e descrição) e aplicar a baixa/liquidação nos títulos correspondentes do Contas a Receber (os mesmos títulos usados pela Remessa Daycoval), com registro de auditoria da importação. Exclusivo da GR INDÚSTRIA DE ALIMENTOS S/A (CNPJ 33516806000196, cedente 9104321).',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Upload do arquivo de retorno (.TXT/.RET) lido como texto e processado pelo parser CNAB400 em src/lib/cnab/daycoval-retorno.ts (parseDaycovalRetorno);\n- Resumo do processamento em cards: total de registros processados, títulos liquidados (códigos 06/07/08/16/17), baixados (09/10) e rejeições/devoluções com código e descrição da ocorrência;\n- Conferência do valor pago contra o valor do título (aviso de divergência quando difere);\n- Botão "Aplicar baixa/liquidação": atualiza os títulos correspondentes em financial_receivables para status liquidado/baixado com data de pagamento;\n- Registro de auditoria da importação em financial_daycoval_retornos (empresa, usuário, arquivo, totais e o que foi aplicado);\n- Estado vazio explicativo quando a empresa ativa não possui configuração Daycoval, coerente com o gating das demais telas Daycoval.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Classificação dos códigos de ocorrência 707: 06/07/08/16/17 = liquidado; 09/10 = baixado; rejeições/devoluções NÃO alteram o título (apenas informativo); código desconhecido = informativo;\n- Idempotência: hash FNV-1a do conteúdo + nome do arquivo — o mesmo arquivo não é processado duas vezes;\n- Títulos localizados pelo nosso número (nosso_numero do boleto gravado na remessa) com fallback para número do documento;\n- Valor pago divergente do título: o título é liquidado pelo valor do arquivo e a divergência fica sinalizada no resumo para conferência;\n- Somente a GR INDÚSTRIA DE ALIMENTOS S/A vê o item de menu (empresasOnly = [GR_INDUSTRIA_EMPRESA_ID], igual às telas Remessa/Histórico/Configuração);\n- Isolamento multitenant: importação e consultas filtram pela empresa ativa.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O operador acessa /admin/financeiro/daycoval-retorno e seleciona o arquivo de retorno baixado do internet banking Daycoval.\n2. O parser CNAB400 processa o arquivo e a tela exibe o resumo: processadas, liquidadas, baixas e rejeições (com código e descrição).\n3. O operador confere os totais e clica em "Aplicar baixa/liquidação": os títulos correspondentes do financeiro são atualizados (status e data de pagamento) e a importação é gravada em financial_daycoval_retornos.\n4. O resultado final é exibido em toast e o resumo permanece na tela para conferência.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Arquivo de retorno bancário Daycoval (.TXT/.RET, CNAB400, banco 707);\n- Parser: src/lib/cnab/daycoval-retorno.ts (parseDaycovalRetorno + códigos de ocorrência);\n- Coleções PocketBase: `financial_receivables` (títulos atualizados na aplicação), `financial_daycoval_retornos` (auditoria das importações, migração 0396) e `financial_daycoval_config` (valiação do convênio);\n- Serviço: `@/services/daycoval-retorno` (processarArquivo, aplicarBaixas).',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Remessa Daycoval (/admin/financeiro/daycoval-remessa): origem dos títulos/boletos (nosso número) conferidos aqui;\n- Histórico de Remessas (/admin/financeiro/daycoval-historico) e Configuração Daycoval (/admin/financeiro/daycoval-configuracao): mesmo gating de empresa e mesma config;\n- Sem chamadas externas: o processamento é local no navegador e a gravação usa o PocketBase do projeto.',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Visualização e operação: controlada por `canViewFinancial(role)` (perfis SUP, FINANCEIRO e COMERCIAL) + restrição por empresa (empresasOnly = [GR_INDUSTRIA_EMPRESA_ID] no item do menu).',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componente: `ScreenDaycovalRetorno` (src/components/financial/screens/screen-daycoval-retorno.tsx), renderizado pela página Financeiro (screen="daycoval-retorno");\n- Parser: `@/lib/cnab/daycoval-retorno`;\n- Serviço: `@/services/daycoval-retorno`;\n- Coleções: `financial_receivables`, `financial_daycoval_retornos`;\n- UI: Card, Button, Badge, Skeleton, useToast.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Arquivo vazio ou fora do layout CNAB400/Daycoval: toast destrutivo "Arquivo inválido", sem alterar títulos;\n- Arquivo já importado (mesmo hash+nome): importação bloqueada com aviso de duplicidade (idempotência);\n- Título não localizado no financeiro: listado no resumo como não localizado e NÃO sofre baixa automática;\n- Falha ao aplicar baixa em um título: erro isolado em toast, os demais títulos seguem (best-effort);\n- Empresa sem configuração Daycoval: estado vazio explicativo (não é erro).',
    },
  },

  // -------------------------------------------------------------
  // 10. CONFIGURAÇÃO DAYCOVAL
  // -------------------------------------------------------------
  '/admin/financeiro/daycoval-configuracao': {
    route: '/admin/financeiro/daycoval-configuracao',
    title: 'Configuração Daycoval',
    moduleGroup: 'Financeiro',
    docVersion: '2.1.0',
    lastUpdated: '2026-12-01',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Parametrizar por empresa o convênio de cobrança do Banco Daycoval (código FEBRABAN 707) usado na geração da remessa CNAB400 e dos boletos de cobrança. O convênio foi implantado exclusivamente para a empresa GR INDÚSTRIA DE ALIMENTOS S/A (CNPJ 33516806000196, código de cedente 9104321, convênio 190600910432100); demais empresas do ERP não possuem Daycoval e veem estado vazio explicativo.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Card "Convênio e Cedente" com 9 campos: Código da Empresa / Convênio (190600910432100), Código do Cedente (9104321), Operação (2149404), Carteira (121), Agência (0001), Dígito da Agência (9), Conta Corrente (1520982), Dígito da Conta (4) e Código de Emissão de Boleto da posição 108 do CNAB400 (padrão "6" — banco emite e registra, cliente envia arquivo de liquidação);\n- Card "Nosso Número e Arquivo de Remessa": Nosso Número inicial e final da faixa de testes (00001001 a 00001050), contador atual do Nosso Número (consome um número a cada título enviado na geração, Etapa 2) e Sigla do arquivo (padrão "DAY" — nome final no formato {sigla}DDMM{S}.TXT, ex.: DAY18111.TXT);\n- Card "Regras dos títulos": Multa padrão (%) de 2% e chave "Juros de mora (pos. 161–173) e prazo de protesto (pos. 392–393) ZERADOS no arquivo" (fixados pelo gerente no banco — juros e protesto informados por e-mail, não pelo arquivo);\n- Chave "Convênio ativo": habilita/desabilita a remessa Daycoval desta empresa;\n- Botão "Salvar configuração" no cabeçalho, com spinner de salvamento;\n- Nota institucional fixa lembrando o isolamento multitenant e a regra de zeros;\n- Estado vazio (borda tracejada, ícone de cadeado) quando a empresa ativa ainda não possui configuração salva, orientando preencher e salvar para criar o convênio.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- A configuração é ÚNICA por empresa (1 registro por empresa em financial_daycoval_config): somente a GR INDÚSTRIA DE ALIMENTOS S/A (CNPJ 33516806000196) possui convênio Daycoval (cedente 9104321);\n- O seed de produção já vem gravado pela migração 0394; a tela edita o registro existente e só cria novo quando não há config para a empresa ativa;\n- Validação impeditiva de salvamento: Convênio e Código do Cedente são obrigatórios (toast "Campos obrigatórios" se ausentes);\n- Código de emissão de boleto default 6 e multa default 2 quando o campo chega vazio/inválido (Number(form) || default);\n- Juros de mora (posições 161–173) e prazo de protesto (posições 392–393) do CNAB400 ficam ZERADOS no arquivo por regra do gerente — mudar somente com orientação dele;\n- Isolamento multitenant: todas as consultas são filtradas pela empresa ativa (mergeTenantFilter/withTenantData no serviço @/services/daycoval) — nenhuma outra empresa vê nem herda a configuração.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O gestor financeiro acessa a rota /admin/financeiro/daycoval-configuracao.\n2. A tela carrega a configuração existente da empresa ativa via getDaycovalConfig() (skeletons durante a carga).\n3. Confere/ajusta os parâmetros nos três cards (convênio/cedente, Nosso Número e arquivo, regras dos títulos).\n4. Clica em "Salvar configuração": o serviço faz update quando o registro já existe ou create com dados do tenant (banco 707 + nome) quando é a primeira gravação.\n5. A configuração vigente alimenta diretamente a tela de Remessa Daycoval (/admin/financeiro/daycoval-remessa) — sem config, aquela tela mostra estado vazio.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleção PocketBase `financial_daycoval_config` (migração 0394, com seed da GR INDÚSTRIA DE ALIMENTOS S/A);\n- Dados do convênio fornecidos oficialmente pelo Banco Daycoval (código 707) — e-mail/manual do banco;\n- Serviço de dados: `@/services/daycoval` (getDaycovalConfig, saveDaycovalConfig).',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Alimenta a tela Remessa Daycoval (/admin/financeiro/daycoval-remessa) com todos os parâmetros usados na geração CNAB400 (src/lib/cnab/daycoval400.ts) e dos boletos (src/lib/cnab/boleto-daycoval.ts): agência/conta, carteira, operação, código de emissão, multa, faixa e contador de Nosso Número e sigla do arquivo;\n- Nenhuma chamada externa direta: a transmissão do arquivo ao banco é manual (internet banking).',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Visualização e edição: controlada por `canViewFinancial(role)` (perfis SUP, FINANCEIRO e COMERCIAL).',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componente: `ScreenDaycovalConfig` (src/components/financial/screens/screen-daycoval-config.tsx);\n- Serviço: `@/services/daycoval`;\n- Coleção: `financial_daycoval_config`;\n- UI: Card, Input, Label, Switch, Separator, Badge, Skeleton, useToast.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Falha ao carregar a configuração: toast destrutivo "Erro ao carregar configuração", sem travar a interface;\n- Salvamento sem Convênio ou Código do Cedente: bloqueado com toast "Campos obrigatórios";\n- Falha no salvamento: mensagem real do erro exibida em toast destrutivo e spinner encerrado;\n- Empresa sem configuração: estado vazio explicativo (não é erro).',
    },
  },

  // -------------------------------------------------------------
  // 11. REMESSA DAYCOVAL
  // -------------------------------------------------------------
  '/admin/financeiro/daycoval-remessa': {
    route: '/admin/financeiro/daycoval-remessa',
    title: 'Remessa Daycoval',
    moduleGroup: 'Financeiro',
    docVersion: '2.3.0',
    lastUpdated: '2026-12-08',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Concentrar em uma única tela o fluxo completo da cobrança Banco Daycoval (707) da empresa GR INDÚSTRIA DE ALIMENTOS S/A: seleção de títulos em aberto do financeiro persistida como rascunho (Etapa 1), geração do arquivo CNAB400 com download e consumo da faixa de Nosso Número (Etapa 2, via modal) e geração dos boletos com linha digitável e código de barras (Etapa 3, via modal), incluindo exportação de TODOS os boletos da remessa em um único PDF A4 (um boleto por página, BOLETOS_DAY{DDMM}{S}.PDF) para conferência e envio ao banco junto com o arquivo TXT.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Cabeçalho com badge "Etapa 1 — seleção (geração CNAB400 na Etapa 2)" e resumo do cedente (código, convênio e carteira da config);\n- Filtro textual por cliente / título / documento e botão "Selecionar todos (filtrados)" / "Desmarcar todos";\n- JetroTable de títulos em aberto (`financial_receivables`, excluindo recebido/pago/cancelado/liquidado) com coluna de seleção individual (checkbox com aria-label por título), Título, Documento, Cliente/Sacado, Vencimento, Valor (usa valor_atualizado com fallback valor_original) e Status;\n- Persistência do rascunho: ao clicar em "Continuar para geração", a seleção é gravada/atualizada na coleção `financial_daycoval_remessas` com status "rascunho" (empresa, banco 707, quantidade, valor total, observação de etapa) e o modal de geração é aberto; ao reabrir a tela, o rascunho salvo é restaurado automaticamente (toasts "Seleção anterior restaurada" e badge "rascunho salvo no banco");\n- Rodapé com quantidade selecionada, valor total em R$ e botões "Continuar para geração" e "Gerar remessa CNAB400";\n- Modal "Gerar remessa CNAB400 — Banco Daycoval (707)" (Etapa 2): resumo revisável (títulos, total, cedente, convênio, carteira, operação, multa) e, ao confirmar, gera o arquivo CNAB400 (header tipo 0 + detalhes tipo 1 + registros tipo 4 de NF-e + trailer tipo 9, 400 posições, ISO-8859-1), calcula o próximo sequencial do dia, consome a faixa de Nosso Número a partir do contador da config, baixa o DAY{DDMM}{S}.TXT automaticamente ao confirmar no botão "Gerar arquivo e boletos";\n- Boletos (Etapa 3): cada título gera um boleto persistido em `financial_daycoval_boletos` (nosso número com DV módulo 10, linha digitável, código de barras ITF, multa, chave NF-e) e o modal de impressão exibe o recibo do sacado no modelo Daycoval com navegação Anterior/Próximo e impressão PDF (window.print); após gerar, o rascunho local é limpo e os títulos recarregados;\n- Estado vazio explicativo (ícone de banido) para empresas sem configuração Daycoval — exclusividade da GR INDÚSTRIA DE ALIMENTOS S/A;\n- Exportação em PDF único: após gerar os boletos, o rodapé da tela exibe o botão "Exportar boletos em PDF único (N)" (com contagem) e o modal de impressão exibe "Exportar PDF único"; ambos geram UM arquivo PDF A4 com um boleto por página (mesmo modelo Daycoval do recibo: cedente GR INDÚSTRIA, agência 0001-9, conta 1520982-4, carteira 121, operação 2149404, linha digitável mono, código de barras ITF desenhado vetorialmente, vencimento, valor, Nosso Número, sacado, NF-e e multa), com nome de arquivo BOLETOS_DAY{DDMM}{S}.PDF — mesma data e sequência S da remessa; pronto para conferência e envio ao banco junto com o DAY{DDMM}{S}.TXT;',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Somente a empresa GR INDÚSTRIA DE ALIMENTOS S/A (CNPJ 33516806000196, cedente 9104321) possui convênio Daycoval: sem config, a tela exibe estado vazio e não permite operar;\n- "Continuar para geração" exige ao menos um título selecionado (toast "Nenhum título selecionado" caso contrário);\n- Chave da NF-e: `financial_receivables` NÃO tem campo próprio — a chave de 44 dígitos é extraída do texto livre de `observacoes` (regex de 44 dígitos numéricos, ex.: "Chave: 32261133…0487") no serviço getTitulosParaRemessa;\n- CNPJ do sacado: buscado pelo `client_id` do título na coleção de cadastro `partners` (campo cnpj) e levado ao CNAB400 (posições 04–17 quando emissão por filial e 202–215 do sacado);\n- Registro tipo 4 (chave da NF-e) é OBRIGATÓRIO pelo banco: título sem chave válida de 44 dígitos interrompe a geração com erro claro citando o número do título (nenhum registro parcial é gravado);\n- A remessa nasce como "rascunho" e é regravada por cima (update) nas próximas execuções, até a geração transformá-la em "gerada";\n- Cada título enviado consome um Nosso Número sequencial da faixa configurada (00001001–00001050 em homologação); a remessa gerada grava a faixa usada, o sequencial do dia e o conteúdo do arquivo em financial_daycoval_remessas;\n- O sequencial do dia (S do DAYDDMMS.TXT) é calculado consultando remessas anteriores do mesmo dia/sigla da empresa;\n- Juros de mora e protesto saem ZERADOS no arquivo (fixados pelo gerente do banco); multa de 2% e código de emissão 6 vêm da config;\n- Todas as consultas filtram pela empresa ativa (isolamento multitenant no serviço @/services/daycoval).',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O operador acessa /admin/financeiro/daycoval-remessa; a tela carrega config, rascunho salvo e títulos em aberto.\n2. Filtra, marca os títulos (individualmente ou "Selecionar todos (filtrados)") e confere o total no rodapé.\n3. "Continuar para geração" grava o rascunho em financial_daycoval_remessas e abre o modal de geração.\n4. No modal, confirma "Gerar arquivo e boletos": o CNAB400 é montado, o Nosso Número é atribuído por título, os boletos são persistidos, o arquivo DAYDDMMS.TXT é baixado e a remessa passa a status "gerada" com faixa/sequencial/arquivo gravados.\n5. O modal de impressão abre com os boletos gerados: navega entre títulos, imprime o recibo do sacado (PDF via Ctrl+P) ou clica em "Exportar PDF único" para baixar os N boletos em um único arquivo.\n6. Alternativamente, na própria tela o botão "Exportar boletos em PDF único (N)" regera o mesmo arquivo sem reabrir o modal.\n7. O arquivo DAY{DDMM}{S}.TXT e o BOLETOS_DAY{DDMM}{S}.PDF são conferidos e transmitidos manualmente ao banco pelo internet banking.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `financial_receivables` (títulos em aberto — chave da NF-e extraída do texto de observacoes; CNPJ do sacado resolvido via client_id), `partners` (cadastro de clientes: cnpj), `financial_daycoval_remessas` (rascunho/gerada), `financial_daycoval_boletos` (boletos emitidos, com chave_nfe e cnpj_sacado) e `financial_daycoval_config` (parâmetros do convênio);\n- Geradores front-end: `src/lib/cnab/daycoval400.ts` (generateDaycovalCnab400, modulo10), `src/lib/cnab/boleto-daycoval.ts` (buildBoletoDaycoval, itfSvg) e `src/lib/cnab/boleto-daycoval-pdf.ts` (exportarBoletosDiaPdf — PDF único A4 gerado nativamente, sem bibliotecas externas: fonte Helvetica/Courier padrão do PDF, barras ITF como retângulos vetoriais, conteúdo comprimido com FlateDecode quando o navegador suporta; e sequenciaFromArquivoNome);\n- Serviço de dados: `@/services/daycoval` (getTitulosParaRemessa enriquece cada título com chave_nfe e cnpj_sacado).',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Contas a Receber (`financial_receivables`) como fonte dos títulos;\n- Configuração Daycoval (/admin/financeiro/daycoval-configuracao) fornece os parâmetros;\n- Componentes: `DaycovalGerarDialog` e `DaycovalBoletosImpressao` (src/components/financial/daycoval/);\n- Sem chamadas externas: download do arquivo e impressão ocorrem no navegador.',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Visualização e operação: controlada por `canViewFinancial(role)` (perfis SUP, FINANCEIRO e COMERCIAL).',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componente: `ScreenDaycovalRemessaTitulos` (src/components/financial/screens/screen-daycoval-remessa-titulos.tsx);\n- Modais: `DaycovalGerarDialog` (Etapa 2, com tradução de erros via translatePbMessage) e `DaycovalBoletosImpressao` (Etapa 3);\n- Libs: `@/lib/cnab/daycoval400`, `@/lib/cnab/boleto-daycoval` e `@/lib/cnab/boleto-daycoval-pdf`;\n- Coleções: `financial_receivables`, `partners` (CNPJ do sacado), `financial_daycoval_remessas`, `financial_daycoval_boletos`, `financial_daycoval_config`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- "Continuar para geração" sem título marcado: toast destrutivo "Nenhum título selecionado";\n- Título sem chave de NF-e válida (44 dígitos) nas observações: geração interrompida ANTES de gravar qualquer registro, com toast citando o número do título ("Título X: chave de acesso da NF-e ausente ou inválida…");\n- Faixa de Nosso Número esgotada: geração abortada com erro explicando a necessidade de nova faixa junto ao banco;\n- Falha na geração: a mensagem é TRADUZIDA via translatePbMessage (src/lib/pocketbase/translate.ts) e detalhada campo a campo quando o PocketBase devolve erros de validação (err.data.response) em toast destrutivo no modal; o erro original também vai ao console; spinner encerrado e rascunho preservado;\n- Persistência dos boletos é best-effort: se falhar, o arquivo CNAB400 já está pronto e o fluxo segue (nesse caso o botão de PDF único não aparece na tela até nova geração);\n- Exportação de PDF sem boletos: exportarBoletosDiaPdf recusa lista vazia ("Nenhum boleto para exportar"), exibido em toast destrutivo;\n- Empresa sem configuração Daycoval: estado vazio explicativo (não é erro).',
    },
  },

  // -------------------------------------------------------------
  // 14. CONFIGURAÇÃO SANTANDER
  // -------------------------------------------------------------
  '/admin/financeiro/santander-configuracao': {
    route: '/admin/financeiro/santander-configuracao',
    title: 'Configuração Santander',
    moduleGroup: 'Financeiro',
    docVersion: '1.0.0',
    lastUpdated: '2026-12-11',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Parametrizar por empresa o convênio de cobrança do Banco Santander (Brasil) S.A. (código FEBRABAN 033) usado na geração da remessa CNAB400 e dos boletos de cobrança (Etapa 2). O convênio foi implantado exclusivamente para a empresa GR INDÚSTRIA DE ALIMENTOS S/A (CNPJ 33516806000196 — agência 3036, conta 130070111, cedente 0661363, código de transmissão CNAB 400 "400 30360066136301300701", complemento 400 "11", carteira 5); demais empresas do ERP não possuem Santander e veem estado vazio explicativo.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Card "Convênio e Cedente": Cedente/Convênio (0661363), Código de Transmissão CNAB 400 (400 30360066136301300701), Complemento 400 (11), Carteira (5 — Rápida com Registro), Carteira alternativa (1 — Eletrônica, o banco emite), Agência (3036), Dígito da Agência, Conta Corrente (130070111), Dígito da Conta e Código de Emissão do Boleto (padrão 101 — o cedente emite, linha digitável 101);\n- Card "Nosso Número e Arquivo de Remessa": faixa de Nosso Número (inicial, final e contador atual consumido na geração da Etapa 2) e Sigla do arquivo (padrão "SAN" — nome final no formato {sigla}DDMM{S}.TXT, ex.: SAN18111.TXT);\n- Card "Regras dos títulos": Multa padrão (%) e Observações com o resumo do onboarding do banco;\n- Chave "Convênio ativo": habilita/desabilita a remessa Santander desta empresa;\n- Botão "Salvar configuração" no cabeçalho, com spinner de salvamento;\n- Nota institucional fixa lembrando o isolamento multitenant e a transmissão dos arquivos pelo Internet Banking Santander com validação via Auto Teste no IBPJ;\n- Estado vazio (borda tracejada, ícone de cadeado) quando a empresa ativa ainda não possui configuração salva.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- A configuração é ÚNICA por empresa (1 registro por empresa em financial_santander_config, índice único no campo empresa): somente a GR INDÚSTRIA DE ALIMENTOS S/A (CNPJ 33516806000196) possui convênio Santander (cedente 0661363);\n- O seed de produção já vem gravado pela migração 0404; a tela edita o registro existente (update) e só cria novo quando não há config para a empresa ativa;\n- Validação impeditiva de salvamento: Cedente/Convênio e Código de Transmissão são obrigatórios (toast "Campos obrigatórios" se ausentes);\n- Código de emissão de boleto default 101 e multa default 0 quando o campo chega vazio/inválido (Number(form) || default);\n- Carteira 5 (Rápida com Registro — o cedente emite o boleto, linha digitável 101) é a ativa; carteira 1 (Eletrônica — o banco emite) é alternativa registrada na config;\n- Isolamento multitenant: todas as consultas são filtradas pela empresa ativa (mergeTenantFilter/withTenantData no serviço @/services/santander) — nenhuma outra empresa vê nem herda a configuração.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O gestor financeiro acessa a rota /admin/financeiro/santander-configuracao.\n2. A tela carrega a configuração existente da empresa ativa via getSantanderConfig() (skeletons durante a carga).\n3. Confere/ajusta os parâmetros nos três cards (convênio/cedente, Nosso Número e arquivo, regras dos títulos).\n4. Clica em "Salvar configuração": o serviço faz update quando o registro já existe ou create com dados do tenant (banco 033 + nome) quando é a primeira gravação.\n5. A configuração vigente alimenta a geração de remessa CNAB400 Santander, que entra na Etapa 2 da integração.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleção PocketBase `financial_santander_config` (migração 0404, com seed da GR INDÚSTRIA DE ALIMENTOS S/A);\n- Dados do convênio fornecidos oficialmente pelo Banco Santander (código 033) — e-mail de onboarding do banco (Ambiente ATIVO);\n- Serviço de dados: `@/services/santander` (getSantanderConfig, saveSantanderConfig).',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Alimenta a geração da remessa CNAB400 Santander (Etapa 2) e o Histórico de Remessas Santander (/admin/financeiro/santander-historico) com agência/conta, cedente, código de transmissão, complemento, carteira, multa, faixa de Nosso Número e sigla do arquivo;\n- Nenhuma chamada externa direta: a transmissão do arquivo ao banco é manual (Internet Banking Santander, com Auto Teste no IBPJ).',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Visualização e edição: controlada por `canViewFinancial(role)` (perfis SUP, FINANCEIRO e COMERCIAL) + restrição por empresa (empresasOnly = [GR_INDUSTRIA_EMPRESA_ID] no item do menu).',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componente: `ScreenSantanderConfig` (src/components/financial/screens/screen-santander-config.tsx);\n- Serviço: `@/services/santander`;\n- Coleção: `financial_santander_config`;\n- UI: Card, Input, Label, Switch, Separator, Skeleton, useToast.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Falha ao carregar a configuração: toast destrutivo "Erro ao carregar configuração", sem travar a interface;\n- Salvamento sem Cedente/Convênio ou Código de Transmissão: bloqueado com toast "Campos obrigatórios";\n- Falha no salvamento: mensagem real do erro exibida em toast destrutivo e spinner encerrado;\n- Empresa sem configuração: estado vazio explicativo (não é erro).',
    },
  },

  // -------------------------------------------------------------
  // 15. HISTÓRICO DE REMESSAS SANTANDER
  // -------------------------------------------------------------
  '/admin/financeiro/santander-historico': {
    route: '/admin/financeiro/santander-historico',
    title: 'Histórico de Remessas Santander',
    moduleGroup: 'Financeiro',
    docVersion: '1.2.0',
    lastUpdated: '2026-12-12',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Listar, para a empresa ativa, todas as remessas de boletos Banco Santander (033) já geradas e canceladas — com data de geração, nome do arquivo TXT (ex.: SAN18111.TXT), sequência do dia, quantidade de títulos, valor total, status, auditoria do cancelamento (data, autor e motivo) e rastro da transmissão ao banco. Permite, nas remessas canceladas que JÁ FORAM TRANSMITIDAS, gerar e baixar o ARQUIVO CNAB 400 DE BAIXA (código de ocorrência 02), que comanda ao Santander a baixa dos títulos. Exclusivo da GR INDÚSTRIA DE ALIMENTOS S/A (CNPJ 33516806000196, cedente 0661363), única empresa com convênio Santander no ERP.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- JetroTable de remessas (status "gerada" e "cancelada" da empresa ativa, da mais recente para a mais antiga) com colunas: Data de geração, Arquivo (fonte mono), Sequência, Títulos, Valor total (R$), Status (badge "Transmitida" quando há rastro, "Cancelada" em vermelho quando cancelada) e Cancelamento (data · autor · motivo + indicação de se o arquivo foi ou não transmitido);\n- Filtro textual por nome de arquivo ou sequência;\n- Badge de cedente/convênio no cabeçalho (dados da config);\n- Botão "Transmitida" (linha de remessa não cancelada e ainda sem rastro): registra manualmente que o arquivo foi transmitido no Internet Banking — grava transmitida_em/transmitida_por (migração 0410);\n- Botão Cancelar (linha de remessa não cancelada): abre AlertDialog de confirmação com Switch "O arquivo desta remessa já foi transmitido ao banco?" e campo obrigatório "Motivo do cancelamento"; confirmado, chama marcarRemessaTransmitidaSantander (quando marcado) e cancelarRemessaSantander, e recarrega a lista;\n- Remessa cancelada: arquivo exibido com tachado, badge vermelho "Cancelada" e botões TXT/PDF desabilitados (ícone de bloqueio) — não há re-download de TXT nem re-exportação de PDF;\n- Remessa cancelada TRANSMITIDA: botão "Baixa" gera e baixa o arquivo CNAB 400 de baixa (ocorrência 02) — header tipo 0 igual à remessa, registro tipo 1 por boleto cancelado com o NOSSO NÚMERO GRAVADO (não recalculado), valor, vencimento e nº de controle, trailer tipo 9 com contagem e valor total; arquivo SAN{DDMM}{S}B-BAIXA.TXT baixado como ISO-8859-1, e o rastro da baixa (nome, sequência, data, autor, quantidade e valor) fica gravado na remessa;\n- Remessa cancelada NÃO transmitida: em vez do botão, o aviso "Sem baixa a fazer" — os títulos nunca chegaram ao banco, então não há o que baixar;\n- Expansão da linha mostra os títulos da remessa (número, cliente, vencimento e valor), mesmo em remessas canceladas, e o rastro do arquivo de baixa quando já gerado;\n- Rodapé com contagem de remessas (incluindo canceladas) e resumo da carteira (5 Rápida com Registro / alternativa 1 Eletrônica) e da transmissão manual;\n- Estado vazio explicativo com ícone de banido quando a empresa ativa não possui configuração Santander, coerente com o gating por empresa.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Remessas com status "gerada" e "cancelada" aparecem no histórico (rascunhos não aparecem); todas as consultas filtram pela empresa ativa (mergeTenantFilter no serviço @/services/santander);\n- CANCELAMENTO É LÓGICO: nunca apaga registro — grava status "cancelada" + cancelada_em (ISO), cancelada_por (nome do usuário logado) e cancelamento_motivo em `financial_santander_remessas` (migração 0409), e marca os boletos da remessa como "cancelado" em `financial_santander_boletos`;\n- TRANSMISSÃO É REGISTRADA MANUALMENTE: o ERP não envia o arquivo ao banco — o operador marca "Transmitida" (ou o switch do cancelamento) após subir o TXT no Internet Banking, gravando transmitida_em/transmitida_por (migração 0410); sem esse rastro, o cancelamento trata a remessa como nunca transmitida;\n- REGRA DA BAIXA: remessa cancelada + transmitida → o botão "Baixa" fica disponível e gera o CNAB 400 de ocorrência 02; remessa cancelada + nunca transmitida → os boletos NÃO existem no banco, o arquivo de baixa não se aplica e aparece o aviso "Sem baixa a fazer";\n- O arquivo de baixa usa os dados GRAVADOS dos boletos (Nosso Número, DV, valor atualizado, vencimento, nº do título) — nada é recalculado; registro tipo 4 (NF-e) NÃO é gerado na baixa; o rastro da baixa (baixa_arquivo_nome, baixa_sequencia_dia, baixa_gerada_em, baixa_gerada_por, baixa_quantidade, baixa_valor_total — migração 0410) fica na remessa;\n- Remessa cancelada NÃO permite gerar TXT nem PDF novamente (botões bloqueados com toast explicativo se acionados); o título de remessa cancelada volta a ficar disponível na tela de Remessa Santander;\n- O item de menu e a rota são restritos à GR INDÚSTRIA DE ALIMENTOS S/A via empresasOnly (GR_INDUSTRIA_EMPRESA_ID), como nas demais telas Daycoval;',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O operador acessa /admin/financeiro/santander-historico; a tela carrega em paralelo a config Santander e as remessas geradas/canceladas da empresa (skeletons durante a carga).\n2. Localiza a remessa desejada pelo filtro de arquivo/sequência ou pela listagem.\n3. Após subir o TXT no Internet Banking, clica em "Transmitida" para registrar a transmissão (rastro para a regra da baixa).\n4. Para cancelar: clica em Cancelar, responde no switch se o arquivo já foi transmitido, preenche o motivo e confirma — a remessa fica com badge Cancelada + coluna de cancelamento preenchida e os botões TXT/PDF bloqueados.\n5. Se a remessa cancelada tinha sido transmitida: clica em "Baixa" — o ERP monta o CNAB 400 de ocorrência 02 com o Nosso Número gravado de cada boleto cancelado e baixa o SAN{DDMM}{S}B-BAIXA.TXT, que o operador envia ao Santander para baixar os títulos na carteira.\n6. Se a remessa cancelada nunca foi transmitida: o ERP mostra "Sem baixa a fazer" — os títulos simplesmente voltam à tela de Remessa Santander para nova geração.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `financial_santander_remessas` (remessas status "gerada"/"cancelada", migração 0409 com os campos de cancelamento e migração 0410 com transmitida_em/transmitida_por e o rastro da baixa) e `financial_santander_config` (badge do cedente/convênio);\n- `financial_santander_boletos` (Nosso Número/DV/valor/vencimento de cada boleto cancelado — insumo do arquivo de baixa);\n- Serviço: `@/services/santander` (getRemessasGeradasSantander, getSantanderConfig, cancelarRemessaSantander, marcarRemessaTransmitidaSantander, getBoletosParaBaixaSantander, gerarArquivoBaixaSantander, getBoletosGeradosSantander);\n- Gerador: `src/lib/cnab/santander400-baixa.ts` (generateSantanderCnab400Baixa — arquivo de ocorrência 02).',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Configuração Santander (/admin/financeiro/santander-configuracao): parâmetros exibidos no cabeçalho e origem da geração (Etapa 2);\n- Remessa Santander (/admin/financeiro/santander-remessa): origem das remessas listadas; destino dos títulos devolvidos pelo cancelamento;\n- Sem chamadas externas: download de TXT/PDF/de baixa ocorre no navegador; a transmissão da remessa e do arquivo de baixa segue manual (Internet Banking Santander).',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Visualização: controlada por `canViewFinancial(role)` (perfis SUP, FINANCEIRO e COMERCIAL) + restrição por empresa (empresasOnly = [GR_INDUSTRIA_EMPRESA_ID] no item do menu).',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componente: `ScreenSantanderHistorico` (src/components/financial/screens/screen-santander-historico.tsx), renderizado pela página Financeiro (screen="santander-historico");\n- Serviço: `@/services/santander`;\n- Coleções: `financial_santander_remessas`, `financial_santander_config`;\n- UI: Card, Input, Label, Badge, Skeleton, JetroTable e useToast.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Falha ao carregar config/remessas: toast destrutivo "Erro ao carregar", com os dados já obtidos mantidos;\n- Cancelamento sem motivo preenchido: o botão de confirmar permanece desabilitado até o motivo ter conteúdo;\n- Baixa sem boleto com Nosso Número gravado, ou remessa cancelada nunca transmitida: erro/toast explicativo ("não existe no banco / baixa não se aplica") e o arquivo não é gerado;\n- Empresa sem configuração Santander: estado vazio explicativo (não é erro), orientando que o histórico é exclusivo da GR INDÚSTRIA.',
    },
  },

  // -------------------------------------------------------------
  // 16. REMESSA SANTANDER
  // -------------------------------------------------------------
  '/admin/financeiro/santander-remessa': {
    route: '/admin/financeiro/santander-remessa',
    title: 'Remessa Santander',
    moduleGroup: 'Financeiro',
    docVersion: '1.2.0',
    lastUpdated: '2026-12-13',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Concentrar em uma única tela o fluxo completo da cobrança Banco Santander (Brasil) S.A. (033) da empresa GR INDÚSTRIA DE ALIMENTOS S/A: seleção de títulos em aberto, geração do arquivo CNAB400 com download do SAN{DDMM}{S}.TXT e consumo da faixa de Nosso Número, geração e gravação dos boletos (linha digitável + código de barras) na coleção financial_santander_boletos e exportação de TODOS os boletos em um único PDF A4 (um boleto por página) para conferência e envio ao banco junto com o arquivo TXT.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Cabeçalho com resumo do cedente (código, convênio/código de transmissão, carteira 5 e sigla SAN) a partir da config Santander;\n- Filtro textual por cliente / título / documento e botões "Selecionar todos (filtrados)" / "Desmarcar todos";\n- JetroTable de títulos em aberto (`financial_receivables`, excluindo recebido/pago/cancelado/liquidado) com coluna de seleção individual (checkbox com aria-label por título), Título, Documento, Cliente/Sacado, Vencimento, Valor e Status;\n- Modal "Gerar remessa CNAB400 — Banco Santander (033)": resumo revisável (títulos, valor total, cedente, convênio, carteira, multa) e, ao confirmar "Gerar arquivo e boletos": gera o CNAB400 (header tipo 0 + detalhes tipo 1 + registros tipo 4 de NF-e + trailer tipo 9, 400 posições, ISO-8859-1), calcula o sequencial do dia, consome a faixa de Nosso Número a partir do contador da config, grava os boletos em `financial_santander_boletos`, regrava a remessa em `financial_santander_remessas` com status "gerada" (faixa, sequencial e conteúdo do arquivo) e baixa o SAN{DDMM}{S}.TXT automaticamente;\n- Modal de impressão com o recibo do sacado de cada boleto (navegação Anterior/Próximo, impressão via window.print) e botão "Exportar PDF único" (BOLETOS_SAN{DDMM}{S}.PDF — um boleto por página, PDF gerado nativamente com barras ITF vetoriais);\n- Rodapé com quantidade selecionada, valor total em R$ e botões "Continuar para geração" e "Exportar boletos em PDF único (N)";\n- Estado vazio explicativo (ícone de banido) para empresas sem configuração Santander.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Somente a empresa GR INDÚSTRIA DE ALIMENTOS S/A (CNPJ 33516806000196, cedente 0661363) possui convênio Santander: sem config, a tela exibe estado vazio e não permite operar;\n- "Continuar para geração" exige ao menos um título selecionado (toast "Nenhum título selecionado");\n- Chave da NF-e: extraída do texto livre de `observacoes` do título (regex de 44 dígitos) no serviço getTitulosParaRemessaSantander; registro tipo 4 é obrigatório pelo banco — título sem chave válida interrompe a geração ANTES de gravar qualquer registro;\n- CNPJ do sacado resolvido pelo `client_id` do título na coleção `partners`;\n- Cada título consome um Nosso Número sequencial da faixa configurada; o gerador calcula o DV do Nosso Número (módulo 11) e o dígito do código de transmissão;\n- Código de barras (44 posições): "033" + moeda "9" + DV geral (módulo 11, pesos 2–9, resto 0/10/11 → DV 1) + fator de vencimento (dias desde 03/07/2000) + valor (10 dígitos) + campo livre "9" + cedente 7 dígitos + Nosso Número 12 dígitos + DV do NN (mód 11, >9 → 0) + IOS "0" + carteira "101";\n- Linha digitável: 3 blocos de 5+5+5+6+6 posições com DV módulo 10 nos três primeiros campos + DV geral + fator + valor;\n- Nome do arquivo: {sigla}DDMM{S}.TXT com sigla "SAN" e sequencial do dia calculado pelas remessas anteriores do mesmo dia/sigla da empresa;\n- Persistência dos boletos é best-effort: se falhar, o TXT já está pronto e o fluxo segue (o PDF único só aparece após os boletos estarem gravados);\n- EXCLUSÃO DA SELEÇÃO: getTitulosParaRemessaSantander lista apenas títulos SEM boleto em remessa ATIVA (status "gerada"/"transmitida") — o mesmo título não pode ser cobrado duas vezes; títulos de remessa CANCELADA voltam automaticamente à listagem para nova geração; com o RETORNO CNAB importado, o título cujo boleto foi LIQUIDADO ou BAIXADO sai definitivamente da seleção (o recebível passa a "recebido"/o boleto é encerrado) e o título cujo boleto foi REJEITADO pelo banco VOLTA à seleção para nova remessa;\n- Isolamento multitenant: todas as consultas filtram pela empresa ativa (mergeTenantFilter/withTenantData no serviço @/services/santander).',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O operador acessa /admin/financeiro/santander-remessa; a tela carrega config e títulos em aberto (skeletons durante a carga).\n2. Filtra, marca os títulos (individualmente ou "Selecionar todos (filtrados)") e confere o total no rodapé.\n3. "Continuar para geração" abre o modal de geração com o resumo.\n4. No modal, confirma "Gerar arquivo e boletos": o CNAB400 é montado, o Nosso Número é atribuído por título, os boletos são gravados em financial_santander_boletos, a remessa passa a status "gerada" com faixa/sequencial/arquivo e o SAN{DDMM}{S}.TXT é baixado.\n5. O modal de impressão abre com os boletos gerados: navega entre títulos, imprime o recibo do sacado (PDF via Ctrl+P) ou clica em "Exportar PDF único" para baixar os N boletos em um único arquivo.\n6. Alternativamente, na própria tela o botão "Exportar boletos em PDF único (N)" regera o mesmo arquivo sem reabrir o modal.\n7. O TXT e o PDF são conferidos e transmitidos manualmente ao banco pelo Internet Banking Santander (validação via Auto Teste no IBPJ).',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `financial_receivables` (títulos em aberto — chave da NF-e extraída das observacoes; CNPJ do sacado via client_id), `partners` (CNPJ do sacado), `financial_santander_remessas` (rascunho/gerada), `financial_santander_boletos` (boletos emitidos — migração 0408, com linha_digitavel, codigo_barras, chave_nfe, cnpj_sacado, nosso_numero e faixa) e `financial_santander_config` (parâmetros do convênio, migração 0404);\n- Geradores front-end: `src/lib/cnab/santander400.ts` (generateSantanderCnab400), `src/lib/cnab/boleto-santander.ts` (buildBoletoSantander, linha digitável, código de barras, DV módulo 10/11) e `src/lib/cnab/boleto-santander-pdf.ts` (exportarBoletosSanPdf — PDF único A4 gerado nativamente, sem bibliotecas externas: barras ITF como retângulos vetoriais, fonte Helvetica/Courier padrão do PDF);\n- Serviço de dados: `@/services/santander` (getTitulosParaRemessaSantander enriquece cada título com chave_nfe e cnpj_sacado e EXCLUI os títulos já inclusos em remessa ativa; gravaRemessaSantander atribui Nosso Número, grava boletos e a remessa; cancelarRemessaSantander devolve os títulos à seleção; calcularNomeArquivoSantander).',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Contas a Receber (`financial_receivables`) como fonte dos títulos;\n- Configuração Santander (/admin/financeiro/santander-configuracao) fornece os parâmetros;\n- Histórico de Remessas Santander (/admin/financeiro/santander-historico) lista as remessas gravadas;\n- Componente: `SantanderGerarDialog` (src/components/financial/santander/);\n- Sem chamadas externas: download do arquivo e impressão ocorrem no navegador; transmissão ao banco é manual.',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Visualização e operação: controlada por `canViewFinancial(role)` (perfis SUP, FINANCEIRO e COMERCIAL) + restrição por empresa (empresasOnly = [GR_INDUSTRIA_EMPRESA_ID] no item do menu).',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componente: `ScreenSantanderRemessaTitulos` (src/components/financial/screens/screen-santander-remessa-titulos.tsx), renderizado pela página Financeiro (screen="santander-remessa");\n- Modal: `SantanderGerarDialog` (com tradução de erros via translatePbMessage);\n- Libs: `@/lib/cnab/santander400`, `@/lib/cnab/boleto-santander` e `@/lib/cnab/boleto-santander-pdf`;\n- Coleções: `financial_receivables`, `partners`, `financial_santander_remessas`, `financial_santander_boletos`, `financial_santander_config`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- "Continuar para geração" sem título marcado: toast destrutivo "Nenhum título selecionado";\n- Título sem chave de NF-e válida (44 dígitos): geração interrompida ANTES de gravar qualquer registro, com toast citando o número do título;\n- Faixa de Nosso Número esgotada: geração abortada com erro explicando a necessidade de nova faixa junto ao banco;\n- Falha na geração: mensagem traduzida via translatePbMessage e detalhada campo a campo em toast destrutivo no modal; o erro original também vai ao console; spinner encerrado;\n- Persistência dos boletos best-effort: se falhar, o arquivo CNAB400 já está pronto e o fluxo segue;\n- Exportação de PDF sem boletos: exportarBoletosSanPdf recusa lista vazia ("Nenhum boleto para exportar"), exibido em toast destrutivo;\n- Empresa sem configuração Santander: estado vazio explicativo (não é erro).',
    },
  },

  // -------------------------------------------------------------
  // 17. RETORNO SANTANDER
  // -------------------------------------------------------------
  '/admin/financeiro/santander-retorno': {
    route: '/admin/financeiro/santander-retorno',
    title: 'Retorno Santander',
    moduleGroup: 'Financeiro',
    docVersion: '1.0.0',
    lastUpdated: '2026-12-13',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Importar o arquivo de RETORNO CNAB400 do Banco Santander (Brasil) S.A. (033) da empresa GR INDÚSTRIA DE ALIMENTOS S/A: ler o header (código de transmissão) e os registros de detalhe (tipo 1), mostrar um RESUMO conferível por ocorrência antes de aplicar, casar cada ocorrência pelo Nosso Número GRAVADO na remessa (pad 8, sem recalcular DV) e aplicar os efeitos nos boletos (financial_santander_boletos) e nos recebíveis vinculados (financial_receivables) — liquidação (boleto liquidado + baixa do recebível), baixa/devolução (boleto baixado) e rejeição (boleto rejeitado, com o título voltando à seleção de remessa).',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Cabeçalho com badge do convênio (agência · cedente · conta) a partir da config Santander da empresa ativa;\n- Upload do arquivo de retorno (.TXT/.RET) lido em ISO-8859-1 (padrão CNAB);\n- Conferência do header: código de transmissão extraído (pos. 25–46), banco (77–79) e data de geração; aviso de divergência (âmbar) quando o código do arquivo difere do configurado para a empresa; confirmação verde quando confere;\n- Alerta de idempotência: arquivo já importado (mesmo hash SHA-256 ou mesmo nome) exibe aviso e BLOQUEIA o botão de confirmação — sem baixa duplicada;\n- Resumo do retorno em 6 indicadores: registros processados, liquidações, baixas, rejeições, não conciliados e valor a liquidar;\n- Preview dos títulos casados pelo Nosso Número gravado: Nosso Número, cliente, ocorrência (badge da classe + código bruto), valor e data (crédito/ocorrência);\n- Lista de rejeições e ocorrências informativas com motivo traduzido pela tabela 033 (código desconhecido = informativo, nunca altera o título);\n- Botão "Confirmar e aplicar retorno" com spinner, e reset do formulário após aplicar;\n- Histórico de importações em JetroTable (importado em, arquivo, código de transmissão, registros, liquidados, baixas, rejeições, não conciliados, valor liquidado, importado por) com filtro textual por arquivo/hash;\n- Rodapé com as regras do casamento (pos. 63–70, classes de ocorrência e idempotência por hash);\n- Estado vazio explicativo (ícone de banido) quando a empresa ativa não possui configuração Santander.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Somente a empresa GR INDÚSTRIA DE ALIMENTOS S/A (CNPJ 33516806000196, cedente 0661363, código de transmissão "400 30360066136301300701") possui convênio Santander: sem config, a tela exibe estado vazio e não permite operar;\n- Casamento EXCLUSIVAMENTE pelo Nosso Número GRAVADO no boleto da remessa (pos. 63–70 do detalhe, pad 8, sem recalcular DV) dentro dos boletos da empresa ativa;\n- Classes de ocorrência (tabela 033): códigos 06/07/08/16/17 liquidam; 09/10 baixam; códigos de rejeição marcam o boleto como rejeitado (rejeicao_motivo/rejeitado_em) e o título VOLTA à seleção de remessa; código desconhecido é apenas informativo e nunca altera o título;\n- Liquidação: boleto status "liquidado" com data_liquidacao/valor_pago/liquidado_em E baixa no recebível vinculado (status "recebido", valor_recebido, data_recebimento, forma_recebimento "Boleto Santander") — mesmo fluxo do Retorno Daycoval;\n- Baixa 09/10: boleto status "baixado" com baixado_em;\n- IDEMPOTÊNCIA: o hash SHA-256 do conteúdo do arquivo é comparado com financial_santander_retornos antes de confirmar; arquivo já importado bloqueia a confirmação (sem duplicar baixa);\n- Header conferido contra o codigo_transmissao da config (aviso de divergência, mas confirmação não bloqueada — cabe ao operador decidir);\n- Import com auditoria: grava arquivo_nome, arquivo_hash, código de transmissão do header, contadores por ocorrência, valor liquidado, resultado json e importado_por em financial_santander_retornos (migração 0411);\n- Isolamento multitenant: todas as consultas filtram pela empresa ativa (withTenantData no serviço @/services/santander-retorno).',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O operador acessa /admin/financeiro/santander-retorno; a tela carrega a config Santander e o histórico de retornos da empresa (skeletons durante a carga).\n2. Anexa o arquivo de retorno baixado do Internet Banking Santander; o ERP lê em ISO-8859-1, calcula o hash e faz o parse (header + detalhes tipo 1).\n3. Confere o resumo: indicadores por ocorrência, títulos casados (Nosso Número, cliente, valor, data) e rejeições/informativos com motivo traduzido.\n4. Confirma "Confirmar e aplicar retorno": boletos liquidados/baixados/rejeitados são atualizados, os recebíveis vinculados recebem a baixa e o import é gravado com auditoria em financial_santander_retornos.\n5. Reimportar o MESMO arquivo é bloqueado pelo hash (idempotência) — a tela mostra quando e quem importou.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `financial_santander_retornos` (imports de retorno — migração 0411), `financial_santander_boletos` (boletos com data_liquidacao/valor_pago/liquidado_em/baixado_em/rejeitado_em/rejeicao_motivo/retorno_arquivo_hash — migração 0411), `financial_santander_config` (badge do convênio e conferência do header), `financial_receivables` (baixa dos recebíveis);\n- Parser: `src/lib/cnab/santander-retorno.ts` (parseSantanderRetorno, hashArquivoRetornoSantander — tolerante, nunca lança) e `src/lib/cnab/santander-retorno-codigos.ts` (tabela de ocorrências 033);\n- Serviço: `@/services/santander-retorno` (findRetornoJaImportado, getRetornosImportados, getBoletosParaRetornoSantander, processarRetornoSantander, resumirRetornoSantander).',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Remessa Santander (/admin/financeiro/santander-remessa): origem dos boletos casados; títulos rejeitados/baixados voltam à seleção;\n- Histórico de Remessas Santander (/admin/financeiro/santander-historico): remessas de origem dos boletos;\n- Configuração Santander (/admin/financeiro/santander-configuracao): fornece o código de transmissão usado na conferência do header;\n- Contas a Receber e Cobrança (/admin/financeiro/contas-a-receber-cobranca): recebíveis que recebem a baixa pela liquidação;\n- Sem chamadas externas: o upload do arquivo de retorno ao banco segue manual (Internet Banking Santander).',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Visualização e operação: controladas por `canViewFinancial(role)` (perfis SUP, ADMIN, FINANCEIRO e DIRETORIA);\n- Item de menu e rota restritos à GR INDÚSTRIA DE ALIMENTOS S/A via empresasOnly (GR_INDUSTRIA_EMPRESA_ID), como nas demais telas Santander.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componente: `ScreenSantanderRetorno` (src/components/financial/screens/screen-santander-retorno.tsx), renderizado pela página Financeiro (screen="santander-retorno");\n- Serviço: `@/services/santander-retorno`;\n- Parser: `@/lib/cnab/santander-retorno`;\n- Coleções: `financial_santander_retornos`, `financial_santander_boletos`, `financial_santander_config`, `financial_receivables`;\n- UI: Card, Input, Label, Badge, Skeleton, JetroTable e useToast.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Arquivo vazio, header fora do tipo 0 ou sem detalhe tipo 1: parse devolve erro descritivo (nunca lança) exibido em toast destrutivo;\n- Arquivo já importado (mesmo hash ou nome): aviso explicativo e botão de confirmação BLOQUEADO;\n- Código de transmissão do header divergente da config: aviso âmbar antes de confirmar (o operador decide);\n- Falha ao carregar config/histórico: toast destrutivo "Erro ao carregar";\n- Título não conciliado (Nosso Número sem boleto na empresa): contado no resumo como "não conciliado" e registrado no resultado json, sem interromper os demais;\n- Empresa sem configuração Santander: estado vazio explicativo (não é erro), orientando que o retorno é exclusivo da GR INDÚSTRIA.',
    },
  },

  // -------------------------------------------------------------
  // 18. DASHBOARD BOLETOS
  // -------------------------------------------------------------
  '/admin/financeiro/dashboard-boletos': {
    route: '/admin/financeiro/dashboard-boletos',
    title: 'Dashboard Boletos',
    moduleGroup: 'Financeiro',
    docVersion: '1.2.0',
    lastUpdated: '2026-12-13',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Dar ao gestor financeiro uma visão executiva, SOMENTE-LEITURA, dos boletos de cobrança de todos os bancos com convênio ativo (Daycoval 707 e Santander 033, preparado para o próximo banco BTG), agrupando-os por status (gerados, liquidados, baixados, rejeitados, cancelados e outros) com quantidade, valor em aberto e valor liquidado por banco e consolidado entre bancos. Os filtros de EMPRESA e PERÍODO são globais; o filtro de STATUS é INDEPENDENTE POR BANCO — cada card tem o seu próprio seletor e afeta apenas o próprio banco.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Card por banco (Daycoval e Santander) com código do banco, quantidade total de boletos, valor em aberto, valor liquidado e barras de distribuição por status (largura proporcional à quantidade, cores por grupo: liquidado verde, rejeitado vermelho, baixado/cancelado âmbar, demais cor primária);\n- Card "Consolidado — todos os bancos" somando quantidade, valor em aberto, valor liquidado e barras por status de TODOS os bancos;\n- Filtro de EMPRESA alimentado pelas próprias empresas presentes nos boletos carregados (opção "Todas (que tenho acesso)");\n- Filtro de PERÍODO com escolha do campo de data (vencimento ou emissão) e intervalo De/Até, aplicado no cliente sobre os boletos já carregados;\n- Filtro de STATUS INDEPENDENTE POR BANCO: cada card de banco tem o seu próprio Select (id acessível `dash-boletos-status-{banco}`, Label "Status — filtro deste banco"), com as mesmas opções ("Todos os status" — padrão —, Gerados / pendentes, Liquidados, Baixados, Rejeitados, Cancelados e Outros status) e aplicado NO CLIENTE pelo mesmo agrupamento dos cards: ao escolher um status em um banco, APENAS os números daquele banco (cards de status, valores em aberto/liquidado e barras) passam a considerar apenas boletos daquele grupo — os demais bancos seguem com a visão completa; "Todos os status" restaura a visão completa daquele banco;\n- Consolidado geral sempre com a visão COMPLETA (soma de todos os status de todos os bancos, respeitando empresa e período) — o filtro de status por banco não o afeta;\n- Cada card de banco é clicável e navega para o Histórico de Remessas do respectivo banco (Daycoval → /admin/financeiro/daycoval-historico; Santander → /admin/financeiro/santander-historico), com aria-label e anel de foco;\n- Botão "Atualizar" para recarregar as coleções de boletos;\n- Estado de carregamento com skeletons e estado de erro com card explicativo.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Tela somente-leitura: NÃO emite, NÃO cancela e NÃO liquida boleto — a operação continua nas telas de remessa/retorno de cada banco;\n- Agrupamento de status: status brutos das coleções são normalizados em 6 grupos (gerado/pendentes: emitido, pendente, gerada, rascunho, em_aberto, aberto; liquidado: pago, recebido, liquidação; baixado: desistência, devolvido; rejeitado: rejeição; cancelado; e "outros" para qualquer status desconhecido);\n- "Valor em aberto" soma boletos nos grupos gerado, rejeitado e outros (ainda sem baixa no banco) — liquidado, baixado e cancelado não compõem o aberto;\n- "Valor liquidado" usa valor_pago do boleto quando existir; sem valor_pago, usa o valor nominal;\n- Isolamento multitenant: a carga de cada coleção aplica mergeTenantFilter("empresa"), garantindo que o usuário só veja boletos das empresas às quais está vinculado;\n- O filtro de empresa exibido vem exclusivamente dos boletos carregados (sem consulta extra a cadastros); o filtro de período é aplicado no cliente, comparando datas AAAA-MM-DD (boleto sem a data escolhida fica fora do período);\n- O filtro de status de cada banco combina com empresa e período (AND lógico): um boleto só entra na agregação daquele banco se atender aos três; o status é normalizado por grupoDeStatus antes da comparação, então a opção cobre também as variações brutas do banco (ex.: "pago" entra em Liquidados); o estado é um mapa por banco (Record por banco.key, ausente = "todos"), logo mudar o status de um banco não afeta os demais;\n- O consolidado ignora os filtros de status por banco por decisão de design (o filtro é "por banco"): mostra sempre a visão completa;\n- Com um status específico selecionado em um banco, a barra desse status concentra 100% dos boletos do filtro daquele banco e as demais barras ficam zeradas; o card de banco sem boletos no filtro mostra o aviso "Nenhum boleto neste filtro";\n- Banco sem coleção na base ou sem boletos no filtro aparece com card zerado e aviso "Nenhum boleto neste filtro";\n- Preparado para novos bancos: basta acrescentar a entrada no array BANCOS da tela (coleção + rota de histórico) — nada mais muda.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O gestor acessa /admin/financeiro/dashboard-boletos (item "Dashboard Boletos" no submenu Financeiro, ordem alfabética);\n2. A tela carrega em paralelo financial_daycoval_boletos e financial_santander_boletos com o filtro de empresa do usuário (mergeTenantFilter), mostrando skeletons durante a carga;\n3. Os boletos são agregados no cliente: totais por status, valor em aberto e valor liquidado por banco e consolidado;\n4. O usuário refina por empresa e período (vencimento ou emissão, De/Até) — filtros GLOBAIS aplicados a todos os bancos;\n5. DENTRO de cada card de banco o usuário escolhe um STATUS no Select próprio do banco ("Todos os status" é o padrão) — apenas o card daquele banco é recalculado (cards de status, valores em aberto/liquidado e barras); os demais bancos seguem com a visão completa;\n6. O card "Consolidado — todos os bancos" IGNORA os filtros de status por banco: mostra sempre a soma de todos os status de todos os bancos (respeitando empresa e período), pois o filtro de status é "por banco";\n7. Clicar no badge do card de banco leva ao Histórico de Remessas do banco; "Atualizar" recarrega as coleções.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase (somente leitura): `financial_daycoval_boletos` (migração 0398) e `financial_santander_boletos` (migrações 0408/0411, com valor_pago/data_liquidacao/baixado_em/rejeitado_em do retorno CNAB);\n- Campos usados: empresa, empresa_nome, valor, status, data_emissao, data_vencimento, valor_pago;\n- Helper multitenant: `mergeTenantFilter` de @/lib/multitenancy (filtro "empresa");\n- Agregação feita NO CLIENTE (sem novas coleções, sem hooks) — coleção ausente na base é tratada como banco sem boletos, sem erro.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Histórico de Remessas Daycoval (/admin/financeiro/daycoval-historico): destino do card Daycoval;\n- Histórico de Remessas Santander (/admin/financeiro/santander-historico): destino do card Santander;\n- Remessa/Retorno Daycoval e Santander: continuam sendo os pontos de emissão, transmissão, retorno e baixa dos boletos agregados aqui;\n- BTG: novo convênio entra adicionando uma entrada no array BANCOS da tela.',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Visualização: controlada por `canViewFinancial(role)` (perfis SUP, ADMIN, FINANCEIRO e DIRETORIA), tanto no item de menu quanto na rota;\n- Dados filtrados pelo vínculo de empresa do usuário (mergeTenantFilter) — não há permissão adicional por banco.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componente: `ScreenDashboardBoletos` (src/components/financial/screens/screen-dashboard-boletos.tsx), renderizado pela página Financeiro (screen="dashboard-boletos") na rota /admin/financeiro/dashboard-boletos;\n- Cliente PocketBase: default export de @/lib/pocketbase/client;\n- UI: Card, Badge, Skeleton, Input, Label, Select, Button e ícones lucide (LayoutDashboard, Landmark, ArrowRight, RefreshCw, Ban);\n- Item de menu: "Dashboard Boletos" em src/lib/admin-menu-config.ts (submenu Financeiro, ordem alfabética).',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Falha ao ler uma coleção (coleção inexistente na base, permissão): o banco correspondente aparece com lista vazia — sem travar os demais;\n- Falha na carga geral: estado de erro com card, ícone e mensagem "Não foi possível carregar os boletos.", preservando o botão Atualizar após recarregar;\n- Boletos sem data escolhida no filtro de período: excluídos do período (não distorcem os totais);\n- Valores numéricos inválidos/ausentes: tratados como 0 em brl().',
    },
  },
}
