import type { ScreenDocEntry } from './types'

export const COMMERCIAL_SCREEN_DOCS: Record<string, ScreenDocEntry> = {
  '/admin/comercial/dashboard-vendas': {
    route: '/admin/comercial/dashboard-vendas',
    title: 'Dashboard de Vendas',
    moduleGroup: 'Comercial',
    docVersion: '1.4.0',
    lastUpdated: '2026-12-19',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Visão gerencial consolidada das vendas do período: faturamento, quantidade de pedidos e ticket médio com comparativo percentual contra o período anterior equivalente, margem de lucro estimada com variação em pontos percentuais, evolução mensal do faturamento e da margem, rankings de clientes e marcas e distribuição por status do pedido — tudo reagindo aos filtros aplicados.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Filtros combinados: empresa (seletor multi-empresa exibido apenas para SUP), período (seletor de presets: Mês atual, Mês anterior, Trimestre atual, Ano atual, Últimos 12 meses — padrão — e Personalizado, que libera os inputs de data inicial e data final), cliente (texto), RCA/Representante (select alimentado por representantes), Vendedor (select alimentado pela coleção vendedores ativos — entidade distinta do RCA), marca (texto, aplicada sobre os itens do pedido) e status do pedido (select com "Todos os status" como padrão); botão "Limpar filtros" restaura o período padrão (últimos 12 meses) e zera todos os demais.\n- Cards de resumo que reagem aos filtros: Faturamento do período (soma de total_value), Pedidos (quantidade), Ticket Médio (faturamento / pedidos) e Margem de lucro (% e lucro em R$), cada um com a variação contra o período anterior de MESMA duração (faturamento/pedidos em %, margem em p.p.; alta em verde, queda em vermelho, empate em neutro; período anterior zerado ou margem indeterminada exibem "—").\n- Gráfico de evolução mensal (barras CSS próprias, sem biblioteca de gráfico, mesmo padrão do Comparativo Mensal/Relatório de FLEX): uma barra por mês presente no período filtrado, do faturamento do mês, com a margem % daquele mês exibida ao lado do rótulo ("—" quando o mês não tem nenhum pedido com custo conhecido); clicável, abre Dialog de detalhe com os pedidos daquele mês.\n- Rankings de clientes e marcas exibem a margem % do grupo ao lado do valor (calculada só com os pedidos do grupo que têm custo conhecido).\n- Gráfico de barras por cliente (top 10 do faturamento no recorte): cada cliente exibe a margem % dele ao lado do valor ("—" quando nenhum pedido do cliente tem custo conhecido); clicável, abre Dialog de detalhe com os pedidos daquele cliente e, no topo, o resumo de margem daquele cliente: % agregada do recorte (agregaMargem), lucro sobre o faturamento com custo conhecido e a contagem "X de Y pedido(s) com custo conhecido".\n- Gráfico de barras por marca (top 10): a marca não é campo de sales_orders (fica no JSON items) — o filtro e o ranking casam o termo em memória sobre os campos reais de cada item (product_id, product_code, product_name, name ou description), igual ao Comparativo Mensal; clicável, abre detalhe com os pedidos que casam com a marca.\n- Seção por status do pedido: distribuição da quantidade de pedidos do recorte por status, com barras CSS na cor por status; clicável, abre detalhe com os pedidos daquele status.\n- Detalhe clicável: Dialog shadcn sobre a própria tela com os pedidos do recorte (data, pedido, cliente, RCA, status e valor) e o número da coluna "Pedido" clicável abrindo a visualização padrão de pedido (DialogVisualizacaoDocumento) via hook compartilhado use-pedido-dialog — sem navegação; fechar o detalhe preserva filtros, período e rolagem.\n- Exportação CSV (padrão Excel BR: separador ";" e BOM UTF-8) com uma linha por pedido do recorte e cabeçalho com os filtros aplicados.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Período: seletor de presets (Mês atual, Mês anterior, Trimestre atual, Ano atual, Últimos 12 meses — padrão — e Personalizado); as datas do preset são calculadas no fuso local e formatadas como yyyy-mm-dd, e todo o dashboard (cards, gráficos, rankings, detalhe e CSV) respeita o intervalo escolhido. Escolher Personalizado NÃO apaga as datas já preenchidas — apenas libera os inputs de data inicial/final para o usuário digitar o intervalo que quiser (datas vazias = todo o histórico); digitar em qualquer um dos inputs marca o preset como Personalizado automaticamente.\n- Período na consulta: data inicial 00:00:00.000Z e data final 23:59:59.999Z; padrão ao abrir = últimos 12 meses (1º dia do mês de 11 meses atrás até hoje). O comparativo usa o período anterior de MESMA duração (mesmo nº de dias, imediatamente anterior ao intervalo escolhido, seja de preset ou personalizado). Botão "Limpar filtros" volta o período ao padrão (Últimos 12 meses) e zera os demais filtros.\n- Faturamento usa o campo total_value de sales_orders (text no banco, convertido com Number); pedido sem valor numérico contabiliza 0 no faturamento mas conta na quantidade. Ticket médio = faturamento / pedidos (0 pedidos = "—").\n- Variação % = (atual - anterior) / anterior * 100; período anterior zerado não tem variação (exibe "—").\n- Vendedor (diferente de RCA): sales_orders tem AMBOS os campos — rca_id/rca_name (representante) e salesperson_id/salesperson_name (vendedor); o filtro de vendedor casa o nome exato do cadastro de vendedores ativo (mesma fonte do editor de pedidos), com aspas escapadas, e combina com todos os demais filtros (período, cliente, RCA, marca, status, empresa) afetando cards, gráficos, rankings, margem e CSV; "Limpar filtros" volta o seletor para "Todos".\n- Status do pedido: campo status (text) de sales_orders — NÃO há exclusão física de pedidos; um pedido cancelado é um pedido com status "Cancelado" e entra na distribuição quando "Todos os status" está selecionado (padrão, igual à esteira de pedidos). Valor inválido no seletor não entra na expressão (isStatusValido), apenas não casa com nenhum pedido.\n- Marca não é campo próprio de sales_orders (fica no JSON items): o filtro casa o termo digitado (case-insensitive) nos campos reais de cada item; pedido sem items, com JSON malformado ou item sem os campos simplesmente não casa com o termo, sem quebrar a tela.\n- Margem de lucro (regra completa em dashboard-vendas-margem.ts): fonte primária é o campo margin_estimated do próprio pedido (sales_orders.margin_estimated, % sobre o total_value). Sem ele, a margem é estimada item a item: custo unitário do produto em products na cascata last_cost → cost_average → cost_price (campos text; vírgula decimal aceita), casando o item com o produto por product_id ou product_code; lucro do pedido = total_value − Σ (quantidade × custo unitário dos itens com custo).\n- Pedido sem NENHUMA fonte de custo (sem margin_estimated e sem custo em nenhum item) tem margem INDETERMINADA: exibida como "—", NUNCA 0% — zero é margem real, ausência de custo é dado ausente.\n- Agregação (período, mês, cliente ou marca): % = lucro somado / faturamento somado contando SOMENTE os pedidos com custo conhecido — custo ausente não entra na base nem vira 0; nenhum pedido com custo conhecido no conjunto → margem do conjunto é "—". No detalhe de cliente (e dos demais recortes), o resumo de margem usa a MESMA agregação sobre os pedidos em memória daquele recorte (agregaMargem) e exibe a contagem de pedidos com custo conhecido; recorte sem nenhum pedido com custo → "—", nunca 0%.\n- Variação da margem em PONTOS PERCENTUAIS (p.p.), não em % relativa: margem atual − margem anterior; qualquer uma indeterminada → "—".\n- Isolamento multitenancy: a consulta sempre recebe mergeTenantFilter pelo campo company (SUP sem restrição); usuário não-SUP vê apenas as empresas às quais tem vínculo, mesmo que o seletor de empresa esteja visível.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. Ao abrir, a tela consulta sales_orders DUAS vezes em paralelo (período selecionado e período anterior equivalente) com os filtros combinados e o isolamento por empresa, e alimenta cards e gráficos.\n2. Trocar o preset de período preenche as datas e refaz as duas consultas; digitar data inicial/final (Personalizado) refaz na digitação. Alterar qualquer filtro refaz as duas consultas (cliente/RCA/vendedor/empresa/status vão ao servidor; marca filtra em memória) — cards, evolução mensal, rankings e distribuição por status reagem juntos, sempre dentro do período escolhido.\n3. Clicar numa barra (mês, cliente, marca ou status) abre Dialog de detalhe filtrando em memória os mesmos rows — sem nova consulta ao PocketBase; no topo do detalhe, o resumo de margem do recorte (%, lucro e pedidos com custo conhecido) é recalculado dos mesmos rows.\n4. Dentro do detalhe, o número da coluna "Pedido" abre o DialogVisualizacaoDocumento sobre a própria tela (mesmo padrão do Comparativo Mensal e da Comissão Analítica); fechar qualquer dialog volta à tela exatamente como estava — filtros, período e rolagem preservados (sem troca de rota).\n5. Exportar CSV baixa o resumo do recorte (faturamento, pedidos, ticket médio, margem com variação p.p. e margem por mês) com o período e os filtros do momento — a linha "Período" traz o intervalo efetivamente consultado (ou "Todo o histórico") — padrão Excel BR (";" e BOM UTF-8); mês sem margem conhecida sai em branco, nunca 0.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: sales_orders (pedidos: order_number, status, client_name, salesperson_name, rca_name, total_value, items, margin_estimated, company, created autodate), products (custos por produto: last_cost, cost_average, cost_price — todos text; casados com os itens por id/code), vendedores (opções do filtro Vendedor — cadastros ativos, mesma fonte do editor de pedidos), representantes (opções de RCA) e empresas (opções do seletor multi-empresa para SUP).',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Comparativo Mensal de Pedidos e Consulta de Pedidos (mesma coleção sales_orders).\n- Visualização de pedido padrão do ERP: DialogVisualizacaoDocumento (src/components/comissao/comissao-analitica-dialogs.tsx) via hook compartilhado use-pedido-dialog (src/components/commercial/use-pedido-dialog.tsx).',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Item de menu e rota para perfis autorizados em canViewSales(role) (SUP, COMERCIAL, VENDEDOR, SDR, DIRETORIA), mesmo gate das demais telas de relatório do Comercial; consulta isolada pela(s) empresa(s) do usuário via mergeTenantFilter. O seletor de empresa só é renderizado para SUP.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componente DashboardVendasScreen (src/components/commercial/dashboard-vendas-screen.tsx); cálculo de margem em dashboard-vendas-margem.ts; export CSV em dashboard-vendas-export.ts; opções de status em comparativo-mensal-status.ts; hook compartilhado use-pedido-dialog; mergeTenantFilter de src/lib/multitenancy; client PocketBase (export default de src/lib/pocketbase/client); componentes shadcn (Card, Select, Input, Table, Dialog, Skeleton).',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Valores digitados (cliente, marca, empresa, status) têm aspas duplas escapadas antes de entrar na expressão de filtro — um valor com " quebraria a expressão no PocketBase e a consulta voltaria 400.\n- Filtros vazios NÃO entram na expressão: só são enviados quando têm valor; o status só entra quando diferente de "Todos os status" e validado contra as opções conhecidas (isStatusValido) — valor inválido/legado não quebra a consulta, apenas não casa com nenhum pedido (estado vazio amigável).\n- Falha nas consultas de opções (representantes, empresas) apenas esvazia as opções dos selects, sem bloquear a tela.\n- Falha na consulta de pedidos exibe mensagem de erro com estado vazio amigável, sem derrubar a tela; botão Atualizar refaz a consulta.\n- Coleção vazia (nenhum pedido no período): cards mostram R$ 0,00 / 0 / "—" com a variação em "—", gráficos e distribuição exibem estado vazio amigável ("Nenhum pedido no período"), e nenhum detalhe é aberto — nada quebra com zero linhas.\n- Margem sem custo conhecido (coleção products sem last_cost/cost_average/cost_price dos produtos dos pedidos, hoje o estado real do banco): card de Margem, margens de cliente/marca e margens mensais exibem "—" com a nota "Sem custo cadastrado nos produtos dos pedidos — margem indeterminada" — nunca 0%; a variação p.p. também fica em "—" enquanto uma das margens for indeterminada. O resumo de margem do detalhe segue a mesma regra: sem custo em nenhum pedido do recorte, a % agregada fica "—" (com a contagem "0 de X pedido(s) com custo conhecido").\n- O detalhe usa os mesmos rows em memória (useMemo), sem nova consulta; categoria sem pedido não tem barra clicável. Abrir pedido: pedido não encontrado abre o dialog de consulta com as informações disponíveis (id/código), sem erro na tela; linha sem pedido exibe "—" como texto puro, sem ação. Fechar qualquer dialog não altera filtros, período nem rolagem.',
    },
  },

  '/admin/comercial': {
    route: '/admin/comercial',
    title: 'Central Comercial — Torre de Controle',
    moduleGroup: 'Comercial',
    docVersion: '1.1.0',
    lastUpdated: '2026-04-19',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Gerenciar as tabelas de preço por canal/região/empresa e as políticas de alçada de descontos comerciais autorizados, utilizando o Custo Médio Ponderado Real oficial para apuração de margens líquidas.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Aba 1 (Tabelas de Preço): Gestão de tabelas de preço com margens, vigências e reajustes em lote. Leitura estrita dos custos oficiais da coleção `products` (sem edição manual de custos).\n- Aba 2 (Políticas de Desconto): Parametrização de faixas de desconto permitidas por perfil de operador e alçadas de aprovação gerencial.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Pedidos de venda utilizam a tabela associada ao cliente ou canal, validando o período de vigência ativo.\n- Tabelas de preço respeitam a empresa ativa e data de vigência.\n- Integridade de Custos: custos médios e de reposição são somente leitura para os operadores comerciais, garantidos pelo backend via HTTP 403.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O gestor ou operador comercial acessa a Central Comercial.\n2. O painel consulta as coleções `sales_orders`, `crm_opportunities`, `sales_contracts` e `commercial_commissions` com o filtro da empresa ativa.\n3. Cards de indicadores são renderizados e o usuário pode aprofundar a análise clicando no indicador.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `sales_orders`, `partners`, `crm_opportunities`, `sales_contracts`, `sales_returns`, `variable_remuneration_records`.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Módulo Fiscal para faturamento/NF-e.\n- Módulo de Estoque/WMS para reserva de itens.\n- Financeiro para títulos de contas a receber.',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Acesso liberado para perfis autorizados em `canViewSales(role)` (SUP, COMERCIAL, VENDEDOR, SDR, DIRETORIA).',
    },
    dependencies: {
      title: 'Dependências',
      content: '- Componente `ScreenCentralComercial`, hooks `useBrand`, `useRealtime`, `pb`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Tratamento defensivo de conexão com feedback visual nos cards de métricas em caso de latência de rede.',
    },
  },

  '/admin/comercial/relatorio-flex': {
    route: '/admin/comercial/relatorio-flex',
    title: 'Relatório de FLEX',
    moduleGroup: 'Comercial',
    docVersion: '1.4.0',
    lastUpdated: '2026-12-15',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Consultar os movimentos do ledger de FLEX (créditos e débitos por pedido/cliente/produto) com totais do período, por empresa ativa.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Filtros no servidor: período (data inicial/final), RCA/Vendedor (select alimentado por flex_accounts), cliente, produto, marca e fornecedor.\n- Cards de resumo: quantidade de movimentos do filtro (totalItems), FLEX criado (valores positivos) e FLEX gasto (valores negativos) da página atual.\n- Gráficos calculados no cliente a partir dos MESMOS registros filtrados da tabela (sem segunda consulta): barras por marca (soma de valor_flex por marca, top 10) e evolução mensal (soma por mês/ano do filtro de período, com barras verdes para FLEX criado e vermelhas para FLEX gasto); com a coleção sem registros exibem estado vazio amigável.\n- Barras clicáveis: clicar numa barra do gráfico por marca abre Dialog shadcn com os movimentos daquela marca no período filtrado (cliente, produto, marca, fornecedor, valor, data); clicar numa barra verde/vermelha do gráfico de evolução mensal abre os movimentos daquele mês/ano do tipo correspondente (criado ou gasto), com a mesma apresentação da tabela da tela.\n- Abrir pedido pelo detalhe: no Dialog de detalhe, o número da coluna "Pedido" é clicável (Button link com aria-label) e abre o MESMO dialog de consulta de documento da Comissão Analítica (DialogVisualizacaoDocumento, src/components/comissao/comissao-analitica-dialogs.tsx), que busca o pedido em sales_orders por order_number; linha sem pedido (célula "—") não tem ação nem link. O dialog é renderizado sobre a própria tela (sem navegação), preservando filtros, página e rolagem do relatório.\n- Abrir pedido pela tabela principal: na TABELA PRINCIPAL do relatório, o número da coluna "Pedido" também é clicável com o MESMO padrão do detalhe dos gráficos (hook compartilhado use-pedido-dialog, src/components/commercial/use-pedido-dialog.tsx): busca em sales_orders por order_number e abre o DialogVisualizacaoDocumento como dialog sobre a própria tela, sem troca de rota; ao fechar, filtros, página e rolagem da tabela ficam intactos. Linha sem pedido exibe "—" como texto puro, sem link.\n- Tabela paginada (100 linhas/página) com data, pedido, cliente, RCA, produto, marca, fornecedor, tipo e valor.\n- Botões Atualizar e Limpar filtros.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Todos os filtros são enviados ao servidor (PocketBase filtra no banco); os cards usam totalItems do servidor para a contagem e os valores somados refletem a página exibida.\n- Sinal do campo valor_flex define natureza do movimento: positivo = FLEX criado, negativo = FLEX gasto.\n- Os campos consultados são os reais da coleção flex_movements (rca_id/rca_name, cliente_name, produto_descricao, marca, fornecedor, type, valor_flex, created autodate da migração 0416); os nomes antigos rca_nome/cliente/produto/tipo/valor não existem e não são usados.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. A tela consulta flex_movements via getList com filtro composto (filtros do usuário && isolamento por empresa) e flex_accounts para as opções de RCA.\n2. O usuário aplica filtros; a consulta volta a página 1 e a tabela/totais/gráficos são recalculados (os gráficos agregam via useMemo a própria página carregada, reagindo junto com a tabela).\n3. Clique numa barra do gráfico abre Dialog de detalhe filtrando em memória os mesmos rows (por marca, ou por mês/ano e criado/gasto no gráfico mensal) — sem nova consulta ao PocketBase; o cabeçalho do detalhe mostra quantidade, criado e gasto do recorte.\n4. Fechar o detalhe (X, Escape ou clique fora) volta à tela exatamente como estava — filtros, página e seleção preservados. Dentro do detalhe E na tabela principal, clicar no número da coluna "Pedido" abre o dialog de consulta de pedido (mesmo padrão da Comissão Analítica, busca em sales_orders por order_number) sobre a própria tela — sem navegação, filtros/página/rolagem preservados; linha sem pedido ("—") não tem ação.\n5. Paginação Anterior/Próxima refaz a consulta mantendo os filtros — os gráficos refletem sempre a página exibida.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: flex_movements (ledger, migração 0385 + autodate 0416) e flex_accounts (opções de RCA).',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Saldo FLEX (/admin/comercial/saldo-flex) e o limite por empresa via /backend/v1/erp/flex-config.\n- Pedido de Venda gera os movimentos de FLEX (reserva/conversão/estorno).',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Item de menu e rota para perfis autorizados em canViewSales(role); consulta sempre isolada pela(s) empresa(s) do usuário via mergeTenantFilter (SUP sem restrição).',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componente FlexReportScreen; gráficos em src/components/commercial/flex-charts.tsx (FlexCharts, barras CSS próprias no padrão do Dashboard de Boletos, sem biblioteca de gráfico) reutilizando DialogVisualizacaoDocumento de src/components/comissao/comissao-analitica-dialogs.tsx para abrir o pedido; mergeTenantFilter de src/lib/multitenancy; client PocketBase (pb).',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Filtros vazios NÃO são enviados à consulta: só entram na expressão quando têm valor — marca/fornecedor vazio não gera 400.\n- Valores digitados em cliente/produto/marca/fornecedor/RCA/datas têm aspas duplas escapadas (função esc) antes de entrar na expressão de filtro — um valor com " quebraria a expressão no PocketBase e a consulta voltaria 400.\n- O filtro de período usa o autodate `created` da migração 0416 (início 00:00:00.000Z, fim 23:59:59.999Z); filtro malformado volta 400 e a tela exibe aviso com corpo vazio.\n- Falha ao carregar flex_accounts apenas esvazia as opções de RCA, sem bloquear a tela.\n- Os gráficos não fazem consulta própria: agregam os registros já carregados (página de até 100 linhas) e, com 0 linhas, mostram estado vazio amigável sem erro.\n- O detalhe do gráfico usa os mesmos rows em memória (useMemo), sem nova consulta; marca sem nome aparece como (Sem marca), movimento sem data como (Sem data), e só existe barra (logo detalhe) quando há movimento — detalhe vazio é impossível. Fechar o detalhe não altera filtros, página nem seleção.\n- Abrir pedido (tabela principal e detalhe): a busca do pedido em sales_orders por order_number tem aspas escapadas (um número com " não quebra a consulta); pedido não encontrado abre o dialog de consulta com as informações disponíveis (id/código), sem erro na tela; linha sem pedido exibe "—" sem botão, como texto puro. Falha na busca nunca derruba a tabela, o detalhe nem a tela.',
    },
  },

  '/admin/comercial/comparativo-mensal-pedidos': {
    route: '/admin/comercial/comparativo-mensal-pedidos',
    title: 'Comparativo Mensal de Pedidos',
    moduleGroup: 'Comercial',
    docVersion: '1.2.0',
    lastUpdated: '2026-12-16',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Comparar mês a mês (jan a dez) os pedidos do ano de referência com os do ano anterior, em quantidade e valor, com variação percentual destacada (altas em verde, quedas em vermelho), podendo restringir a comparação a um status específico do pedido.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Filtros: ano de referência (o ano anterior é calculado automaticamente), cliente (texto), RCA/Representante (select alimentado por representantes), empresa (seletor multi-empresa exibido apenas para SUP), status do pedido (select com "Todos os status" como padrão), marca (texto, aplicado sobre os itens do pedido) e produto (texto, aplicado sobre os itens do pedido).\n- Filtro de status do pedido: campo real status de sales_orders (text com índice idx_sales_orders_status). As opções são os valores reais gravados pela esteira de pedidos (strings legíveis de SALES_ORDER_STAGES em src/lib/order-sales-rules.ts): Rascunho, Validado, Aguardando Aprovação, Confirmado, Separação/Expedição, Faturado Parcialmente, Faturado Totalmente, Concluído, Cancelado e Bloqueado (opções em comparativo-mensal-status.ts). O status vai ao SERVIDOR nas DUAS consultas (ano selecionado e anterior), combinado em E lógico com cliente/RCA/empresa/ano, com aspas escapadas e valor validado: valor inválido não entra na expressão (evita 400) e apenas não casa com nenhum pedido. O filtro reage em TODA a tela: cards, gráfico de barras, tabela jan-dez (quantidade, valor e variação %) e detalhe do mês; "Limpar filtros" também reseta o status, e o CSV ganha a linha "Status" sempre (com "Todos" quando nenhum status está aplicado).\n- Cards de totais: quantidade e valor do ano de referência e do ano anterior.\n- Gráfico de barras CSS próprio (dois tons, sem biblioteca de gráfico, mesmo padrão do Relatório de FLEX/Dashboard de Boletos): uma barra por mês para cada ano, do valor total do mês.\n- Tabela comparativa com as 12 linhas do ano: pedidos, valor de cada ano e variação % de valor (e de quantidade, entre parênteses), com altas em verde e quedas em vermelho; sem base de comparação (ano anterior zerado no mês) exibe "—".\n- Clique no nome do mês na tabela ou numa barra do gráfico abre Dialog shadcn com os pedidos daquele mês (dados já em memória, sem nova consulta), com pedido, data, cliente, RCA, status e valor.\n- Na tabela do detalhe, a coluna "Pedido" é clicável e abre o MESMO dialog de consulta de documento da Comissão Analítica (DialogVisualizacaoDocumento) via hook compartilhado use-pedido-dialog; linha sem número de pedido exibe "—" como texto puro.\n- Exportação CSV (ponto e vírgula + BOM, padrão Excel brasileiro) do comparativo com os filtros aplicados.\n- Botões Atualizar e Limpar filtros.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Período: o ano de referência inteiro (jan a dez, 00:00:00.000Z de 1º de janeiro a 23:59:59.999Z de 31 de dezembro), para o ano selecionado e o anterior, consultados em paralelo.\n- Valor do mês usa o campo total_value de sales_orders (text no banco, convertido com Number); pedidos sem valor numérico contabilizam 0.\n- Variação % = (atual - anterior) / anterior * 100; ano anterior zerado no mês não tem variação (exibe "—").\n- Status do pedido: campo status (text) de sales_orders — NÃO há exclusão física de pedidos; um pedido cancelado é um pedido com status "Cancelado" e entra ou sai do comparativo conforme o seletor (padrão "Todos os status" inclui cancelados, igual à esteira de pedidos).\n- Marca e produto não são campos próprios de sales_orders (ficam no JSON items): os filtros de marca e produto são aplicados em memória sobre os pedidos carregados, sem inventar campo no banco. O filtro de produto casa o termo digitado (case-insensitive) nos campos reais de cada item (product_id, product_code, product_name, name ou description — o que existir) e se combina em E lógico com marca, status, cliente, RCA, empresa e ano; pedido sem items, com JSON malformado ou item sem os campos simplesmente não casa com o termo, sem quebrar a tela. O CSV ganha a linha "Produto aplicado" quando o filtro está ativo.\n- Isolamento multitenancy: a consulta sempre recebe mergeTenantFilter pelo campo company (SUP sem restrição); usuário não-SUP vê apenas as empresas às quais tem vínculo, mesmo que o seletor de empresa esteja visível.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. Ao abrir, a tela carrega os pedidos dos dois anos (consulta paralela em sales_orders com os filtros e o isolamento por empresa) e alimenta cards, gráfico e tabela.\n2. Alterar qualquer filtro refaz as consultas dos dois anos em paralelo (cliente/RCA/empresa/status vão ao servidor; marca e produto filtram em memória).\n3. Escolher um status refaz as consultas já filtradas por ele: cards, gráfico, tabela jan-dez e detalhe do mês passam a mostrar só os pedidos daquele status, combinado com os demais filtros.\n4. Clicar no mês (tabela ou barra do gráfico) abre Dialog de detalhe filtrando em memória os mesmos rows — sem nova consulta ao PocketBase; a coluna "Pedido" do detalhe abre o DialogVisualizacaoDocumento sobre a própria tela.\n5. Fechar o detalhe ou o dialog de pedido volta à tela exatamente como estava — filtros, ano e rolagem preservados (sem troca de rota).\n6. Exportar CSV baixa o comparativo (12 linhas + totais implícitos por mês) com os filtros do momento, incluindo a linha "Status" com o status aplicado (ou "Todos").',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: sales_orders (pedidos: order_number, status, client_name, rca_name, total_value, items, company, created autodate), representantes (opções de RCA) e empresas (opções do seletor multi-empresa para SUP).',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Consulta de Pedidos e Pedido de Venda (mesma coleção sales_orders, campo rca_name de RCA e order_number do pedido).\n- Visualização de pedido padrão do ERP: DialogVisualizacaoDocumento (src/components/comissao/comissao-analitica-dialogs.tsx) via hook compartilhado use-pedido-dialog (src/components/commercial/use-pedido-dialog.tsx).',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Item de menu e rota para perfis autorizados em canViewSales(role) (SUP, COMERCIAL, VENDEDOR, SDR, DIRETORIA), mesmo gate das demais telas de relatório do Comercial; consulta isolada pela(s) empresa(s) do usuário via mergeTenantFilter.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componente ComparativoMensalPedidosScreen (src/components/commercial/comparativo-mensal-pedidos-screen.tsx) e export CSV em comparativo-mensal-export.ts; hook compartilhado use-pedido-dialog; mergeTenantFilter de src/lib/multitenancy; client PocketBase (export default de src/lib/pocketbase/client); componentes shadcn (Card, Select, Table, Dialog, Skeleton).',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Valores digitados (cliente, RCA, empresa, status, marca) têm aspas duplas escapadas antes de entrar na expressão de filtro — um valor com " quebraria a expressão no PocketBase e a consulta voltaria 400.\n- Filtros vazios NÃO entram na expressão: só são enviados quando têm valor; o status só entra quando diferente de "Todos os status" e validado contra as opções conhecidas (isStatusValido) — valor inválido/legado não quebra a consulta, apenas não casa com nenhum pedido (estado vazio amigável).\n- Falha nas consultas de opções (representantes, empresas) apenas esvazia as opções dos selects, sem bloquear a tela.\n- Falha na consulta de pedidos exibe mensagem de erro com corpo vazio (estado vazio amigável), sem derrubar a tela; botão Atualizar refaz a consulta.\n- O detalhe do mês usa os mesmos rows em memória (useMemo), sem nova consulta; mês sem pedido não tem barra clicável (botão desabilitado) e a tabela mantém a linha do mês.\n- Abrir pedido: pedido não encontrado abre o dialog de consulta com as informações disponíveis (id/código), sem erro na tela; linha sem pedido exibe "—" como texto puro, sem ação. Fechar qualquer dialog não altera filtros, ano nem rolagem.',
    },
  },

  '/admin/comercial/clientes': {
    route: '/admin/comercial/clientes',
    title: 'Cadastro Oficial de Clientes',
    moduleGroup: 'Comercial',
    docVersion: '2.0.0',
    lastUpdated: '2026-11-28',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Centralizar o ciclo completo do cliente no ERP HURAM: fila de solicitações de pré-cadastro (enviadas por representantes/vendedores), conclusão do Cadastro Oficial em formulário completo de 9 seções e carteira de Clientes Oficiais ativos, com geração automática do código oficial numérico do cliente.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Aba "Fila de Pré-Cadastros": listagem das solicitações (número da solicitação, data, cliente/fantasia, CPF/CNPJ, RCA, situação) com indicadores por status (aguardando validação, em análise, em correção, concluídos) e ações de atender/visualizar.\n- Aba "Clientes Oficiais": listagem dos parceiros com flag cliente ativa, exibindo código oficial numérico (ex.: 0001, 0002...), razão social, CNPJ, perfil comercial, situação de crédito e bloqueios, com ações de visualizar/gerenciar.\n- Formulário de Cadastro Oficial em 9 seções: 1. Identificação (tipo de pessoa, CPF/CNPJ com consulta automática, razão social, nome fantasia, IE, CNAE, situação cadastral), 2. Perfil Comercial, 3. Equipe de Vendas (RCA 1/2, gerente, televendas, B2B), 4. Endereço e Logística, 5. Condições Comerciais (tabela de preço, desconto máximo, pedido mínimo, limite pretendido), 6. Fiscais (regime tributário, ICMS, consumidor final), 7. Contatos, 8. Documentos & Anexos, 9. Observações & Histórico.\n- Conclusão da solicitação vinculada: ao efetivar o cadastro oficial, a solicitação de origem é marcada como concluída e o cliente entra na carteira oficial.\n- Análise de crédito: opção de encaminhar automaticamente ao Financeiro para análise, com situação de crédito e bloqueio de vendas a prazo controlados na carteira.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Código oficial do cliente é gerado automaticamente pelo backend (hook `client_workflow_hooks.js`) como número SOMENTE NUMÉRICO sequencial de 4 dígitos (ex.: 0001, 0002...), sem prefixo e sem ano, para todos os tipos de parceiro, via contador atômico na coleção `numerations`.\n- Códigos de clientes gravados em formato anterior continuam exibidos como estão; apenas novos cadastros recebem o formato numérico.\n- CPF/CNPJ é validado com dígito verificador e checado contra duplicidade cadastral antes da gravação.\n- Quando "Exige crédito financeiro" está marcado, o cliente é encaminhado ao Financeiro para análise; caso contrário, é liberado para transações sem análise prévia.\n- Clientes com bloqueio de vendas a prazo ou crédito pendente recebem destaque visual na carteira.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O representante/vendedor envia a solicitação de pré-cadastro, que entra na Fila da tela com número próprio.\n2. O comercial abre a solicitação, revisa os dados e inicia o Cadastro Oficial (formulário de 9 seções), com consulta automática de CNPJ preenchendo identificação e endereço.\n3. Ao salvar, o backend gera o código oficial numérico (ex.: 0001), conclui a solicitação vinculada e, se exigido, encaminha ao Financeiro para análise de crédito.\n4. O cliente passa a constar na aba "Clientes Oficiais", pronto para uso em pedidos, tabelas de preço e cobrança.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `partners` (clientes oficiais, flag cliente), `client_onboarding_solicitations` (fila de pré-cadastro), `numerations` (contador do código oficial), `logistics_routes`, `price_tables`.\n- Endpoint: `concluirCadastroOficial` via hook `client_workflow_hooks.js`.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Consulta Pública de CNPJ (BrasilAPI/ReceitaWS) no preenchimento automático.\n- Módulo Financeiro para análise de crédito e bloqueio.\n- Pedido de Venda (wizard) consome o cliente e a tabela de preço vinculados.',
    },
    permissions: {
      title: 'Permissões',
      content: '- Controlada por `canViewSales(role)` (SUP, COMERCIAL, Vendedor, DIRETORIA).',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes `CadastroClientesOficialScreen`, `JetroTable`, `useBrand`, `pb`.\n- Hook backend `pocketbase/hooks/client_workflow_hooks.js` (geração do código oficial).',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Validação de CNPJ/CPF com dígito verificador e aviso de divergência cadastral.\n- Falha ao efetivar cadastro (CNPJ/CPF duplicado ou erro de rede) exibe mensagem explicativa em toast e mantém o formulário preenchido.',
    },
  },

  '/admin/comercial/pedidos-faturamento': {
    route: '/admin/comercial/pedidos-faturamento',
    title: 'Pedidos e Faturamento',
    moduleGroup: 'Comercial',
    docVersion: '1.1.0',
    lastUpdated: '2026-11-05',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Painel comercial consolidado para orçamentos, campanhas promocionais e visão geral do pipeline de pedidos. O ciclo operacional direto é realizado nas telas dedicadas: Pedido de Venda (/admin/vendas/pedidos) e Central de Faturamento (/admin/vendas/faturamento).',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Aba 1 (Pedidos de Venda): Acompanhamento e atalhos para a esteira oficial de pedidos.\n- Aba 2 (Orçamentos): Criação de propostas comerciais e orçamentos com conversão direta em pedido.\n- Aba 3 (Faturamento): Visão e direcionamento para a Central de Faturamento oficial.\n- Aba 4 (Promoções): Configuração de campanhas comerciais, descontos por volume e brindes.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- A esteira de ciclo de vida (Confirmar, Separar, Liberar Faturamento, Cancelar) é operada oficialmente pela tela /admin/vendas/pedidos e a emissão de NF-e pela Central /admin/vendas/faturamento.\n- A tela Consulta de Pedidos (/admin/vendas/consulta-pedidos) permanece independente conforme regra do projeto.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O orçamento é elaborado e enviado para aprovação do cliente.\n2. Ao ser aprovado, converte-se em pedido de venda.\n3. O pedido é encaminhado para a esteira em Pedidos de Venda e posteriormente faturado na Central de Faturamento.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções: `sales_orders`, `sales_order_items`, `budget_requests`, `promotions`, `products`.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Serviço `sales-invoicing-flow.ts`, módulo fiscal (NF-e Focus NFe), estoque e financeiro.',
    },
    permissions: {
      title: 'Permissões',
      content: '- Perfil `canViewSales(role)`.',
    },
    dependencies: {
      title: 'Dependências',
      content: '- Componentes `ScreenPedidosFaturamento`, `JetroTable`, modais de pedido.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Bloqueio preventivo de pedidos com limite de crédito estourado ou produtos inativos.',
    },
  },

  '/admin/comercial/contratos-devolucoes': {
    route: '/admin/comercial/contratos-devolucoes',
    title: 'Contratos e Devoluções',
    moduleGroup: 'Comercial',
    docVersion: '1.0.0',
    lastUpdated: '2026-04-18',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Centralizar a administração de contratos de fornecimento contínuo, comodatos e o fluxo de devoluções e trocas de mercadorias com conferência fiscal e física.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Aba 1 (Contratos de Venda): Gestão de contratos vigentes, termos de fornecimento, reajustes e vencimentos.\n- Aba 2 (Devoluções e Trocas): Abertura e acompanhamento de solicitações de devolução, motivo de retorno e autorização de entrada no estoque.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Toda devolução gera entrada no estoque após conferência física e cancelamento/estorno fiscal proporcional.\n- Contratos próximos do vencimento emitem alerta automático na Central Comercial.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. Operador registra o contrato ou registra a solicitação de devolução vinculada a uma NF-e de venda.\n2. O setor de qualidade e estoque autoriza a devolução gerando nota de entrada fiscal.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content: '- Coleções: `sales_contracts`, `sales_returns`, `sales_orders`, `partners`.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Estoque (entrada de mercadoria devolvida) e Fiscal (emissão de NF-e de devolução).',
    },
    permissions: {
      title: 'Permissões',
      content: '- Controlada por `canViewSales(role)`.',
    },
    dependencies: {
      title: 'Dependências',
      content: '- Componentes `ScreenContratosDevolucoes`, `JetroTable`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Impede devolução com quantidade superior ao item constante no pedido original faturado.',
    },
  },

  '/admin/comercial/crm': {
    route: '/admin/comercial/crm',
    title: 'CRM — Gestão de Relacionamento e Pipeline',
    moduleGroup: 'Comercial',
    docVersion: '1.0.0',
    lastUpdated: '2026-04-18',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Consolidar a gestão de oportunidades, funil de vendas, cadastro de leads, agenda de atividades de prospecção e relatórios de conversão em uma tela estruturada em abas.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Aba 1 (Funil de Vendas): Visualização Kanban por etapas (Prospecção, Qualificação, Proposta, Negociação, Fechamento).\n- Aba 2 (Leads e Oportunidades): Tabela detalhada de leads com pontuação, origem e responsável.\n- Aba 3 (Agenda e Atividades): Cronograma de reuniões, ligações, visitas técnicas e follow-ups.\n- Aba 4 (Configurações): Parametrização de etapas do funil, motivos de perda e metas por vendedor.\n- Aba 5 (Relatórios CRM): Métricas de taxa de conversão, tempo médio de fechamento e perdas por motivo.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Ao marcar oportunidade como "Ganha", o sistema oferece geração imediata de orçamento ou pedido de venda.\n- Oportunidades perdidas exigem preenchimento do motivo de perda.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. Lead captado é cadastrado na aba Leads.\n2. Vendedor move o card nas etapas do funil à medida que o contato evolui.\n3. Atividades de follow-up são agendadas e integradas ao calendário corporativo.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções: `crm_opportunities`, `crm_leads`, `crm_activities`, `crm_funnel_stages`, `crm_proposals`.',
    },
    integrations: {
      title: 'Integrações',
      content: '- Integração direta com Pedidos de Venda e Agenda Corporativa Jetro.',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Acesso liberado por `canViewSales(role)` com visualização filtrada por vendedor quando aplicável.',
    },
    dependencies: {
      title: 'Dependências',
      content: '- Componentes `ScreenCRM`, `JetroTable`, modais de leads/oportunidades.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content: '- Validação de datas de fechamento e notificação de atividades em atraso.',
    },
  },

  '/admin/comercial/tabelas-preco-descontos': {
    route: '/admin/comercial/tabelas-preco-descontos',
    title: 'Tabelas de Preço e Políticas de Desconto',
    moduleGroup: 'Comercial',
    docVersion: '1.0.0',
    lastUpdated: '2026-04-18',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Gerenciar as tabelas de preço por canal/região/empresa e as políticas de alçada de descontos comerciais autorizados.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Aba 1 (Tabelas de Preço): Gestão de tabelas de preço com margens, vigências e reajustes em lote.\n- Aba 2 (Políticas de Desconto): Parametrização de faixas de desconto permitidas por perfil de operador e alçadas de aprovação gerencial.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Pedidos de venda com desconto acima da alçada do vendedor são retidos para aprovação do supervisor.\n- Tabelas de preço respeitam a empresa ativa e data de vigência.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. Gestor comercial cadastra ou clona tabela de preço para nova safra/período.\n2. Define alçadas de desconto por equipe ou cargo.\n3. O motor de cálculo de pedidos consome essas tabelas como fonte única de verdade.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content: '- Coleções: `price_tables`, `price_table_items`, `discount_policies`, `products`.',
    },
    integrations: {
      title: 'Integrações',
      content: '- Alimentação direta do cálculo de itens em Pedidos de Venda e Cotações.',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Visualização: `canViewSales(role)`; Manutenção restrita a gestores comerciais e SUP.',
    },
    dependencies: {
      title: 'Dependências',
      content: '- Componentes `ScreenTabelasPrecoDescontos`, `JetroTable`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content: '- Bloqueio de gravação com vigências sobrepostas para o mesmo cliente ou região.',
    },
  },

  '/admin/comercial/comissoes': {
    route: '/admin/comercial/comissoes',
    title: 'Comissões Comerciais — Regras, Premiações e Mix',
    moduleGroup: 'Comercial',
    docVersion: '1.0.0',
    lastUpdated: '2026-04-18',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Gerenciar as regras de comissionamento de vendas, premiações especiais e bonificação por mix de produtos. NOTA: A tela Comissão Analítica permanece como tela própria analítica separada e intacta.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Aba 1 (Regras de Comissão): Percentuais de comissão por produto, grupo de produto, representante e canal.\n- Aba 2 (Premiações e Campanhas): Campanhas de aceleração com bonificações temporárias e metas de premiação.\n- Aba 3 (Mix de Produtos): Bonificações vinculadas à amplitude de famílias de produtos comercializados.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- As regras cadastradas alimentam o cálculo automático das comissões no fechamento.\n- A tela Comissão Analítica (/admin/vendas/comissao-analitica) permanece independente, mantendo 100% de seu código e regras intactos.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. Administrador parametriza as regras de comissão.\n2. O motor aplica as taxas sobre os pedidos faturados.\n3. O operador analisa os lançamentos na Comissão Analítica ou nesta tela.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções: `commission_rules`, `commission_campaigns`, `representantes`, `products`.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Integração com Contas a Pagar (Financeiro) para liquidação das comissões apuradas.',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Gestão restrita a gestores comerciais, financeiro e SUP via `canViewSales(role)`.',
    },
    dependencies: {
      title: 'Dependências',
      content: '- Componentes `ScreenComissoes`, `JetroTable`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Tratamento de regras conflitantes priorizando a regra mais específica (item > grupo > geral).',
    },
  },

  '/admin/comercial/remuneracao-variavel': {
    route: '/admin/comercial/remuneracao-variavel',
    title: 'Remuneração Variável — Apuração, Campanhas e Metas',
    moduleGroup: 'Comercial',
    docVersion: '1.0.0',
    lastUpdated: '2026-04-18',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Unificar as ~14 telas pulverizadas de remuneração variável em 3 abas consolidadas: Apuração e Simulador, Regras e Campanhas, e Metas (absorvendo todas as metas comerciais do ERP).',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Aba 1 (Apuração e Simulador): Apuração mensal de RV, simulação de cenários de faturamento e extrato por colaborador/equipe.\n- Aba 2 (Regras e Campanhas): Cadastro de aceleradores, regras de gating (mínimo de atingimento) e campanhas sazonais.\n- Aba 3 (Metas): Gestão consolidada de metas comerciais (por vendedor, equipe, filial, linha de produto e período).',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Apurações fechadas geram lote no contas a pagar mediante aprovação de diretoria.\n- Metas são comparadas em tempo real com pedidos faturados da empresa ativa.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. Metas são estabelecidas no início do período na aba Metas.\n2. Vendas ocorrem e alimentam o progresso em tempo real.\n3. No fim do ciclo, a equipe executa a apuração na aba 1 e despacha para pagamento.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções: `variable_remuneration_records`, `sales_goals`, `commercial_teams`, `users`, `sales_orders`.',
    },
    integrations: {
      title: 'Integrações',
      content: '- Módulo Financeiro e Folha/RH para pagamento de bônus e premiações.',
    },
    permissions: {
      title: 'Permissões',
      content: '- Gestão comercial, RH e diretoria (`canViewSales(role)` / SUP).',
    },
    dependencies: {
      title: 'Dependências',
      content: '- Componentes `ScreenRemuneracaoVariavel`, `JetroTable`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content: '- Bloqueio de duplicidade de metas para o mesmo vendedor no mesmo mês/ano.',
    },
  },

  '/admin/comercial/cotacoes-cotador': {
    route: '/admin/comercial/cotacoes-cotador',
    title: 'Cotações e Cotador Comercial',
    moduleGroup: 'Comercial',
    docVersion: '1.0.0',
    lastUpdated: '2026-04-18',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Consolidar em origem única as ferramentas de cotações externas e simulador de preços (cotador), resolvendo a duplicidade histórica existente entre os menus Comercial e Trade.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Aba 1 (Cotações Externas): Registro e monitoramento de cotações de concorrência e preços de mercado.\n- Aba 2 (Cotador Comercial): Simulador ágil de formação de preço de venda considerando custos, impostos, margem e comissão.\n- Aba 3 (Histórico e Tendências): Análise comparativa entre preço cotado x preço faturado.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Origem única dos dados de cotação: sem duplicação de lançamentos entre módulos.\n- Simulador utiliza as regras fiscais vigentes da empresa selecionada.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. Pesquisas de mercado são registradas na aba Cotações Externas.\n2. Vendedor utiliza o Cotador para simular preço mínimo viável para negociações especiais.\n3. Dados consolidados alimentam a inteligência de precificação.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções: `external_quotations`, `products`, `price_tables`, `product_company_fiscal`.',
    },
    integrations: {
      title: 'Integrações',
      content: '- Simulador Fiscal Huram para cálculo de impostos por UF de destino.',
    },
    permissions: {
      title: 'Permissões',
      content: '- Controlada por `canViewSales(role)`.',
    },
    dependencies: {
      title: 'Dependências',
      content: '- Componentes `ScreenCotacoesCotador`, `JetroTable`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content: '- Rejeição de margens líquidas negativas sem liberação explícita de supervisor.',
    },
  },

  '/admin/comercial/relatorios': {
    route: '/admin/comercial/relatorios',
    title: 'Relatórios Comerciais Consolidados',
    moduleGroup: 'Comercial',
    docVersion: '1.0.0',
    lastUpdated: '2026-04-18',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Apresentar relatórios gerenciais e analíticos consolidados de vendas, clientes, carteira e CRM com exportação em Excel e PDF.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Aba 1 (Relatórios de Vendas): Faturamento por período, produto, vendedor, região e canal de venda.\n- Aba 2 (Relatórios de Clientes): Clientes inativos, curva ABC de compradores e concentração de faturamento.\n- Aba 3 (Relatórios de CRM): Funil acumulado, motivos de perda e tempo de ciclo de vendas.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Filtros de período e empresa ativa sincronizados com as coleções analíticas.\n- Suporte a exportação de dados com preservação de formatação numérica e monetária.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. Usuário seleciona o tipo de relatório na aba correspondente.\n2. Aplica filtros de data, equipe ou produto.\n3. Visualiza os gráficos e tabela consolidada com opção de exportar XLSX/PDF.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content: '- Coleções: `sales_orders`, `sales_order_items`, `partners`, `crm_opportunities`.',
    },
    integrations: {
      title: 'Integrações',
      content: '- Central de Agendamento de Relatórios e exportadores SheetJS / impressão Jetro.',
    },
    permissions: {
      title: 'Permissões',
      content: '- `canViewSales(role)`.',
    },
    dependencies: {
      title: 'Dependências',
      content: '- Componentes `ScreenRelatoriosComerciais`, `JetroTable`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Avisos de consulta ampla com limite seguro de linhas para prevenir sobrecarga de memória.',
    },
  },

  '/admin/tabelas-precos': {
    route: '/admin/tabelas-precos',
    title: 'Tabela de Preços',
    moduleGroup: 'Comercial',
    docVersion: '1.0.0',
    lastUpdated: '2026-11-17',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Cadastrar e gerenciar as tabelas de preços do ERP HURAM com produtos/serviços, condições de pagamento atreladas à tabela e regras de aplicação, alimentando o Pedido de Venda e a Precificação.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Listagem de tabelas com busca, filtros por tipo e status, e ações conforme permissão (visualizar, editar, duplicar, ativar/inativar, cancelar).\n- Formulário em diálogo com 3 abas: "Dados Gerais" (nome, código, tipo, empresa/filial, moeda, prioridade, vigências, prazo médio em dias e status), "Produtos e Serviços" (produtos e serviços reais do sistema em seções separadas, com preço novo, preço mínimo e visualização de custo conforme permissão; inclui "Selecionar todos" em cada seção, busca por nome/código e busca por fornecedor via main_supplier) e "Regras de Aplicação" (condições de pagamento atreladas à tabela, multi-seleção com busca, e seletores de regras para Empresas, Filiais, Clientes, Grupos de Clientes, Regiões, Cidades, Estados, Canais de Venda, Vendedores, Representantes, Contratos, Campanhas, Formas e Condições de Pagamento).\n- Duplicação de tabela com novo nome e vigências.\n- Atualização em tempo real da listagem via realtime.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Condições de pagamento atreladas à tabela: o operador escolhe as condições (catálogo de condições de pagamento cadastrado) que a tabela aceita.\n- Prazo médio: o prazo da tabela é informado explicitamente (campo de prazo médio em dias) ou deduzido do nome/observações (ex.: "Tabela 7 dias" → 7). O prazo médio das condições selecionadas é calculado pela média dos dias das parcelas de cada condição.\n- Validação de divergência de prazo: se o prazo médio das condições divergir do prazo da tabela em mais de ±2 dias, o salvamento é bloqueado, exibindo box âmbar com os valores comparados e o checkbox "Manter mesmo assim (o usuário decide)". O salvamento só prossegue com o checkbox marcado; o prazo persiste em rules.prazo_medio_dias.\n- Preço abaixo do mínimo em tabela "ativa" envia a tabela para "aguardando_aprovacao".\n- Regras de aplicação definem a quem a tabela se aplica (empresas, filiais, clientes, grupos, regiões, cidades, estados, canais, vendedores, representantes, contratos e campanhas), alimentadas por cadastros reais.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O gestor comercial acessa /admin/tabelas-precos e clica em "Nova Tabela" (ou edita/duplica uma existente).\n2. Na aba Dados Gerais preenche identificação, vigências e status.\n3. Na aba Produtos e Serviços inclui itens com preços (com seleção em massa e busca por fornecedor).\n4. Na aba Regras de Aplicação escolhe as condições de pagamento e os seletores de escopo; o sistema compara o prazo médio das condições com o prazo da tabela (tolerância ±2 dias).\n5. Em caso de divergência, o box âmbar aparece e o salvamento só segue com o checkbox "Manter mesmo assim" marcado.\n6. Ao salvar, a tabela fica disponível para o Pedido de Venda, que consome suas condições de pagamento e preços.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `price_tables` (itens em `items` e regras em `rules`, JSON), cadastros de condição de pagamento, `products`, `services`, `suppliers`, além das coleções dos seletores (empresas, filiais, partners, representantes, vendedores etc.).\n- Serviços: `src/services/price-tables.ts` e `src/services/cadastros.ts`.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Pedido de Venda (consumo de preços e condições dinâmicas).\n- Precificação (módulo de pricing) para simulações e versionamento.\n- Realtime PocketBase para atualização da listagem.',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Visualização: `canViewSales(role)`; criação/edição/duplicação/ativação/cancelamento conforme `src/lib/price-table-permissions.ts`; custos visíveis apenas com `canViewPriceTableCosts`.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: `PricingTables`, `PriceTableFormDialog`, `PriceTableGeneralTab`, `PriceTableItemsTab`, `PriceTableRulesTab`, `JetroTable`.\n- Utilitários: `price-table-types`, `pricing/condicoes-prazo`, `pricing/rule-options`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Nome da tabela obrigatório para salvar.\n- Bloqueio de salvamento com box âmbar quando o prazo médio das condições diverge do prazo da tabela (tolerância ±2 dias), liberado apenas pelo checkbox "Manter mesmo assim".\n- Tabela com preço abaixo do mínimo muda de "ativa" para "aguardando_aprovacao" com toast explicativo.\n- Toasts de erro para falhas de criação/edição/duplicação com mensagens traduzidas do backend.',
    },
  },

  '/admin/comercial/saldo-flex': {
    route: '/admin/comercial/saldo-flex',
    title: 'Saldo FLEX',
    moduleGroup: 'Comercial',
    docVersion: '1.1.0',
    lastUpdated: '2026-11-30',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Painel e extrato do saldo comercial FLEX do representante (RCA): crédito gerado em venda acima do preço-base autorizado, usado como desconto em item de outro pedido (inclusive de outro cliente elegível). O saldo oficial é centralizado no Huram e consultado pelo Avatar FV via /backend/v1/flex/*.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Painel com visão consolidada e visão por RCA, com 7 indicadores por conta: saldo inicial do período, FLEX gerado e liberado no período, FLEX gasto, reservas em pedidos não faturados, estornos/ajustes e saldo disponível na data de referência.\n- Agrupamento por gerente ou equipe, com abertura do extrato de cada representante.\n- Extrato de movimentos com filtros: período, empresa, filial, RCA, gerente, equipe, cliente (pesquisa onde o crédito foi gerado E onde o desconto foi usado), produto, nº do pedido, NF, tipo de movimento e status da integração.\n- Colunas do extrato: data/hora, tipo, empresa, filial, RCA, gerente, equipe, cliente, produto, quantidade, preço-base, preço negociado, valor FLEX, pedido FV, pedido Huram, NF, situação da integração, saldo antes/depois, motivo e vínculo crédito→uso.\n- Botão "Gerar relatório" (ao lado de "Filtros") considerando TODOS os registros dos filtros (inclusive outras páginas), com dois modelos: (a) resumo gerencial por RCA e (b) extrato detalhado; exportação em PDF (janela de impressão), Excel (xlsx) e CSV.\n- Ajuste manual de saldo, restrito a perfis autorizados (nunca RCA), com motivo obrigatório e registro de valor, responsável e saldo antes/depois.\n- Bloco de configuração FLEX (visível e acionável SOMENTE para usuário SUP): toggle "Flex acumula" e campo "Limite de FLEX por item (%)" (padrão 10, aceita 0,01 a 100) com botão "Salvar limite"; para não-SUP o bloco não é renderizado (não aparece desabilitado).\n- Leitura da configuração da empresa ativa via GET /backend/v1/erp/flex-config?empresa_id= e gravação via POST /backend/v1/erp/flex-config.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- "Conta do representante": o saldo pertence ao RCA, não ao cliente — o mesmo saldo é usável em clientes diferentes elegíveis.\n- Indicadores separados para previsto (reserva) × reservado × efetivado (FLEX gasto): o mesmo desconto nunca é contado duas vezes — a reserva é convertida em débito apenas no faturamento.\n- Idempotência por external_id: reenvios do Avatar FV não duplicam créditos/débitos (índice único em flex_movements.external_id).\n- Atomicidade: reserva de saldo executa em transação — dois pedidos simultâneos não gastam o mesmo saldo.\n- Faturamento parcial: converte reserva → débito proporcional ao faturado e libera o restante da reserva.\n- Rejeição/cancelamento/devolução: estorno vinculado ao movimento original, com motivo, preservando os movimentos originais no extrato.\n- Pedido com liberação comercial pendente (tela Liberações comerciais, Rotinas): a reserva é recusada (409 pending_commercial_release) antes de autorizar.\n- Ajuste manual exige motivo e grava saldo antes/depois; RCA não ajusta conta.\n- "Flex acumula" (empresas.flex_acumula, migração 0383): com o acúmulo ativado, o crédito FLEX não utilizado pelo RCA acumula para o período seguinte. Flag POR EMPRESA, alterável SOMENTE por usuário SUP.\n- "Limite de FLEX por item (%)" (empresas.flex_percent_limite, migração 0386): valor máximo de FLEX aplicável a cada item, em porcentagem do valor do item (pra cima OU pra baixo), padrão 10 quando a empresa não tem valor configurado. Gravado POR EMPRESA e usado como limite da validação de FLEX tanto na digitação interna do Pedido de Venda quanto na API do Avatar FV (movimento acima do limite é recusado com 422, nada gravado).\n- Tela nasce vazia: sem dados de exemplo.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. Venda acima do preço-base no Avatar FV gera crédito: FV chama /backend/v1/flex/credit (tipo "gerado").\n2. Quando a liberação comercial autoriza, chama-se o mesmo endpoint com tipo "liberado".\n3. No uso do FLEX como desconto em item de pedido, o FV chama /backend/v1/flex/reserve, que valida saldo disponível e cria a reserva.\n4. No faturamento, /backend/v1/flex/convert converte reserva em débito proporcional ao faturado e libera o restante.\n5. Em rejeição/cancelamento/devolução, /backend/v1/flex/release estorna vinculado ao movimento original.\n6. O painel e o extrato desta tela refletem os movimentos em tempo quase real; o saldo nunca é recalculado no front-end.\n7. Configuração FLEX (bloco SUP): ao trocar a empresa ativa, a tela carrega flex_acumula e flex_percent_limite via GET /backend/v1/erp/flex-config; o toggle grava imediatamente via POST (mesma rota) e o limite grava pelo botão "Salvar limite" (POST enviando empresa_id, flex_acumula e flex_percent_limite). Falha de gravação reverte o valor exibido ao anterior com toast de erro.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `flex_accounts` (saldo por empresa+filial+RCA) e `flex_movements` (ledger, migração 0370).\n- Cadastros reutilizados: empresas, filiais, RCA/gerente/equipe (representantes), clientes (partners), produtos, pedidos e NF.\n- Endpoints: /backend/v1/flex/balance, /reserve, /convert, /release, /credit, /adjust, /report-issue (pocketbase/hooks/flex_api.js).\n- Configuração FLEX: GET/POST /backend/v1/erp/flex-config (pocketbase/hooks/flex_saldo_api.js), lendo/gravando empresas.flex_acumula e empresas.flex_percent_limite.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Avatar FV: consulta de saldo, reserva por item na confirmação do pedido, conversão no faturamento e estorno em rejeição/cancelamento/devolução. Se o Huram estiver indisponível, o FV salva o pedido como rascunho com FLEX pendente e reenvia depois (o external_id evita duplicação).\n- Tela Liberações comerciais (Rotinas): pendência de liberação bloqueia a reserva antes da autorização.\n- Editor de Pedido de Venda (/admin/vendas/pedidos): lê o mesmo GET /flex-config para aplicar o limite por item da empresa na digitação interna.',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Acesso pela permissão comercial (menu Comercial).\n- RCA consulta apenas a própria conta (endpoints recusam rca_id diferente do usuário autenticado).\n- Gerente/supervisor consulta as contas de sua equipe; gestão consulta e exporta dentro da empresa/filial sob responsabilidade.\n- Ajuste manual restrito a perfis autorizados — RCA nunca ajusta (403).\n- Toggle "Flex acumula" e "Limite de FLEX por item (%)": visíveis e alteráveis SOMENTE por usuário SUP (o bloco de configuração nem é renderizado para outros perfis).',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: `SaldoFlexScreen` (src/components/commercial/saldo-flex-screen.tsx).\n- Serviços: `src/services/flex.ts` e `src/services/flex-report.ts`.\n- Migração: `0370_flex_balance.js`; hooks: `pocketbase/hooks/flex_api.js` e `pocketbase/hooks/flex_saldo_api.js` (rotas /backend/v1/erp/flex-saldo, /flex-movimento e /flex-config).\n- Campos de configuração: empresas.flex_acumula (migração 0383) e empresas.flex_percent_limite (migração 0386).',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Saldo insuficiente: recusa 409 com saldo disponível e valor solicitado.\n- Pendência de liberação comercial: 409 pending_commercial_release com o id da solicitação.\n- Falhas de integração marcada no movimento (integration_status=falha) via /flex/report-issue, com reprocessamento/conciliação pelo extrato; só concluída com confirmação do outro sistema.\n- 401 no flex-config: requisição sem sessão (sem token) a GET ou POST /backend/v1/erp/flex-config responde 401 "Autenticação obrigatória"; a tela carrega a configuração apenas com usuário logado.\n- 403 no flex-config: POST /backend/v1/erp/flex-config por perfil não-SUP responde 403 "Somente usuário SUP pode alterar a flag Flex acumula" — o front reverte o valor exibido e mostra toast de erro.\n- 400: POST sem empresa_id; empresa inexistente responde 404. Falha de leitura da configuração mantém o limite exibido em 10 (padrão) e permite fechar o carregamento sem bloquear a tela.',
    },
  },
  '/admin/comercial/liberacoes-cadastros': {
    route: '/admin/comercial/liberacoes-cadastros',
    title: 'Liberações de Cadastros Avatar FV',
    moduleGroup: 'Comercial',
    docVersion: '1.1.0',
    lastUpdated: '2026-11-29',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Fila de liberação dos cadastros de clientes enviados pelos RCAs pelo aplicativo Avatar FV. O comercial do Huram analisa a ficha completa de cada solicitação (dados gerais, endereço e fiscal/tributários), podendo ajustar o que for preciso antes de decidir: aprovar (cria o parceiro/cliente oficial no Huram com os dados ajustados) ou recusar (com motivo obrigatório).',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Três abas com contagem em tempo real: Pendentes, Aprovadas e Recusadas.\n- Cards de cadastro com razão social, fantasia, tipo de parceiro, documento (CPF/CNPJ), cidade/UF e RCA de origem (nome ou código).\n- Botão "Analisar" em cada card pendente (ao lado de Aprovar e Recusar): abre a ficha completa do cadastro enviado pelo RCA, organizada em Dados Gerais (razão social/nome, fantasia, tipo de documento, CNPJ/CPF, e-mail, telefone), Endereço (CEP, logradouro, número, bairro, cidade, UF) e Dados Fiscais e Tributários (inscrição estadual, observações), além do cabeçalho com RCA, empresa/filial e data de envio.\n- Análise editável: todos os campos listados são ajustáveis pelo comercial; a aprovação dentro da análise grava os dados ajustados no parceiro criado e de volta no registro `avatar_cadastros` (a ficha reflete exatamente o que foi liberado).\n- Aprovar (no card ou na análise): cria o parceiro/cliente na coleção `partners` do Huram e marca o registro como aprovado, gravando o partner_id no cadastro do Avatar FV.\n- Recusar (no card ou na análise): motivo obrigatório (bloqueia confirmação sem texto); grava status recusado e o motivo.\n- Botão "Atualizar" para recarregar a fila; cadastros recusados exibem o motivo; aprovados exibem o partner_id criado.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- A fila nasce vazia (sem dados de exemplo); os registros entram quando o RCA envia o cadastro pelo Avatar FV via integração servidor-para-servidor.\n- Aprovar cria o parceiro apenas uma vez: se o cadastro já tem partner_id, o status é atualizado sem criar duplicado.\n- Na análise, a aprovação exige razão social e documento (CNPJ/CPF) preenchidos; sem isso o botão de aprovar fica desabilitado.\n- Aprovar dentro da análise grava os dados ajustados: o parceiro nasce com o que o comercial conferiu, e os mesmos ajustes são persistidos em `avatar_cadastros`.\n- Recusa exige motivo preenchido; sem motivo a confirmação é bloqueada com aviso (no card e dentro da análise).\n- Sair da análise sem decidir ("Fechar sem decidir" ou Escape) mantém o cadastro pendente e intacto — nenhum campo é gravado.\n- Campos como regime tributário e CNAE não fazem parte do registro enviado pelo Avatar FV; quando existirem no futuro do parceiro, completam-se no Cadastro Oficial de Clientes.\n- Cadastros sem status reconhecido são tratados como pendentes.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O RCA cadastra o cliente no Avatar FV; o cadastro chega à coleção `avatar_cadastros` com status pendente.\n2. O comercial abre esta tela pelo menu Comercial e revisa os cards da aba Pendentes.\n3. Em "Analisar", confere a ficha completa (dados gerais, endereço e fiscal/tributários) e ajusta o que for preciso; as alterações ficam apenas no formulário até a decisão.\n4. Ao aprovar na análise, o parceiro/cliente é criado no Huram (`partners`) COM os dados ajustados, o cadastro recebe os ajustes + partner_id + status aprovado, e o diálogo fecha.\n5. Ao recusar na análise, o motivo é obrigatório e o cadastro vai para a aba Recusadas com o motivo registrado.\n6. Aprovar/Recusar direto no card continua disponível, sem passar pela ficha.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `avatar_cadastros` (fila de cadastros do Avatar FV, com created/updated autodate) e `partners` (parceiros/clientes oficiais do Huram).',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Avatar FV (app de força de vendas em outro backend): envia os cadastros pela API v2 (`/backend/v1/erp/cadastros` POST/GET, header X-Avatar-Token, hooks avatarfv_api_v2.js; aprovação/recusa também disponíveis por rota em avatarfv_cadastros_actions.js).\n- Cadastro Oficial de Clientes (`/admin/comercial/clientes`): o parceiro criado aqui entra na carteira de clientes oficial.',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Acesso pela permissão comercial `canViewSales(role)` (SUP, COMERCIAL, DIRETORIA).',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes `ScreenLiberacoesCadastrosAvatar` (src/components/commercial/screens/screen-liberacoes-cadastros.tsx) e `LiberacoesAnaliseDialog` (src/components/commercial/screens/liberacoes-analise-dialog.tsx).\n- Hooks backend: `avatarfv_api_v2.js` e `avatarfv_cadastros_actions.js`.\n- Hooks front-end: `useBrand`, `useToast`, client `pb`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Falha ao carregar a fila exibe toast de erro com a mensagem do backend.\n- Falha na aprovação (ex.: parceiro duplicado ou erro de rede) exibe toast explicativo e mantém o cadastro pendente (com ou sem análise).\n- Aprovação na análise sem razão social ou documento preenchidos fica bloqueada no próprio diálogo.\n- Recusa sem motivo é bloqueada com toast antes de qualquer gravação (no card e dentro da análise).',
    },
  },
}
