import type { ScreenDocEntry } from './types'

export const CADASTROS_SCREEN_DOCS: Record<string, ScreenDocEntry> = {
  '/admin/cadastros/empresas': {
    route: '/admin/cadastros/empresas',
    title: 'Cadastro de Empresas',
    moduleGroup: 'Organização',
    docVersion: '1.9.0',
    lastUpdated: '2026-11-30',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Gerenciar as empresas (pessoas jurídicas emissoras) do grupo, mantendo razão social, nome fantasia, CNPJ, tipo de unidade (Matriz/Filial) e situação, servindo de base para o isolamento multiempresa do ERP.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Listagem via JetroTable com código, nome (com razão social como subtítulo), CNPJ, unidade (badge Matriz/Filial com indicação da matriz vinculada), data de cadastro, situação e responsável.\n- Coluna "Ações" fixa à direita (sticky), sempre visível mesmo com rolagem horizontal da tabela; é excluída automaticamente das exportações (Excel/PDF).\n- Ações por linha: Visualizar, Editar, Duplicar, Ativar/Inativar e Excluir. "Editar" abre o CadastroFormDialog em modo edição com todos os campos preenchidos (incluindo CNPJ com busca automática, unidade e situação), salvando pelo mesmo fluxo do "Novo Cadastro"; a lista reflete o valor novo sem recarregar a página (reload + realtime).\n- Busca por código, nome, CNPJ ou razão social e filtro de status (Todos/Ativo/Inativo).\n- Botão "Baixar Modelo Excel", "Importar Excel" (com prévia e validação) e "Exportar".\n- Botão "Novo Cadastro" abre o mesmo formulário em modo criação.\n- Upload de logomarca no diálogo: os campos de arquivo "Logo" (logo) e "Logo Oficial da Marca" (marca_logo) enviam o arquivo binário real via multipart/form-data (PocketBase grava na coleção empresas); ao reabrir o cadastro, o nome do arquivo gravado é exibido ao lado do botão "Escolher arquivo". Editar sem escolher novo arquivo preserva a logo atual (o campo é omitido do payload — nunca é enviado o nome como texto). A marca_logo alimentam a lupa do login (logo redonda da empresa) e o herdeiro de identidade visual das filiais.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- CNPJ validado com dígitos verificadores; o formulário oferece busca automática de dados públicos pelo CNPJ.\n- O responsável pelo registro é gravado automaticamente no primeiro cadastro (responsible_user).\n- Filiais podem estar vinculadas a uma empresa matriz (matriz_id).\n- Isolamento multiempresa: empresas é coleção de contexto organizacional e respeita o vínculo do usuário autenticado.\n- Empresas do grupo Gran Romano compartilham a mesma identidade visual: as filiais herdando da matriz Gran Romano as cores da marca (marca_cor_primaria #4A2E1B, marca_cor_secundaria #C69B45, marca_cor_complementar #8B5A2B) e o mesmo nome fantasia (GRAN ROMANO); o que diferencia cada filial no trocador de empresas é o campo marca_nome_exibicao (ex.: "GR FILIAL SP - 12").\n- A migração 0328 cadastrou a filial "GR FILIAL SP - 12" (São Paulo/SP) a partir dos dados do Cadesp (razão social GR INDUSTRIA DE ALIMENTOS S/A, nome fantasia GRAN ROMANO, CNPJ 33516806000277, IE 162545386113, RUA VILA DE AROUCA 315, SITIO BARROCADA, SAO PAULO/SP, CEP 02285020), vinculada à matriz Gran Romano (matriz_id) e ativa. A migração é idempotente: se já existir registro com o mesmo CNPJ, completa/atualiza o registro em vez de duplicá-lo.\n- A migração 0330 cadastrou a filial "GR COMÉRCIO - FILIAL 10" (Colatina/ES) a partir do Comprovante de Inscrição CNPJ da Receita (razão social GR COMERCIO DE ALIMENTOS LTDA, nome fantasia GRAN ROMANO, CNPJ 33531059000165, ESVC AS MARGENS DA ES 357 S/N KM 67, BAUNILHA, COLATINA/ES, CEP 29715000, e-mail FINANCEIRO@GRANROMANO.COM.BR, telefone (11) 3569-1665), vinculada à matriz Gran Romano (matriz_id) e ativa. Idempotente pelo mesmo critério da 0328 (mesmo CNPJ, raiz 33531059, código GR-FILIAL-10 ou razão social — atualiza em vez de duplicar).\n- A IE da filial "GR COMÉRCIO - FILIAL 10" é preenchida com 83562320 (gravada sem pontuação, mesmo formato das demais empresas, ex.: GR FILIAL SP - 12 com IE 162545386113) pela migração 0331, que localiza a empresa pelo código GR-FILIAL-10 ou pelo CNPJ (pontuado, não pontuado ou raiz) e altera apenas o campo inscricao_estadual — nome de exibição, cores da marca, vínculo de matriz e config fiscal permanecem intocados. A migração é idempotente: se a IE já for 83562320, nada é alterado.\n- A migração 0332 renomeou o marca_nome_exibicao da matriz Gran Romano (que emite NF-e com o CNPJ raiz 33516806000196) para "GR INDÚSTRIA ES - FILIAL 11" — é PROVISÓRIO, o usuário vai confirmar se o documento enviado era realmente o da matriz.\n- A migração 0333 aplica a MESMA regra condicional à empresa ELDORADO MATRIZ (Eldorado Distribuicao de Bens de Consumo e de Higiene Pessoal Ltda., CNPJ 45.143.101/0001-50, IE 83862021, Matriz, ativa, Serra/ES — Avenida Porto Canoa, S/N, Lote A3C2 Modulo 1 e 2 Sala 02, Porto Canoa, CEP 29168345), que NÃO é do grupo Gran Romano: busca antes por CNPJ (pontuado, não pontuado ou raiz 45143101), código DEC-ELDORADO ou nome de exibição; se já existir, atualiza APENAS o marca_nome_exibicao para "ELDORADO MATRIZ" (IE só se o campo estiver vazio — IE diferente não é sobrescrita e nada mais muda); se não existir, cria a empresa com cores próprias NEUTRAS (#003DA5 azul / #D4AF37 dourado / #F5B324 âmbar), que não são as cores do grupo Gran Romano (#4A2E1B/#C69B45/#8B5A2B), e logomarca via fallback front-end (use-brand.tsx reconhece DEC-ELDORADO). Idempotente: nada muda se o nome de exibição já for "ELDORADO MATRIZ". As 4 filiais listadas no documento (0002-30 BA Eunápolis, 0003-11 ES Serra, 0004-00 ES Serra, 0005-83 MG Contagem) NÃO são cadastradas por esta migração — o usuário pediu apenas a matriz.\n- A migração 0334 cadastrou a filial "ELDORADO FILIAL - 45.143.101/0003-11" (Serra/ES) a partir do Comprovante de Inscrição CNPJ da Receita (razão social ELDORADO DISTRIBUICAO DE BENS DE CONSUMO E DE HIGIENE PESSOAL LTDA, CNPJ 45.143.101/0003-11 gravado sem pontuação, Avenida Porto Canoa S/N — Lote A3C2 Modulo 1 e 2 Sala 04, Porto Canoa, Serra/ES, CEP 29168345, e-mail contato@deceldorado.com.br, telefone (27) 3300-1821, Filial, ativa), vinculada à ELDORADO MATRIZ (matriz_id 0jcxfj3r9a7gogd) e herdando as MESMAS cores azul/douradas da matriz (marca_cor_primaria #003DA5, marca_cor_secundaria #D4AF37, marca_cor_complementar #F5B324) e a mesma logomarca (fallback oficial do front-end use-brand.tsx, que reconhece a marca pelo código DEC-* da empresa). IE (inscricao_estadual) fica VAZIA: a filial é ISENTA — não possui Inscrição Estadual — e a coleção empresas não tem campo indicador de isenção; a ausência do valor é a marcação de isenta. Idempotente pelo mesmo padrão condicional das 0328/0330/0333, com UMA diferença deliberada: a busca de duplicidade NÃO usa a raiz do CNPJ ("45143101") sem qualificador, porque matriz e filial compartilham a mesma raiz — filtrar só pela raiz traria a ELDORADO MATRIZ e impediria a criação da filial; a busca é por CNPJ pontuado/não pontuado, código DEC-FILIAL-03 ou nome de exibição. Se já existir, apenas garante o nome de exibição e o vínculo de matriz — nunca duplica. SEM config fiscal Focus NFe (mesma regra das demais filiais — criar na tela fiscal quando for emitir NF).\n- A migração 0355 cadastrou a empresa "RBJ OPERAÇÕES LOGÍSTICAS" (RBJ Operacoes Logisticas LTDA, CNPJ 53.775.371/0001-01 gravado sem pontuação, IE 84219270, Matriz, ativa, Avenida Porto Canoa, S/N — Lote A3C2 Modulo 1 e 2 Sala 01, Porto Canoa, Serra/ES, CEP 29168345), marca PRÓPRIA que NÃO pertence ao grupo Gran Romano nem à Eldorado: possui paleta própria amostrada da logomarca (marca_cor_primaria #4C9A2A (verde sóbrio — escurecido do verde lima #6EC531 original da logomarca pela migração 0356 a pedido do usuário, que achou o tom fluorescente demais para interface), marca_cor_secundaria #29B6E8 azul claro, marca_cor_complementar #132A47 azul-marinho do texto) e logomarca via fallback oficial do front-end (use-brand.tsx reconhece códigos que contêm "RBJ", usando a versão HORIZONTAL da logo — a quadrada fica como asset reserva). E-mail e telefone ficam VAZIOS de propósito: estão mascarados no Comprovante de Inscrição da Receita (ca****@****.com.br, (11) 498****-****) e não são inventados. Idempotente pelo mesmo padrão condicional das 0328/0330/0334: busca por CNPJ pontuado/não pontuado, código "RBJ" ou nome de exibição — NUNCA pela raiz "53775371" sozinha, pois matriz e filial podem compartilhar a raiz; se já existir, apenas garante o nome de exibição e completa dados faltantes — nunca duplica. SEM config fiscal Focus NFe (criar na tela fiscal quando for emitir NF).',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O usuário acessa Cadastros > Empresas no menu lateral.\n2. Para editar, clica no ícone de lápis (Editar) na linha desejada; o cadastro abre em dialog já preenchido.\n3. Altera os dados e clica em Salvar; o registro é atualizado via updateCadastroFormData e a listagem é recarregada (inclusive via realtime).\n4. Para criar, clica em "Novo Cadastro"; para carga em lote, usa "Baixar Modelo Excel" + "Importar Excel".',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleção PocketBase: `empresas` (via `listCadastros`/`createCadastroFormData`/`updateCadastroFormData` em `src/services/cadastros.ts`).\n- Seed de empresas do grupo via migrações em `pocketbase/migrations/` (ex.: 0279 para as matrizes Dec Eldorado e Gran Romano, 0328 para a filial GR FILIAL SP - 12, 0330 para a filial GR COMÉRCIO - FILIAL 10, 0333 para a ELDORADO MATRIZ, 0334 para a filial ELDORADO FILIAL - 45.143.101/0003-11, 0335 para a RBJ OPERAÇÕES LOGÍSTICAS).',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Serviço de busca de dados por CNPJ (`src/services/cnpj-service.ts`).\n- Motor único de importação Excel (`src/services/excel-import-service.ts`).\n- Realtime PocketBase (`useRealtime`) para atualização da listagem.',
    },
    permissions: {
      title: 'Permissões',
      content: 'Acesso conforme perfil de Cadastros/Configurações (`canViewConfiguracoes(role)`).',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: `CadastroStandardScreen`, `CadastroFormDialog`, `ExcelImportDialog`, `JetroTable`.\n- Configuração: `cadastros-config.ts` (key `empresas`, coleção `empresas`).',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Falhas de listagem exibem lista vazia; falhas de gravação exibem toast de erro com a mensagem retornada pelo PocketBase, sem fechar o formulário.\n- Importação reporta erros linha a linha na prévia (CNPJ inválido, duplicidade).',
    },
  },

  '/admin/cadastros/filiais': {
    route: '/admin/cadastros/filiais',
    title: 'Cadastro de Filiais',
    moduleGroup: 'Organização',
    docVersion: '1.3.0',
    lastUpdated: '2026-04-14',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Gerenciar as filiais operacionais vinculadas às empresas matrizes do grupo Huram, mantendo dados cadastrais de localização, CNPJ, inscrição estadual, contatos e responsabilidade administrativa.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Listagem completa de filiais com código sequencial, nome da filial, empresa matriz vinculada, CNPJ, situação (Ativo/Inativo) e responsável.\n- Filtro por status e busca rápida por nome, código ou CNPJ.\n- Formulário padrão via CadastroFormDialog com campos: Empresa Matriz, CNPJ, Inscrição Estadual, Endereço, Cidade, Estado, Telefone e Responsável.\n- Botão "Baixar Modelo Excel": geração de planilha .xlsx oficial da tela, contendo aba "Dados" com cabeçalho destacado e linhas de exemplo realistas, além da aba "Instruções" com regras de preenchimento e dicionário de campos.\n- Botão "Importar Excel": upload de arquivo .xlsx, validação linha a linha prévia antes da gravação (campos obrigatórios, CNPJ válido com dígito verificador, duplicados na planilha e no banco de dados, vínculo com empresa existente), prévia em duas listas (válidos × erros legíveis) e gravação em lotes (chunks) com auditoria na coleção audit_logs.\n- Exportação de dados para Excel e ações de visualização, edição, duplicação e ativação/inativação.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Toda filial deve possuir vínculo com uma Empresa Matriz cadastrada.\n- O CNPJ informado deve possuir 14 dígitos e dígitos verificadores válidos conferidos pelo algoritmo oficial da Receita Federal (módulo 11).\n- Importação estritamente aditiva: apenas cria novos registros, nunca altera ou exclui dados preexistentes.\n- Duplicidades de CNPJ ou Código contra o banco ou dentro da mesma planilha são bloqueadas na prévia e ignoradas na gravação.\n- O isolamento multiempresa e as permissões de acesso respeitam o contexto do usuário autenticado.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O operador acessa Cadastros > Filiais no menu lateral.\n2. Para carga em lote, clica em "Baixar Modelo Excel" e preenche os dados conforme as orientações.\n3. Clica em "Importar Excel", seleciona a planilha .xlsx e aguarda a validação automática.\n4. O sistema exibe o painel de prévia com registros válidos e linhas com erro detalhado linha a linha.\n5. O operador clica em "Confirmar Importação", gravando em lotes e registrando o log em audit_logs.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content: '- Coleção PocketBase: `filiais`.\n- Auditoria de importação: `audit_logs`.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Motor único de importação Excel (`src/services/excel-import-service.ts`) com biblioteca xlsx.\n- Validador oficial de CNPJ (`src/services/cnpj-service.ts`).\n- Registro central de auditoria (`src/services/audit-logs.ts`).',
    },
    permissions: {
      title: 'Permissões',
      content: 'Acesso conforme perfil de Cadastros/Configurações (`canViewConfiguracoes(role)`).',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: `CadastroStandardScreen`, `ExcelImportDialog`, `CadastroFormDialog`, `JetroTable`.\n- Configuração: `cadastros-config.ts` (key `filiais`).',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Prévia clara com linhas de erro apontando o motivo exato (ex: CNPJ inválido, empresa inexistente, duplicidade).\n- Permite corrigir a planilha e reenviar antes de efetivar a gravação.',
    },
  },

  '/admin/cadastros/parceiros': {
    route: '/admin/cadastros/parceiros',
    title: 'Cadastro de Parceiros (Clientes e Fornecedores)',
    moduleGroup: 'Pessoas',
    docVersion: '1.3.0',
    lastUpdated: '2026-12-09',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Unificar em uma única tela o cadastro de clientes e fornecedores (parceiros comerciais), com CNPJ/CPF e flags independentes de Cliente e Fornecedor, servindo de base única para pedidos de venda, compras e faturamento.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Listagem via JetroTable com código, razão social/nome (com nome fantasia como subtítulo), tipo de pessoa, CPF/CNPJ, cidade/UF, coluna "Perfil" com badges das flags (Cliente em verde, Fornecedor em dourado; "—" quando nenhuma flag marcada), status e restrição financeira.\n- Filtro segmentado Todos/Clientes/Fornecedores: "Clientes" lista apenas registros com a flag cliente marcada e "Fornecedores" apenas com a flag fornecedor marcada — um parceiro com ambas as flags aparece nas duas listas.\n- Filtros adicionais: busca por nome, CPF/CNPJ, e-mail ou telefone, pessoa física/jurídica, status (ativo/inativo), restrição financeira, cidade e estado, com botão "Limpar filtros".\n- Botão "Novo Parceiro" abre o formulário em dialog; o lápis na linha abre o mesmo formulário em edição.\n- Formulário com checkboxes "Cliente" e "Fornecedor" independentes (ambos podem ficar marcados ao mesmo tempo), tipo de pessoa PF/PJ, campos de pessoa física (PartnerPfFields) ou jurídica (PartnerPjFields), responsáveis comerciais (RCA, Televendas, Responsável Digital), observações e switch Ativo.\n- Responsáveis Comerciais (v1.2.0): os selects RCA, Televendas e Responsável Comercial Digital (B2B/B2C) listam os CADASTROS de representantes e vendedores em si (nome + código, ex.: "Daniella (0005)") — e não os usuários responsáveis pelo cadastro deles. O RCA de um parceiro é o representante/vendedor cadastrado (coleções `representantes`/`vendedores`), mesmo que vários cadastros apontem para o mesmo usuário responsável (campo responsible_user). A fonte é a rota autenticada GET /backend/v1/commercial-users (hook pocketbase/hooks/commercial-users-list.js), que devolve um item por registro ATIVO dessas coleções (id do registro, código, nome, e-mail, tipo e o usuário responsável vinculado preservado), ordenado por nome; nunca lista todos os usuários do sistema. Escopo por empresa ativa: quando informada, filtra pelo vínculo do responsável (empresa_id/empresas_ids); se o recorte não casar ninguém, devolve a lista global (legados). Enquanto carrega, exibe "Carregando…"; sem representantes/vendedores cadastrados, exibe "Nenhum representante ou vendedor cadastrado para esta empresa." e mantém apenas a opção "Nenhum". Um valor já salvo no parceiro que saiu da lista (cadastro inativado) continua exibido para não ser apagado sem intenção. Edição exigindo canEditCommercialResponsibles + canEditPartners.\n- Quando a flag Cliente está marcada: e-mail e senha são obrigatórios na criação, o botão Financeiro abre o diálogo financeiro do parceiro e o botão Bloquear/Desbloquear cliente fica disponível (edição).\n- Controles de restrição financeira e histórico disponíveis na edição; exportação da listagem para Excel.\n- Código oficial do parceiro: numérico sequencial de 4 dígitos (ex.: 0001), sem prefixo, gerado no backend pelo contador atômico da coleção `numerations` (sequência única "clientes" para todos os tipos de parceiro, reposicionada pelo maior número já gravado); códigos antigos com prefixo continuam exibidos como estão.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- As flags cliente e fornecedor são booleanos independentes na coleção `partners`: um parceiro pode ser só cliente, só fornecedor ou ambos (cliente e fornecedor marcados).\n- O campo texto partner_type é derivado automaticamente das flags apenas para compatibilidade com consumidores legados: cliente marcado → "Cliente"; sem cliente mas com fornecedor → "Fornecedor"; nunca fica vazio.\n- Para novo parceiro com flag Cliente marcada, e-mail e senha são obrigatórios; ao salvar, é criado o vínculo de acesso (client_id) via createClientForPartner.\n- Coleção `clients` é de autenticação e não faz parte deste cadastro; a base unificada é exclusivamente `partners`.\n- Migração 0327 fez o backfill: registros com partner_type "Cliente" receberam cliente=true e "Fornecedor" receberam fornecedor=true.\n- Restrição financeira e bloqueio de cliente são por registro, com histórico e responsável.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O usuário acessa Cadastros > Parceiros no menu lateral.\n2. Para criar, clica em "Novo Parceiro", preenche os dados, marca os checkboxes Cliente e/ou Fornecedor e salva; o registro entra na listagem via realtime.\n3. Para editar, clica no lápis da linha; o dialog abre preenchido com as flags atuais marcadas.\n4. Usa o filtro segmentado Todos/Clientes/Fornecedores para recortar a lista e a busca para localizar um parceiro específico.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleção PocketBase: `partners` (via getPartners/createPartner/updatePartner em `src/services/partners.ts`), com flags bool cliente/fornecedor.\n\
- Responsáveis comerciais (rca_id, televendas_id, responsavel_comercial_digital_id): CAMPOS TEXTO na coleção `partners` (migração aditiva 0403 converteu de fato os RelationField -> users em TextField — a 0400 tinha sido marcada como aplicada sem efetivar a troca de tipo, e o PocketBase rejeitava a gravação de um id de representante/vendedor num campo de relação com users com o erro "Failed to update record."). Guardam o ID do REGISTRO de `representantes`/`vendedores` enviado pelo select (rota GET /backend/v1/commercial-users, serviço `src/services/commercial-users.ts`); registros anteriores à conversão tiveram o id de user legado preservado nos campos de backup rca_id_old/televendas_id_old/responsavel_comercial_digital_id_old. Os índices idx_partners_rca/idx_partners_televendas/idx_partners_resp_digital, que referenciavam as colunas, foram removidos na 0403.\n- Vínculo de acesso do cliente: coleção `clients` (criada por createClientForPartner).\n- Financeiro e restrições do parceiro: campos JSON do próprio registro `partners`.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Consumidores da base unificada: pedido de venda (seleção de cliente filtra cliente = true), compras (seleção de fornecedor filtra fornecedor = true), cotações externas (`mk-external-quotations.ts`), workflow de cliente e marketing/trade.\n- Realtime PocketBase (`useRealtime`) para atualização da listagem.\n- Busca de dados por CNPJ nos campos de pessoa jurídica via `lookupCnpj` de `src/lib/partner-utils.ts` (rota backend `/backend/v1/cnpj/`), com diálogo de confirmação antes de sobrescrever campos já editados.',
    },
    permissions: {
      title: 'Permissões',
      content: 'Acesso conforme perfil de Cadastros/Configurações (`canViewConfiguracoes(role)`).',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: `PartnerManagement`, `PartnerFormDialog`, `PartnerListTable`, `PartnerPfFields`, `PartnerPjFields`, `PartnerFinancialDialog`, `PartnerRestrictionControls`, `PartnerResponsiblesSection`, `JetroTable`.\n- Configuração: `cadastros-config.ts` (key `parceiros`, coleção `partners`); tipos em `partner-types.ts` e `partner-shared.ts`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Falha na carga da lista exibe listagem vazia; falha ao salvar exibe a mensagem de erro no rodapé do dialog sem fechá-lo.\n- E-mail/senha ausentes para novo parceiro cliente são validados antes do envio, com mensagem no próprio formulário.',
    },
  },

  '/admin/cadastros/transportadoras': {
    route: '/admin/cadastros/transportadoras',
    title: 'Cadastro de Transportadoras',
    moduleGroup: 'Pessoas',
    docVersion: '1.3.0',
    lastUpdated: '2026-04-14',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Cadastrar operadores logísticos e transportadoras terceirizadas para expedição de pedidos e entregas intermunicipais/interestaduais.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Gestão cadastral completa: Razão Social, Nome Fantasia, CNPJ, Telefone, E-mail, Tipo de Transporte, Regiões Atendidas e Prazo Médio (dias).\n- Botão "Baixar Modelo Excel": planilha .xlsx customizada para transportadoras com colunas obrigatórias destacadas (*), aba de Instruções e 2 exemplos de frotas rodoviárias/fracionadas.\n- Botão "Importar Excel": motor com validação rigorosa de CNPJ (dígitos verificadores), e-mail, duplicidade no arquivo e no banco, prévia visual e gravação em chunks com log de auditoria.\n- Listagem via JetroTable com ordenação, busca rápida e exportação.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Razão Social e CNPJ são campos obrigatórios.\n- Validação matemática de CNPJ com dígito verificador.\n- Transportadoras já existentes no sistema (mesmo CNPJ ou Código) são ignoradas com aviso de duplicidade e não são sobrescritas.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O usuário baixa a planilha modelo pela tela de transportadoras.\n2. Informa razão social, CNPJ e regiões atendidas.\n3. Faz o upload da planilha; o sistema valida formatos, CNPJ e duplicidades.\n4. Na confirmação, o motor cria os registros na coleção `transportadoras` e gera o registro em `audit_logs`.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content: '- Coleção PocketBase: `transportadoras`, `audit_logs`.',
    },
    integrations: {
      title: 'Integrações',
      content: '- Motor de importação Excel (xlsx), validação de CNPJ e auditoria corporativa.',
    },
    permissions: {
      title: 'Permissões',
      content: 'Acesso liberado a operadores comerciais/logísticos e perfil SUP.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- `CadastroStandardScreen`, `ExcelImportDialog`, `excel-import-service.ts`, `cadastros-config.ts`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- CNPJ incorreto é destacado com mensagem amigável no painel de prévia sem travar a importação dos demais registros válidos.',
    },
  },

  '/admin/cadastros/vendedores': {
    route: '/admin/cadastros/vendedores',
    title: 'Cadastro de Vendedores',
    moduleGroup: 'Pessoas',
    docVersion: '1.3.0',
    lastUpdated: '2026-04-14',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Administrar a equipe de vendas direta (interna e externa), parâmetros de comissionamento, região de atuação e supervisão comercial.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Registro de vendedores com CPF/CNPJ, tipo (Interno/Externo), região, supervisor, percentual de comissão, telefone e e-mail.\n- Botão "Baixar Modelo Excel" com exemplos de vendedores internos e externos, opções de seleção e instruções de preenchimento.\n- Botão "Importar Excel" com validação completa de CPF/CNPJ (dígitos verificadores), e-mail, duplicidade e prévia em duas listas antes de gravar em lotes.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Validação de CPF (11 dígitos) ou CNPJ (14 dígitos) com cálculo de dígito verificador.\n- Tipo de vendedor restrito às opções válidas ("Interno" ou "Externo").\n- Importação estritamente aditiva com isolamento de dados.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O gestor comercial baixa o modelo de vendedores em Excel.\n2. Preenche os dados dos vendedores da equipe e anexa a planilha na tela.\n3. Valida a lista prévia e confirma a importação com auditoria.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content: '- Coleção PocketBase: `vendedores`, `audit_logs`.',
    },
    integrations: {
      title: 'Integrações',
      content: '- Motor único de importação Excel com rastreabilidade em `audit_logs`.',
    },
    permissions: {
      title: 'Permissões',
      content: 'Acesso restrito ao módulo Comercial e administradores SUP.',
    },
    dependencies: {
      title: 'Dependências',
      content: '- `CadastroStandardScreen`, `ExcelImportDialog`, `cadastros-config.ts`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Documento inválido (CPF/CNPJ incorreto) e duplicidade são sinalizados com a linha exata da planilha.',
    },
  },

  '/admin/cadastros/representantes': {
    route: '/admin/cadastros/representantes',
    title: 'Cadastro de Representantes',
    moduleGroup: 'Pessoas',
    docVersion: '1.4.0',
    lastUpdated: '2026-04-14',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Gerenciar representantes comerciais autônomos e pessoas jurídicas credenciadas para prospecção e vendas regionais.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Gestão de representantes: Razão/Nome, CPF/CNPJ, tipo (Comercial/Técnico), região de atendimento, supervisor, comissão, telefone e e-mail.\n- Código do representante GERADO AUTOMATICAMENTE: numérico sequencial de 4 dígitos (ex.: 0003), sem letras e sem prefixo, pré-preenchido e travado (não editável) ao abrir o cadastro novo; em edição e visualização o código definitivo é exibido também como não editável.\n- Botão "Baixar Modelo Excel" gerando planilha com orientações, regras e exemplos.\n- Botão "Importar Excel" com verificação de CPF/CNPJ, formatos, detecção de duplicados no banco e na planilha e tela de prévia dividida entre válidos e erros.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Código sequencial automático: gerado pelo backend na rota `/backend/v1/cadastro-code/representantes/next` (contador atômico na coleção `numerations`, document_type "representantes"), já RESERVADO na abertura do formulário — o código exibido é exatamente o gravado ao salvar. Contador reposicionado pelo maior código no padrão oficial (4 dígitos numéricos puros); códigos fora do padrão (ex.: CNPJ digitado à mão) não o influenciam e números já usados nunca se repetem. Se a rota falhar, o cadastro não permite digitar código: o salvamento é bloqueado com mensagem clara e o usuário deve reabrir o formulário.\n- Validação algorítmica de CPF/CNPJ com dígito verificador.\n- Opções de tipo restritas a "Comercial" ou "Técnico".\n- Registros existentes são ignorados e não sobrescritos.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. Ao clicar em "Novo Cadastro", o backend gera e reserva o próximo código sequencial (só números, 4 dígitos) e o campo Código abre preenchido e travado.\n2. Preencha os demais dados e salve — o representante é gravado exatamente com o código exibido.\n3. Botão "Importar Excel": upload da planilha .xlsx, validação em lote, confirmação e geração de log em `audit_logs`.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content: '- Coleções PocketBase: `representantes`, `numerations`, `audit_logs`.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Rota backend `/backend/v1/cadastro-code/representantes/next` (hook `cadastro_code_next.js`).\n- Motor Excel `xlsx`, `cnpj-service.ts`, `audit-logs.ts`.',
    },
    permissions: {
      title: 'Permissões',
      content:
        'Comercial e perfis administrativos autorizados. A rota de geração de código exige usuário autenticado (requireAuth).',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- `CadastroStandardScreen`, `CadastroFormDialog`, `ExcelImportDialog`, `cadastros-config.ts`, `services/cadastros.ts`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Detalhamento de inconsistências linha a linha com suporte a reenvio após correção.\n- Falha na geração do código automático: mensagem clara e bloqueio do salvamento — o código nunca é digitado manualmente.',
    },
  },

  '/admin/cadastros/perfis-permissoes': {
    route: '/admin/cadastros/perfis-permissoes',
    title: 'Perfis e Permissões de Acesso',
    moduleGroup: 'Organização',
    docVersion: '1.3.0',
    lastUpdated: '2026-04-14',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Definir matriz de acessos, papéis corporativos e permissões modulares de segurança do ERP Huram.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Gestão de perfis com nome, descrição e permissões em formato estruturado (JSON).\n- Matriz unificada de permissões por módulo funcional.\n- Botões "Baixar Modelo Excel" e "Importar Excel" disponíveis EXCLUSIVAMENTE para o perfil de Superusuário (SUP), garantindo a governança de segurança.\n- Validação de unicidade e gravação auditada com logs detalhados em `audit_logs`.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Botões de importação e exportação de perfis são restritos e visíveis apenas para usuários autenticados com papel SUP.\n- Nomes de perfil duplicados são barrados na validação prévia.\n- Operação estritamente aditiva.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. Usuário com papel SUP acessa a tela de Perfis e Permissões.\n2. Pode baixar a planilha modelo .xlsx e importar perfis em lote com prévia de validação e confirmação auditada.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content: '- Coleções PocketBase: `perfis_permissoes`, `audit_logs`.',
    },
    integrations: {
      title: 'Integrações',
      content: '- Motor de importação Excel com controle estrito de RBAC/SUP.',
    },
    permissions: {
      title: 'Permissões',
      content: 'Importação/Exportação restrita estritamente ao perfil SUP.',
    },
    dependencies: {
      title: 'Dependências',
      content: '- `CadastroStandardScreen`, `ExcelImportDialog`, `cadastros-config.ts`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content: '- Bloqueio de duplicidades de nome de perfil com apontamento da linha na planilha.',
    },
  },

  '/admin/cadastros/categorias': {
    route: '/admin/cadastros/categorias',
    title: 'Cadastro de Categorias de Produtos',
    moduleGroup: 'Produtos & Serviços',
    docVersion: '1.3.0',
    lastUpdated: '2026-04-14',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Estruturar a árvore de classificação mercadológica dos itens do estoque, separando matérias-primas, insumos, produtos acabados e serviços.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Cadastro e listagem de categorias com código, nome e descrição.\n- Botão "Baixar Modelo Excel": geração de planilha .xlsx com exemplos práticos (Matérias-Primas, Produtos Acabados) e instruções.\n- Botão "Importar Excel": leitura do arquivo, validação contra duplicados no banco e no arquivo, prévia de registros e gravação em chunks auditada.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- O nome da categoria é obrigatório e único.\n- Importação estritamente aditiva: se uma categoria já existir no banco, é ignorada com status de duplicada.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        'Baixar modelo, preencher nomes e descrições, validar planilha na prévia e confirmar importação.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content: '- Coleções PocketBase: `categorias`, `audit_logs`.',
    },
    integrations: {
      title: 'Integrações',
      content: '- Motor único de importação Excel (`excel-import-service.ts`).',
    },
    permissions: {
      title: 'Permissões',
      content: 'Usuários com permissão de gestão de produtos/estoque e SUP.',
    },
    dependencies: {
      title: 'Dependências',
      content: '- `CadastroStandardScreen`, `ExcelImportDialog`, `cadastros-config.ts`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content: '- Exibição clara de categorias duplicadas no relatório de validação.',
    },
  },

  '/admin/cadastros/subcategorias': {
    route: '/admin/cadastros/subcategorias',
    title: 'Cadastro de Subcategorias',
    moduleGroup: 'Produtos & Serviços',
    docVersion: '1.3.0',
    lastUpdated: '2026-04-14',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Subdividir as categorias de produtos em famílias de itens específicas, garantindo a organização do catálogo e relatórios de vendas.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Gestão de subcategorias vinculadas à Categoria mãe correspondente.\n- Botão "Baixar Modelo Excel" com campo obrigatório de Categoria Mãe e instruções detalhadas.\n- Botão "Importar Excel" com validação de vínculo relacional: se o nome da categoria informada não existir no cadastro de Categorias, a linha é reprovada na prévia com mensagem descritiva antes da gravação.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Vínculo relacional obrigatório com Categoria mãe existente.\n- Não sobrescreve subcategorias pré-existentes.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        'Upload da planilha, validação relacional de Categoria, visualização da prévia e gravação com log em audit_logs.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content: '- Coleções PocketBase: `subcategorias`, `categorias`, `audit_logs`.',
    },
    integrations: {
      title: 'Integrações',
      content: '- Resolução relacional em `excel-import-service.ts`.',
    },
    permissions: {
      title: 'Permissões',
      content: 'Acesso conforme perfil de Cadastros/Estoque.',
    },
    dependencies: {
      title: 'Dependências',
      content: '- `CadastroStandardScreen`, `ExcelImportDialog`, `cadastros-config.ts`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content: '- Alerta imediato "Vínculo inexistente: Categoria não encontrada".',
    },
  },

  '/admin/cadastros/marcas': {
    route: '/admin/cadastros/marcas',
    title: 'Cadastro de Marcas',
    moduleGroup: 'Produtos & Serviços',
    docVersion: '1.3.0',
    lastUpdated: '2026-04-14',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Cadastrar as marcas dos fabricantes e linhas proprietárias de produtos comercializados pela empresa.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Cadastro de marcas com código, nome e descrição.\n- Botão "Baixar Modelo Excel" com modelo oficial .xlsx e aba de instruções.\n- Botão "Importar Excel" com conferência de duplicidade, formatos e prévia de validação.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Nome da marca obrigatório.\n- Não permite inclusão duplicada de marcas com mesmo nome ou código.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content: 'Download de modelo, preenchimento, upload, validação prévia e confirmação.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content: '- Coleção PocketBase: `marcas`, `audit_logs`.',
    },
    integrations: {
      title: 'Integrações',
      content: '- Motor único de importação Excel.',
    },
    permissions: {
      title: 'Permissões',
      content: 'Gestores de produto, compradores e SUP.',
    },
    dependencies: {
      title: 'Dependências',
      content: '- `CadastroStandardScreen`, `ExcelImportDialog`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content: '- Registro de inconsistências na listagem de erros da prévia.',
    },
  },

  '/admin/cadastros/unidades-medida': {
    route: '/admin/cadastros/unidades-medida',
    title: 'Unidades de Medida',
    moduleGroup: 'Produtos & Serviços',
    docVersion: '1.3.0',
    lastUpdated: '2026-04-14',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Padronizar as unidades de medida físicas utilizadas em compras, produção, estoque e faturamento fiscal (ex: UN, KG, M, L, CX).',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Cadastro com nome, descrição e abreviação oficial (sigla padronizada).\n- Botão "Baixar Modelo Excel" com exemplos oficiais (UN, KG, M).\n- Botão "Importar Excel" com validação de campos obrigatórios (nome, abreviação), duplicidade e importação auditada.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Abreviação e descrição são de preenchimento obrigatório.\n- Importação aditiva que não duplica siglas existentes.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        'Carga em lote via planilha Excel .xlsx com prévia de linhas válidas e inválidas antes da gravação.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content: '- Coleção PocketBase: `unidades_medida`, `audit_logs`.',
    },
    integrations: {
      title: 'Integrações',
      content: '- Motor único de importação Excel.',
    },
    permissions: {
      title: 'Permissões',
      content: 'Operadores fiscais, estoque e SUP.',
    },
    dependencies: {
      title: 'Dependências',
      content: '- `CadastroStandardScreen`, `ExcelImportDialog`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content: '- Validação de sigla/abreviação ausente exibida linha a linha.',
    },
  },

  '/admin/cadastros/centros-custo': {
    route: '/admin/cadastros/centros-custo',
    title: 'Centros de Custo',
    moduleGroup: 'Financeiro',
    docVersion: '1.3.0',
    lastUpdated: '2026-04-14',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Estruturar os departamentos e unidades de apropriação de receitas e despesas gerenciais para a Controladoria e Financeiro.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Cadastro de centros de custo associados a Empresa, Filial e Responsável.\n- Botão "Baixar Modelo Excel" com orientações de preenchimento e exemplos práticos de fábricas e departamentos.\n- Botão "Importar Excel" com validação de vínculos de Empresa e Filial: se o nome indicado não constar no sistema, o erro é apontado na prévia.\n- Gravação em chunks e auditoria.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Vínculos de Empresa e Filial devem apontar para cadastros ativos no sistema.\n- Apenas inclui novos centros de custo sem alterar os existentes.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        'Upload da planilha modelo, validação relacional de empresa/filial, confirmação e geração de log em audit_logs.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content: '- Coleções PocketBase: `centros_custo`, `empresas`, `filiais`, `audit_logs`.',
    },
    integrations: {
      title: 'Integrações',
      content: '- Motor de importação Excel e módulo financeiro/controladoria.',
    },
    permissions: {
      title: 'Permissões',
      content: 'Gestores financeiros, controllers e perfil SUP.',
    },
    dependencies: {
      title: 'Dependências',
      content: '- `CadastroStandardScreen`, `ExcelImportDialog`, `cadastros-config.ts`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content: '- Notificação na prévia se a empresa ou filial associada não existir no ERP.',
    },
  },

  '/admin/cadastros/plano-contas': {
    route: '/admin/cadastros/plano-contas',
    title: 'Plano de Contas Gerencial e Contábil',
    moduleGroup: 'Financeiro',
    docVersion: '1.3.0',
    lastUpdated: '2026-04-14',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Estruturar as contas contábeis e gerenciais (Ativo, Passivo, Receita, Despesa e Patrimônio Líquido) para classificação de lançamentos financeiros e DRE.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Manutenção da árvore contábil: Código, Nome da Conta, Tipo (Ativo, Passivo, Receita, Despesa, Patrimônio Líquido), Conta Pai (Código), Natureza (Devedora/Credora) e Aceita Lançamentos.\n- Botão "Baixar Modelo Excel" com valores permitidos de tipo/natureza e linhas de exemplo.\n- Botão "Importar Excel" com validação da Conta Pai: verifica se o código pai existe no Plano de Contas, validando também valores aceitos no select e unicidade de código contábil.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- O código da conta deve ser único no plano.\n- Tipo restrito às opções contábeis padrão.\n- Se informada Conta Pai, ela deve existir previamente no sistema.\n- Importação estritamente aditiva.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        'Download do modelo, alimentação da árvore de contas, validação na prévia de importação e carga em lote no PocketBase com auditoria.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content: '- Coleção PocketBase: `plano_contas`, `audit_logs`.',
    },
    integrations: {
      title: 'Integrações',
      content: '- Motor único de importação Excel com checagem hierárquica.',
    },
    permissions: {
      title: 'Permissões',
      content: 'Controladoria, Contabilidade e perfil SUP.',
    },
    dependencies: {
      title: 'Dependências',
      content: '- `CadastroStandardScreen`, `ExcelImportDialog`, `cadastros-config.ts`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Conta pai inexistente ou código já existente no banco são reportados com precisão.',
    },
  },

  '/admin/cadastros/bancos': {
    route: '/admin/cadastros/bancos',
    title: 'Cadastro de Bancos e Instituições Financeiras',
    moduleGroup: 'Financeiro',
    docVersion: '1.3.0',
    lastUpdated: '2026-04-14',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Cadastrar as instituições financeiras e códigos de compensação bancária (COMPE) para emissão de cobranças, transferências e conciliação.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Cadastro com Código COMPE (ex: 001 - Banco do Brasil, 341 - Itaú, 033 - Santander) e Nome do Banco.\n- Botão "Baixar Modelo Excel" com instruções e exemplos de bancos regulados pelo Banco Central.\n- Botão "Importar Excel" com validação de duplicidade por código e nome, tela de prévia e gravação em lote auditada.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Nome do banco obrigatório.\n- Códigos de banco já cadastrados são ignorados para evitar duplicidade de instituição financeira.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content: 'Carga rápida de catálogo de instituições financeiras via arquivo Excel .xlsx.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content: '- Coleção PocketBase: `bancos`, `audit_logs`.',
    },
    integrations: {
      title: 'Integrações',
      content: '- Motor único de importação Excel (`excel-import-service.ts`).',
    },
    permissions: {
      title: 'Permissões',
      content: 'Financeiro e administradores.',
    },
    dependencies: {
      title: 'Dependências',
      content: '- `CadastroStandardScreen`, `ExcelImportDialog`, `cadastros-config.ts`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content: '- Bancos duplicados são listados na lista de ignorados/erros da prévia.',
    },
  },

  '/admin/cadastros/contas-bancarias': {
    route: '/admin/cadastros/contas-bancarias',
    title: 'Cadastro de Contas Bancárias',
    moduleGroup: 'Financeiro',
    docVersion: '1.3.0',
    lastUpdated: '2026-04-14',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Cadastrar e gerenciar as contas correntes, poupanças e aplicações das empresas do grupo Huram para controle de tesouraria e conciliação.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Informações da conta: Banco, Agência, Número da Conta, Tipo (Corrente, Poupança, Salário), Empresa, Filial e Saldo Inicial.\n- Botão "Baixar Modelo Excel" contendo valores permitidos de tipo de conta, orientações de vínculo com Banco e Empresa e exemplos de preenchimento.\n- Botão "Importar Excel" com validação de vínculo com Banco cadastrado e Empresa existente no ERP, além de prévia e gravação em chunks.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- O banco informado na planilha deve existir no cadastro de Bancos.\n- Agência e Conta são de preenchimento obrigatório.\n- Não sobrescreve contas existentes.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. Operador financeiro baixa a planilha modelo.\n2. Informa dados das contas bancárias das filiais.\n3. Envia o arquivo para validação automática de vínculos de Banco e Empresa.\n4. Confirma a inclusão das contas no sistema.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content: '- Coleções PocketBase: `contas_bancarias`, `bancos`, `empresas`, `audit_logs`.',
    },
    integrations: {
      title: 'Integrações',
      content: '- Motor único de importação Excel com checagem de banco e empresa.',
    },
    permissions: {
      title: 'Permissões',
      content: 'Acesso restrito ao perfil Financeiro, Tesouraria e SUP.',
    },
    dependencies: {
      title: 'Dependências',
      content: '- `CadastroStandardScreen`, `ExcelImportDialog`, `cadastros-config.ts`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content: '- Inconsistência de banco não localizado na base é indicada no painel de prévia.',
    },
  },

  '/admin/cadastros/formas-pagamento': {
    route: '/admin/cadastros/formas-pagamento',
    title: 'Formas de Pagamento',
    moduleGroup: 'Financeiro',
    docVersion: '1.3.0',
    lastUpdated: '2026-04-14',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Parametrizar os meios de liquidação financeira aceitos em vendas e compras (Dinheiro, PIX, Cartão Crédito, Cartão Débito, Boleto, Transferência, Cheque).',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Configuração com Nome, Tipo de meio de pagamento e indicador se gera financeiro automático no Contas a Receber/Pagar.\n- Botão "Baixar Modelo Excel" com opções fixas de Tipo permitidas e instruções claras.\n- Botão "Importar Excel" com validação dos tipos permitidos, flag booleana e detecção de duplicidades.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- O tipo deve coincidir estritamente com os meios aceitos pelo sistema.\n- Importação estritamente aditiva.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content: 'Validação e importação em lote a partir do modelo .xlsx com auditoria.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content: '- Coleções PocketBase: `formas_pagamento`, `audit_logs`.',
    },
    integrations: {
      title: 'Integrações',
      content: '- Motor único de importação Excel.',
    },
    permissions: {
      title: 'Permissões',
      content: 'Financeiro, Comercial e SUP.',
    },
    dependencies: {
      title: 'Dependências',
      content: '- `CadastroStandardScreen`, `ExcelImportDialog`, `cadastros-config.ts`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content: '- Tipos de pagamento inválidos são listados com as opções aceitas.',
    },
  },

  '/admin/cadastros/condicoes-pagamento': {
    route: '/admin/cadastros/condicoes-pagamento',
    title: 'Condições de Pagamento',
    moduleGroup: 'Financeiro',
    docVersion: '1.3.0',
    lastUpdated: '2026-04-14',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Definir os planos de parcelamento, prazos e percentuais de entrada para pedidos de venda e contratos de fornecimento.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Parametrização com Nome (ex: 30/60/90 Dias), Quantidade de Parcelas, Intervalo em Dias e Entrada (%).\n- Botão "Baixar Modelo Excel" com exemplos práticos (À Vista, Parcelado, Com Entrada) e regras de preenchimento numérico.\n- Botão "Importar Excel" com validação de números válidos, obrigatórios e prévia completa.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Quantidade de parcelas e intervalo em dias devem ser números válidos.\n- Não sobrescreve condições existentes.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        'Download de modelo, preenchimento dos prazos, validação e gravação em lote auditada.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content: '- Coleções PocketBase: `condicoes_pagamento`, `audit_logs`.',
    },
    integrations: {
      title: 'Integrações',
      content: '- Motor único de importação Excel.',
    },
    permissions: {
      title: 'Permissões',
      content: 'Financeiro, Comercial e SUP.',
    },
    dependencies: {
      title: 'Dependências',
      content: '- `CadastroStandardScreen`, `ExcelImportDialog`, `cadastros-config.ts`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content: '- Valores não numéricos nas parcelas ou prazos são reportados com precisão.',
    },
  },

  '/admin/cadastros/redes-clientes': {
    route: '/admin/cadastros/redes-clientes',
    title: 'Redes de Clientes',
    moduleGroup: 'Pessoas',
    docVersion: '1.2.0',
    lastUpdated: '2026-11-30',
    author: 'Engenharia de Software Huram',
    objective: {
      title: 'Objetivo',
      content:
        'Agrupar clientes (parceiros do Cadastro Oficial) em redes de clientes, com código sequencial próprio, gerentes responsáveis, responsáveis por compras e tabelas de preço, servindo de base para a bonificação por rede e para a exclusividade de tabela de preço por rede.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Listagem de redes cadastradas com código, nome, status (badge Ativa/Inativa), quantidade de clientes, tabelas de preço e gerentes, com botões Editar e Excluir por linha.\n- Botão "Criar nova rede" abre o formulário em dialog; o código sequencial de 4 dígitos é GERADO E RESERVADO pelo backend (GET /backend/v1/cadastro-code/redes/next) e exibido TRAVADO (readonly) — não é digitado manualmente.\n- Formulário: nome da rede (obrigatório), razão social, status (Ativa/Inativa) e limite de crédito da rede.\n- Clientes da rede: seleção de 2 ou mais clientes do Cadastro Oficial por checkbox, com lista completa (sem digitar) e busca por razão social/nome, CNPJ/CPF ou código do cliente; contador de selecionados.\n- Tabelas de preço da rede: seleção de uma ou várias tabelas (coleção price_tables) por checkbox.\n- Gerentes/supervisores/coordenadores responsáveis: vários, via botão "+", selecionados do cadastro de usuários (role GERENTE/SUPERVISOR/COORDENADOR); cada linha tem botão de remoção.\n- Responsáveis por compras: vários, via botão "+", com nome, telefone e e-mail por linha; cada linha tem botão de remoção.\n- Exclusão da rede com confirmação (window.confirm).',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Código sequencial da rede: numérico de 4 dígitos, gerado atomicamente pelo contador da coleção `numerations` (document_type "client_networks"), reservado na abertura do formulário novo — o código exibido é exatamente o gravado ao salvar. Código é imutável na edição e o índice único do banco impede repetição.\n- Mínimo de 2 clientes por rede: o salvamento é bloqueado com mensagem clara se menos de 2 clientes estiverem marcados.\n- Nome da rede é obrigatório.\n- Propagação do vínculo: ao salvar a rede, o hook de servidor network_member_sync.js grava o network_id da rede no cadastro (partners) de cada cliente marcado e LIMPA o network_id dos clientes desmarcados — o vínculo fica visível ao reabrir o cliente.\n- Bonificação por rede (IMPLEMENTADA no editor interno de pedidos): ao salvar um pedido de bonificação, o editor carrega o client_networks e o partner do cliente vinculado; se o cliente beneficiado não pertence à mesma rede do cliente do pedido de venda (mesmo dia), o salvamento é bloqueado com erro impeditivo (bloqueio em handleSaveOrder).\n- Tabela de preço exclusiva por rede (IMPLEMENTADA no editor interno de pedidos): uma tabela marcada como da rede (price_tables.network_id) só aparece/é aceita para clientes daquela rede; se o cliente do pedido não pertence à rede da tabela (nem a tabela é global), o salvamento é bloqueado com erro impeditivo.\n- Tabela de preço exclusiva por rede na integração AvatarFV (IMPLEMENTADA no POST /pedidos v1): a rota /backend/v1/erp/pedidos lê a tabela de preço do body (price_table_id/tabela_preco_id/tabela_id); se a tabela é exclusiva de uma rede e o cliente do pedido não pertence a essa rede, responde 422 "Tabela de preço exclusiva de outra rede de clientes" e o pedido não é criado.\n- Propagação rede→clientes via hook network_member_sync.js: IMPLEMENTADA (hook em client_networks grava/limpa partners.network_id ao salvar a rede); prova runtime completa (gravação de rede com clientes ao vivo) ainda pendente — comportamento descrito conforme o código do hook.\n- Exclusão da rede não apaga os clientes: o hook limpa o network_id dos parceiros vinculados.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O usuário acessa Cadastros > Redes de Clientes no menu lateral.\n2. Em "Criar nova rede", o backend gera e reserva o próximo código sequencial (4 dígitos), exibido travado no formulário.\n3. Preenche nome/razão social/status/limite, marca 2+ clientes (com busca), marca as tabelas de preço e adiciona gerentes e responsáveis por compras via "+".\n4. Salva: a rede é gravada com o código exibido e o hook propaga/limpa o network_id nos cadastros dos clientes.\n5. Em edição, o mesmo formulário abre preenchido; alterar a seleção de clientes/tabelas repropaga os vínculos ao salvar.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `client_networks` (redes), `partners` (clientes, com campo network_id), `price_tables` (tabelas, com campo network_id da migração 0390), `users` (gerentes) e `numerations` (contador atômico do código).',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Rota backend `/backend/v1/cadastro-code/redes/next` (hook `cadastro_code_next_redes.js`): numeração atômica do código da rede.\n- Hook de servidor `network_member_sync.js`: propagação/limpeza de partners.network_id ao salvar a rede.\n- Editor de pedidos (`sales-order-standard-editor.tsx`): regra sameNetworkExtended de bonificação por rede e validação de tabela de preço exclusiva de rede — IMPLEMENTADAS no save do pedido.\n- POST /pedidos do AvatarFV (`/backend/v1/erp/pedidos`, hook `avatarfv_api.js`): validação de tabela de preço exclusiva de rede — IMPLEMENTADA, responde 422 sem criar o pedido.',
    },
    permissions: {
      title: 'Permissões',
      content:
        'Acesso conforme perfil de Cadastros (`canViewConfiguracoes(role)`). A rota de geração de código exige usuário autenticado.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: `RedesClientesScreen` (src/components/cadastros/redes-clientes-screen.tsx), primitives shadcn (Dialog, Select, Checkbox, Table, ScrollArea).\n- Configuração: rota /admin/cadastros/redes-clientes no App.tsx e item de menu no admin-menu-config.ts.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Falha ao reservar o código: o dialog nem abre, com toast de erro — o código nunca é digitado à mão.\n- Menos de 2 clientes ou nome vazio: bloqueio com mensagem clara antes de gravar.\n- Tabela de preço já exclusiva de outra rede: salvamento abortado com mensagem nomeando a tabela.\n- Falhas de gravação/exclusão exibem toast de erro sem perder o formulário.',
    },
  },
}

/*
  DOC LEGADO FORA DO REGISTRO — referência histórica do conteúdo antigo da tela
  '/admin/cadastros/usuarios' (UserManagement). CONSOLIDAÇÃO §2 CONCLUÍDA (revisao-operacao.md):
  o CRUD de UserManagement foi incorporado como aba "Gestão" da Central de Usuários
  (UsersAdminPage, /admin/usuarios), que também abriga a aba "Auditoria de Acessos";
  a rota antiga /admin/cadastros/usuarios apenas redireciona para /admin/usuarios (Cadastros.tsx).
  O DOC FIEL E ATUAL da tela consolidada está em src/lib/screen-docs/users-screens.ts
  (USERS_SCREEN_DOCS['/admin/usuarios'], registrado no registry.ts). O conteúdo abaixo
  permanece como histórico — não descreve mais a tela visível.

      content:
        '- Apenas usuários com papel SUP podem criar novos usuários (bloqueio no servidor pelo hook on_user_create).\n- Senha mínima de 8 caracteres e tempo de inatividade entre 1 e 480 minutos (padrão corporativo: 480 min).\n- CPF validado com dígitos verificadores quando informado; foto de perfil limitada a 2MB.\n- Login é único globalmente entre todas as empresas do grupo (validado preventivamente antes da gravação).\n- Usuário criado nasce verificado (verified = true no hook de banco, pós-validação), conseguindo logar no primeiro acesso com a senha definida no cadastro.\n- Campos de MFA nunca podem ser definidos manualmente na criação.\n- Vínculos multiempresa gravados na coleção usuarios_empresas (usuario, empresa, filial_padrao, ativo).\n- Se nenhuma empresa for informada, a criação é revertida (o usuário não fica gravado sem vínculo).\n- Falha ao gravar o vínculo em usuarios_empresas reverte a criação (usuário recém-criado é excluído, sem registro órfão) e propaga erro claro; sucesso só é confirmado com usuário gravado E vinculado.\n- O código sequencial é calculado como máximo existente + 1; como a criação falha é revertida por completo, não há furo na sequência.\n- Toggle "Pode vender com desconto acima do permitido": liberado EXCLUSIVAMENTE pelo Huram e por usuário SUP (nível irrestrito) — admin comum não vê nem altera o campo, e a integração Avatar FV (rotas /backend/v1/erp e /backend/v2/erp, autenticadas por X-Avatar-Token) não tem autorização para definir ou alterar este campo. No servidor, o hook users_discount_flag_guard.js (onRecordUpdateRequest na coleção users) recusa com 403 qualquer mudança de pode_desconto_acima que não venha de SUP autenticado; o hook auth_audit_user_security.js também lista o campo entre os sensíveis de controle de acesso. Visível/alterável apenas quando o usuário pertence a uma das 3 empresas Gran Romano (t4wx2m5n5jucy9z, y44jlxfap2sdcyq, 0gaubzi9jasu4ci). Com a marca ativa, o vendedor pode emitir pedido com desconto acima do limite (parâmetro max_discount do módulo Vendas) e o pedido é gravado como pendente de análise comercial (status "Aguardando Aprovação", restricao_comercial = "pendente_analise"); sem a marca, o pedido com desconto acima do limite é recusado (HTTP 422 via API AvatarFV) ou bloqueado no editor de pedido, sem gravação. Toda alteração do toggle gera registro de auditoria.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O administrador SUP acessa Cadastros > Usuários no menu lateral.\n2. Clica em "Novo Cadastro"; o sistema pré-carrega o próximo código sequencial.\n3. Preenche os dados do usuário, marca as empresas vinculadas e salva.\n4. Em caso de erro de validação, o formulário permanece aberto exibindo o erro traduzido (campo a campo, com rótulo amigável em português); em caso de sucesso, o modal fecha, a listagem é recarregada e um toast confirma a criação.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `users`, `usuarios_empresas`, `empresas`, `filiais`, `perfis_permissoes` (via `src/services/users.ts` e `src/lib/profile-permissions.ts`).',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Hook de servidor `pocketbase/hooks/on_user_create.js`: autorização de criação (onRecordCreateRequest, apenas SUP), sanitização pós-validação (onRecordCreate: role padrão, limpeza de MFA, verified = true) e finalização da gravação via e.next() — sem e.next() o PocketBase não grava o registro apesar de responder 200.\n- Hook de servidor `pocketbase/hooks/users_discount_flag_guard.js`: defende o campo pode_desconto_acima — só usuário SUP autenticado do Huram pode alterá-lo; integração Avatar FV e demais chamadores recebem 403 se tentarem mudar o valor.\n- Hook de servidor `pocketbase/hooks/auth_audit_user_security.js`: trata pode_desconto_acima como campo sensível (bloqueio de elevação por não-SUP e auditoria de alterações).\n- Tradução de erros de validação `src/lib/pocketbase/errors.ts`.\n- Auditoria `registerAuditLog` quando a opção "Criar nova senha no próximo login" é ativada ou quando o toggle de desconto é alterado pelo SUP.',
    },
    permissions: {
      title: 'Permissões',
      content:
        '- Criação, edição, ativação/inativação e exclusão de usuários restritas ao papel SUP (o servidor recusa a criação por não-SUP com erro traduzido).\n- Toggle "Pode vender com desconto acima do permitido": somente usuário SUP do Huram vê e altera o campo — a integração Avatar FV não autoriza e o servidor recusa mudança do campo por qualquer chamador não-SUP (HTTP 403).\n- Visualização da listagem para usuários autenticados com acesso à tela.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: `UserManagement`, `UserEditDialog`, `JetroTable`-like de listagem própria.\n- Serviços: `src/services/users.ts` (createUser, updateUser, getUsers, getNextUserCodigo, isLoginTakenGlobally), `src/services/audit-logs.ts`.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Falha no vínculo com a empresa (usuarios_empresas) reverte a criação do usuário e exibe erro explícito no modal — nunca toast de sucesso com código, e não deixa usuário órfão.',
    },
  },

*/

Object.assign(CADASTROS_SCREEN_DOCS, {
  '/admin/produtos': {
    route: '/admin/produtos',
    title: 'Cadastro de Produtos',
    moduleGroup: 'Organização',
    docVersion: '2.0.0',
    lastUpdated: '2026-12-28',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Cadastrar e manter o mestre de produtos do ERP (coleção `products`) com a camada fiscal consolidada e as colunas Sankhya da migração 0417 (planilha TGFPRO), pronto para NF-e mod 55 e para a importação em lote por planilha. O formulário é multiestabelecimento (Dec Eldorado e Gran Romano) e organiza os campos em abas temáticas, incluindo a distribuição fiel dos grupos Sankhya pelo catálogo de campos do sistema de origem.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Listagem de produtos via ProductsPanel (busca, filtro de status e ações por linha) na rota /admin/produtos; o formulário de cadastro/edição abre no ProductFormDialog (dialog de largura ampla).\n- Cabeçalho do dialog com badge de status fiscal calculado em tempo real: "Pronto p/ NF-e" (verde) quando a avaliação fiscal passa, ou "Rascunho Incompleto" (âmbar) listando o primeiro requisito faltante.\n- Abas do formulário: Geral; Fiscal Geral; Fiscal por Empresa; Apresentações (Unidades); De-Para Fornecedor; Preços / Comercial; Estoque; Compras; Mídia; Integrações Sankhya.\n- Aba Geral: descrição, código (gerado automaticamente na criação via getNextProductCode), EAN (com opção "SEM GTIN"), fabricante, marca, categoria/subcategoria, unidade base, tipo de finalidade, referência externa, grupo do produto, situação ativo e variações (grade tamanho/cor/preço). Abaixo dos campos próprios, os blocos Sankhya dos grupos Identificação, EAN e Códigos de Barras e Embalagem e Paletização.\n- Aba Fiscal Geral: NCM, CEST, CFOP, origem, CST/CSOSN e alíquotas (ICMS, IPI, PIS, COFINS). Abaixo, os blocos Sankhya dos grupos Classificação Fiscal e Tributos.\n- Aba Fiscal por Empresa: configuração fiscal por empresa via product_company_links (NCM, origem, tipo de finalidade e parâmetros por estabelecimento), independente do mestre.\n- Aba Apresentações (Unidades): unidades de venda/embalagem do produto por vínculo; aba De-Para Fornecedor: códigos do produto no fornecedor; ambas alimentam coleções próprias por productId.\n- Aba Preços / Comercial: preço, custo inicial (só na criação), margem, comissão e desconto máximo. Abaixo, o bloco Sankhya do grupo Comercial, Preços e Contabilidade.\n- Aba Estoque: estoque atual, mínimo e máximo, localização, lote, validade e controles (lote, validade, série). Abaixo, o bloco Sankhya do grupo Estoque, Validade e WMS.\n- Aba Compras: fornecedor principal, código do produto no fornecedor, último custo (só na criação), última compra e tempo de reposição.\n- Aba Mídia: foto principal, galeria de fotos, ficha técnica e documentos (upload multipart).\n- Aba Integrações Sankhya: blocos dos grupos Integrações e Campos AD_, Setores Específicos e Outros Campos Sankhya — incluindo FILTRO_GRAN_ROMANO, AD_MAXIMA, AD_INTWEB e demais colunas AD_* da migração 0417.\n- Cada campo Sankhya exibe rótulo amigável quando existe no catálogo (ex.: CODPROD → "Código do Produto") e o nome técnico Sankhya ao lado; campos sem rótulo mapeado exibem o próprio nome técnico — fidelidade total à planilha TGFPRO.\n- Botões do rodapé: "Fechar", "Salvar como Rascunho" e "Validar e Liberar para Fiscal" (habilitado apenas quando a avaliação fiscal passa).',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- Todos os campos Sankhya (migração 0417) são OPCIONAIS: no salvamento, apenas os campos preenchidos entram no FormData (laço sobre ALL_SANKHYA_FIELDS anexando somente valores não vazios) — nenhum campo Sankhya é obrigatório e nenhum é enviado vazio.\n- NCM e FABRICANTE não existem como colunas Sankhya duplicadas: são os campos próprios `ncm` e `fabricante` do mestre (comparação case-insensitive do PocketBase), e a migração 0417 não os recriou.\n- Arquitetura mestre-vínculo preservada: dados fiscais por empresa ficam em `product_company_links` (aba Fiscal por Empresa); o formulário grava o mestre em `products`.\n- Obrigatórios básicos: descrição do produto e unidade base — sem eles o salvamento é bloqueado com retorno à aba Geral.\n- Status fiscal: "Validar e Liberar para Fiscal" só grava com fiscal_status = validado_fiscal quando a avaliação (descricao, NCM, unidade, tipo de finalidade, origem/EAN/CEST/CFOP/CST) passa; caso contrário o produto é salvo como rascunho (fiscal_status = rascunho).\n- Custo e último custo só são enviados na criação (não em atualização).\n- Código do produto: gerado automaticamente na criação quando não informado; na edição o código existente é mantido.\n- EAN informado como "SEM GTIN" quando a opção sem GTIN está marcada.\n- Variações (tamanho, cor, preço) são gravadas como JSON somente as que tenham algum valor preenchido.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O usuário acessa Produtos no menu lateral (rota /admin/produtos) e clica no botão de novo cadastro ou em editar numa linha da lista.\n2. O ProductFormDialog abre na aba Geral; ao reabrir para edição, o estado Sankhya é reconstruído do registro via buildSankhyaInitial (datas truncadas para AAAA-MM-DD).\n3. O usuário preenche as abas; os blocos "Campos Sankhya (planilha TGFPRO) — todos opcionais" ficam colapsados no fim de cada aba (Geral, Fiscal Geral, Preços, Estoque) e na aba dedicada Integrações Sankhya.\n4. Clica em "Salvar como Rascunho" ou "Validar e Liberar para Fiscal": o formulário valida os obrigatórios básicos, monta o FormData (campos próprios + variações + campos Sankhya preenchidos + arquivos) e grava via createProduct/updateProduct; na criação o código é obtido antes da gravação.\n5. Em caso de sucesso, toast de confirmação (com o código gerado na criação) e onSuccess recarrega a listagem; em erro, toast com a mensagem do backend e o dialog permanece aberto.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleção PocketBase: `products` (mestre + colunas Sankhya da migração 0417_products_sankhya_459) e `product_company_links` (fiscal por empresa, aba Fiscal por Empresa).\n- Serviços: `src/services/products.ts` (createProduct, updateProduct, getNextProductCode).\n- Tipos e estado inicial: `src/lib/product-types.ts` (Product, ProductFormState, getInitialFormState, getInitialFileState).\n- Catálogo Sankhya: `src/lib/product-sankhya-fields.ts` (ALL_SANKHYA_FIELDS, SANKHYA_GROUPS, SANKHYA_LABELS, buildSankhyaInitial) e distribuição por aba em `src/components/product-sankhya-sections.tsx` (SANKHYA_TAB_BY_GROUP).',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Sistema de origem Sankhya (planilha TGFPRO): os 459 campos técnicos expostos no formulário espelham as colunas criadas pela migração 0417 para importação/integração com o ERP de origem; NCM e FABRICANTE ficam nos campos próprios do mestre.\n- Avaliação fiscal em tempo real via `src/lib/fiscal-validations.ts` (evaluateProductFiscalReadiness) alimentando o badge do cabeçalho e o gate do botão "Validar e Liberar para Fiscal".\n- A importação em lote (rota /admin/cadastros/importacao-produtos) grava o mesmo mestre `products` por upsert de código — os campos Sankhya preenchidos no formulário e na planilha compartilham as mesmas colunas.',
    },
    permissions: {
      title: 'Permissões',
      content:
        'Acesso conforme perfil do módulo Produtos (gate de autenticação da rota /admin/produtos em src/App.tsx e ProductsPanel), mesmo padrão das telas de cadastro do ERP.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: `ProductsPanel` (src/components/products-panel.tsx), `ProductFormDialog` (src/components/product-form-dialog.tsx), abas ProductTab* (general, commercial, tax, stock, purchasing, images, company-fiscal, units, supplier-refs) e `SankhyaTabSection`/`SankhyaSubsection` (product-sankhya-sections.tsx / product-sankhya-fields.tsx).\n- Roteamento: rota `/admin/produtos` (src/App.tsx, página src/pages/Products.tsx).\n- Migração de origem dos campos: pocketbase/migrations/0417_products_sankhya_459.js.',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Obrigatórios básicos ausentes (descrição, unidade): toast "Preencha os campos obrigatórios básicos.", retorno à aba Geral e destaque nos campos com erro.\n- "Validar e Liberar para Fiscal" com pendências fiscais: toast destrutivo com os erros retornados por evaluateProductFiscalReadiness e o botão permanece desabilitado enquanto a avaliação não passa.\n- Falha na gravação (create/update): toast "Erro ao salvar produto." com a mensagem do backend; o dialog permanece aberto e os dados digitados são preservados.\n- Falha ao obter o próximo código na criação: interrompe o salvamento com o toast de erro geral.',
    },
  },

  '/admin/cadastros/importacao-produtos': {
    route: '/admin/cadastros/importacao-produtos',
    title: 'Importação de Produtos',
    moduleGroup: 'Organização',
    docVersion: '1.3.0',
    lastUpdated: '2026-12-28',
    author: 'Engenharia de Software HURAM',
    objective: {
      title: 'Objetivo',
      content:
        'Cadastrar produtos em lote a partir de planilha enviada pelo usuário (XLSX ou CSV). Dois padrões: TÉCNICO SANKHYA (padrão da tela) — 1ª aba com cabeçalhos técnicos Sankhya (CODPROD, DESCRPROD, ATIVO, MARCA, NCM...), cada coluna gravada direto no campo Sankhya de mesmo nome na coleção products, com idempotência pelo CODPROD; e FISCAL TGFPRO — planilha do padrão Sankhya/TGFPRO com o cadastro na 2ª aba, gravando o mestre em products e a camada fiscal/tributária por empresa em product_company_links, com upsert pelo código/REFERENCIA.',
    },
    features: {
      title: 'Funcionalidades',
      content:
        '- Anexar planilha .xlsx: a leitura acontece no navegador (biblioteca xlsx); o arquivo só é enviado à base após a confirmação do usuário.\n- Leitura da 2ª aba da planilha (dados de cadastro no padrão Sankhya/TGFPRO); a 1ª aba é ignorada.\n- DETECÇÃO DINÂMICA da linha de cabeçalho por DENSIDADE de nomes de campo: as primeiras linhas da aba (até 50) são convertidas em matriz de texto e pontuadas — vence a linha com maior densidade de nomes reconhecidos (colunas-chave Código/REFERENCIA/CODPROD + Descrição/DESCRPROD valem peso 2; demais aliases conhecidos como NCM, CODVOL, ORIGPROD, CFOP, CEST, EAN valem peso 1); em caso de empate vence a primeira. Linhas de título decorativas (ex.: "Cadastro completo de produtos Gran Romano"), linhas em branco e linhas de dados nunca são adotadas como cabeçalho — a aba SEM cabeçalho reconhecido aborta a leitura com mensagem orientando o padrão Sankhya/TGFPRO.\n- EAN/GTIN e demais números grandes: a leitura combina o texto formatado da célula com o valor bruto — quando o formatado vem em notação científica ("7.89876E+12") o número bruto é usado, preservando os dígitos do código de barras.\n- Colunas sem título (__EMPTY geradas pelo SheetJS) são descartadas silenciosamente e exibidas apenas como contagem ("N colunas vazias descartadas"), nunca listadas centenas de vezes.\n- Prévia linha a linha em tabela: código, descrição, unidade, NCM, origem, CST/CSOSN, CFOP, alíquotas (ICMS/IPI/PIS/COFINS), preço e o MOTIVO real do erro por linha (coluna "Motivo do erro"), com resumo dos motivos agrupados por frequência acima da tabela — linhas válidas em verde, com erro em vermelho.\n- Card "O que foi ignorado na leitura": linhas ignoradas agrupadas por motivo (contagem + amostra dos números da aba — em branco, texto decorativo, sem código) e colunas sem campo correspondente (contagem + amostra dos nomes, nunca a lista inteira).\n- Resumo com contadores: linhas lidas, válidas, com erro e duplicadas na planilha.\n- Mapeamento de colunas exibido em badges (cabeçalho → campo do Huram) e lista resumida de colunas não reconhecidas (primeiras + contagem do restante).\n- Seleção das empresas de destino (Gran Romano — filiais 10, 11 e 12), com as 3 pré-marcadas; o mestre é único e cada empresa marcada recebe o vínculo fiscal.\n- Gravação em lotes com barra de progresso (produto a produto, exibindo o código em gravação).\n- Resultado final: criados, atualizados, vínculos criados/mantidos e lista de falhas por código.',
    },
    businessRules: {
      title: 'Regras de Negócio',
      content:
        '- UPSERT pelo código/REFERENCIA: produto já existente com o mesmo código é ATUALIZADO (nunca duplicado); o código gravado no Huram é exatamente o da planilha — sem renumerar, prefixar ou gerar código automático. Na planilha Sankhya/TGFPRO real, o código vem da coluna REFERENCIA (fallback CODPROD), que contém o EAN de cada produto.\n- Arquitetura mestre-vínculo (migração 0319): o registro único do produto fica em `products`; os dados fiscais/tributários por empresa (NCM, origem, CST/CSOSN, CFOP, alíquotas, CEST etc.) ficam em `product_company_links` — um vínculo por produto por empresa.\n- Empresas de destino: por decisão do usuário, o cadastro é gravado somente para as 3 empresas Gran Romano (filiais 10, 11 e 12), listadas dinamicamente da base (nome de exibição contendo GR/gran). O mestre é compartilhado entre elas.\n- Campos obrigatórios por linha: código e descrição; NCM, quando informado, deve ter 8 dígitos; CEST, quando informado, deve ter 7 dígitos; CFOP, quando informado, deve ter 4 dígitos iniciando de 1 a 7; EAN, quando informado, deve ter 8, 12, 13 ou 14 dígitos; alíquotas e preços devem ser numéricos; código duplicado dentro da própria planilha também é sinalizado — cada linha problemática exibe na prévia o MOTIVO real do erro (qual campo e por quê).\n- Linhas decorativas/sem código (título, rodapé) e linhas em branco são IGNORADAS (resumo no card "O que foi ignorado"), não contam como erro; linhas com erro NÃO são gravadas — apenas as válidas seguem para a importação; o usuário pode corrigir a planilha e reenviar.\n- Reimportar a mesma planilha atualiza os produtos existentes (pelo mesmo código) e preserva os vínculos por empresa já existentes (não duplica vínculo).\n- Preço e alíquotas aceitam o formato numérico brasileiro (vírgula decimal) da planilha Sankhya.',
    },
    workflow: {
      title: 'Fluxo de Funcionamento',
      content:
        '1. O usuário acessa Cadastros > Importação de Produtos no menu lateral e escolhe o padrão (técnico Sankhya ou fiscal TGFPRO).\n2. Anexa o arquivo .xlsx/.csv; no padrão técnico o sistema lê a 1ª aba com os cabeçalhos Sankhya e no padrão fiscal lê a 2ª aba, validando cada linha.\n3. Na prévia, confere linhas válidas (verde) e com erro (vermelho), o mapeamento de colunas (reconhecidas, não mapeadas e não importáveis) e as empresas de destino.\n4. Clica em "Importar": a gravação ocorre em lotes, com progresso por produto; linhas com erro ficam de fora.\n5. O resultado exibe criados × atualizados, vínculos gravados e falhas por código; "Importar outro arquivo" reinicia o fluxo.',
    },
    aliases: {
      title: 'Mapeamento de Cabeçalhos (padrão técnico Sankhya)',
      content:
        'A comparação entre o cabeçalho da planilha e o nome técnico do campo ignora maiúsculas/minúsculas, acentos, espaços e qualquer conteúdo entre parênteses (ex.: "Espessura (ESPESSURA)" = ESPESSURA). Aliases confirmados na planilha do Gran Romano: "EAN/GTIN unidade" → EAN_UNIDADE; "GTIN caixa ou fardo" → EAN_CAIXA; "Espessura (ESPESSURA)" → ESPESSURA; "Critério de inclusão" → FILTRO_GRAN_ROMANO. A coluna "Imagem (bytes)" contém o tamanho da imagem em bytes, não um dado de produto — é tratada como NÃO IMPORTÁVEL e apenas reportada na prévia. Códigos de referência (GRUPOICMS, GRUPOPIS, CODMARCA, CODGRUPOPROD etc.) são gravados como vieram (texto), sem resolução em outras coleções.',
    },
    idempotency: {
      title: 'Idempotência (padrão técnico Sankhya)',
      content:
        'A chave é o CODPROD da planilha. Produto já existente (mesma empresa) é ATUALIZADO somente nos campos preenchidos na planilha — campos em branco NÃO apagam o valor existente — e nunca é duplicado. O botão "Baixar gabarito/modelo (.xlsx)" gera uma planilha com todos os cabeçalhos técnicos válidos na ordem canônica do catálogo Sankhya (459 colunas da migração 0417), base para montar as cargas completas por fornecedor.',
    },
    dataSource: {
      title: 'Origem dos Dados',
      content:
        '- Coleções PocketBase: `products` (mestre) e `product_company_links` (fiscal/tributário por empresa), além de `empresas` (destinos).\n- Leitura de arquivo: `src/services/products-import-service.ts` (biblioteca xlsx, no navegador) — no padrão técnico Sankhya a 1ª aba é lida por parseSankhyaWorkbook e no padrão fiscal a 2ª aba por parseProductsWorkbook.\n- Catálogo dos 459 campos técnicos Sankhya (chave de idempotência, tipagem e gabarito): `src/lib/product-sankhya-fields.ts`.',
    },
    integrations: {
      title: 'Integrações',
      content:
        '- Serviço de importação de produtos `src/services/products-import-service.ts` (parser + validação + upsert).\n- Biblioteca xlsx (leitura local no navegador, sem upload prévio).\n- Arquitetura mestre-vínculo das migrações 0319/0320 (pocketbase/migrations).',
    },
    permissions: {
      title: 'Permissões',
      content:
        'Acesso conforme perfil de Cadastros/Configurações (`canViewConfiguracoes(role)`), mesmo padrão das demais telas do submenu Cadastros.',
    },
    dependencies: {
      title: 'Dependências',
      content:
        '- Componentes: `ProductsImportScreen` (src/components/cadastros/products-import-screen.tsx) e `ProductsImportSankhyaFlow` (src/components/cadastros/products-import-sankhya.tsx, fluxo do padrão técnico), primitivos shadcn/ui (Card, Badge, Alert, Progress, Checkbox, Label).\n- Roteamento: rota `/admin/cadastros/:screen` (src/pages/Cadastros.tsx, key `importacao_produtos`).\n- Configuração de menu: `src/lib/admin-menu-config.ts` (submenu Cadastros).',
    },
    errorHandling: {
      title: 'Tratamento de Erros',
      content:
        '- Erros de leitura do arquivo (formato inválido, aba de dados ausente) exibem toast e voltam ao passo de seleção.\n- Validação linha a linha na prévia: campos obrigatórios faltando, NCM com quantidade de dígitos inválida, EAN inválido, código duplicado na planilha — linhas com erro destacadas em vermelho e NÃO gravadas.\n- Falhas de gravação por produto são acumuladas e exibidas no resultado final (código + mensagem), sem interromper as demais linhas; falha geral da importação exibe toast e volta à prévia.',
    },
  },
})
