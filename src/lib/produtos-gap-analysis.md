# Análise de brechas — Cadastro de Produtos Huram × lista Sankhya (459 campos)

Documento de análise. Nesta rodada NÃO foram criados campos, NÃO houve migração e NÃO houve alteração de tela.
Fonte do inventário: schema live da coleção `products` (db_describe_object, preview) e o formulário `src/components/product-form-dialog.tsx` + `src/lib/product-types.ts`.

Legenda: **EXISTE** = nome equivalente já na coleção · **PARCIAL** = existe com semântica diferente (explicada) · **FALTA** = não existe.

---

## 1. Inventário atual

### 1.1 Coleção `products` (schema live)

Campos de texto/número/bool/arquivo/select, na ordem do schema:

- Identificação: `name`, `description`, `code`, `ean`, `brand`, `category`, `subcategory`, `manufacturer_code`, `external_reference`, `product_group`, `description_complementar`, `fabricante`, `modelo`, `dun14`, `cadastro_status` (ativo | inativo | descontinuado), `active`, `item_type`, `is_industrial`, `tipo_finalidade`, `fiscal_status`, `fiscal_validation_notes`, `internal_observations`
- Unidade/preço/custo: `unit`, `price`, `cost_price`, `cost_origin`, `cost_locked`, `cost_type`, `cost_average`, `last_cost`, `last_purchase`, `profit_margin`, `commission`, `max_discount`, `liberado_b2b`, `b2b_min_order_qty`
- Fiscal: `ncm`, `cest`, `cfop`, `origin`, `cst_csosn`, `icms_aliquot`, `ipi`, `pis`, `cofins`
- Estoque/WMS: `stock`, `min_stock`, `max_stock`, `location`, `lot`, `validity`, `allow_lot_control`, `allow_validity_control`, `allow_serial_number`, `replenishment_time`, `shelf_life_days`, `storage_temperature`, `special_storage`, `fragile`, `max_stacking`, `transport_restrictions`
- Fornecedor: `main_supplier`, `supplier_product_code`
- Dimensões/peso unitário: `dim_length`, `dim_width`, `dim_height`, `dim_depth`, `dim_unit`, `weight_net`, `weight_gross`, `weight_unit`
- Embalagem master: `master_units_per_box`, `master_dim_length`, `master_dim_width`, `master_dim_height`, `master_weight_net`, `master_weight_gross`, `master_dun14`, `packaging_type`, `packaging_qty`
- Paletização: `pallet_boxes_per_layer`, `pallet_layers_per_pallet`, `pallet_type`, `pallet_empty_weight`, `pallet_max_height`
- Mídia/arquivos: `photos`, `main_photo`, `technical_sheet`, `documents`
- Outros: `variations` (json), `external_reference`, `created`, `updated`
- Índices: `code` (único quando preenchido), `ean`, `ncm`, `name`, `active`
- Regras de API: create/update/delete exigem usuário autenticado; list/view abertos.

### 1.2 Formulário da tela de cadastro (product-form-dialog)

Abas: Geral, Comercial, Tributação, Estoque, Compras, Imagens, Fiscal por empresa, Unidades, Referências de fornecedor. Campos gravados diretamente: os listados acima, exceto `dim_*`, `master_*`, `pallet_*`, `packaging_*`, `storage_temperature`, `shelf_life_days`, `transport_restrictions`, `special_storage`, `fragile`, `max_stacking`, `weight_*` — estes existem no schema e no tipo `Product`, mas a gravação deve ser confirmada nas abas Unidades e Geral antes de qualquer migração (não foi alterada nesta rodada).

---

## 2. Correlação campo a campo (459 campos Sankhya)

Correlação feita por nome técnico e por semântica. Os que não aparecem nas listas abaixo estão marcados como **FALTA**. Esta é a análise preliminar: a confirmação de cada PARCIAL deve ser feita com o usuário antes da criação dos campos.

### 2.1 EXISTE

| Sankhya                                         | Campo Huram                | Observação                   |
| ----------------------------------------------- | -------------------------- | ---------------------------- |
| CODPROD                                         | `code`                     | código do produto (único)    |
| DESCRPROD                                       | `name`                     | descrição                    |
| ATIVO                                           | `active`                   | situação ativo/inativo       |
| MARCA                                           | `brand`                    | marca                        |
| NCM                                             | `ncm`                      |                              |
| CEST (CODESPECST)                               | `cest`                     | ver PARCIAL                  |
| ORIGPROD                                        | `origin`                   | origem fiscal                |
| COMPLDESC                                       | `description_complementar` |                              |
| LOCALIZACAO                                     | `location`                 |                              |
| MARGLUCRO                                       | `profit_margin`            |                              |
| DESCMAX                                         | `max_discount`             |                              |
| ALERTAESTMIN                                    | `min_stock`                |                              |
| ESTMIN                                          | `min_stock`                |                              |
| ESTMAX                                          | `max_stock`                |                              |
| ALTURA                                          | `dim_height`               | texto; unidade em `dim_unit` |
| LARGURA                                         | `dim_width`                |                              |
| PESOLIQ                                         | `weight_net`               |                              |
| PESOBRUTO                                       | `weight_gross`             |                              |
| FABRICANTE                                      | `fabricante`               |                              |
| FRAGIL (não listado na origem; existe no Huram) | `fragile`                  | só Huram                     |

### 2.2 PARCIAL (existe com semântica diferente)

| Sankhya                              | Campo(s) Huram                                      | Diferença                                                          |
| ------------------------------------ | --------------------------------------------------- | ------------------------------------------------------------------ |
| **EAN_UNIDADE**                      | `ean`                                               | Huram guarda um só EAN (ou "SEM GTIN"). Ver seção 4.               |
| **EAN_CAIXA**                        | `master_dun14`                                      | Huram tem DUN-14 da caixa, sem EAN de caixa separado. Ver seção 4. |
| CODVOL                               | `unit`                                              | Huram é texto livre; Sankhya é código de volume cadastrado         |
| UNIDADE                              | `unit`                                              | idem                                                               |
| QTDEMB                               | `master_units_per_box`                              | Quantidade por caixa/embalagem master                              |
| ESPESSURA                            | `dim_depth`                                         | Espessura/profundidade                                             |
| DIMENSOES                            | `dim_length`, `dim_width`, `dim_height`, `dim_unit` | Sankhya é campo único; Huram separa                                |
| LASTRO                               | `pallet_boxes_per_layer`                            | Caixas por camada, não lastro em unidades                          |
| CAMADAS                              | `pallet_layers_per_pallet`                          |                                                                    |
| CODGRUPOPROD                         | `product_group`                                     | texto livre, sem tabela de grupos                                  |
| CODMARCA                             | `brand`                                             | Huram guarda o nome, não código                                    |
| REFERENCIA                           | `external_reference`                                |                                                                    |
| CARACTERISTICAS                      | `description`                                       | Huram tem descrição geral                                          |
| COMGER / COMVEND                     | `commission`                                        | Huram tem uma comissão só                                          |
| CODIPI / IPI                         | `ipi`                                               | alíquota/texto; sem CST IPI separado                               |
| PIS / COFINS (GRUPOPIS, GRUPOCOFINS) | `pis`, `cofins`                                     | só alíquota; sem grupo tributário                                  |
| CST / GRUPOICMS                      | `cst_csosn`                                         | mistura CST e CSOSN; sem grupo ICMS                                |
| PRAZOVAL / SHELFLIFE                 | `shelf_life_days`                                   | validade em dias                                                   |
| IMAGEM                               | `main_photo`                                        |                                                                    |
| REFFORN                              | `supplier_product_code`                             |                                                                    |
| CODPARCFORN                          | `main_supplier`                                     | Huram guarda texto, não código de parceiro                         |
| LEADTIME                             | `replenishment_time`                                |                                                                    |
| TEMPMINIMA / TEMPMAXIMA              | `storage_temperature`                               | faixa em texto único                                               |
| USOPROD                              | `tipo_finalidade`                                   | enum Huram (revenda, fabricação etc.)                              |
| TIPO                                 | `item_type`                                         | enum de tipo de item                                               |
| CODESPECST                           | `cest`                                              | código CEST                                                        |
| ARMAZELOTE / TEMRASTROLOTE           | `allow_lot_control`                                 | booleano, sem regra de rastreio                                    |
| USASERIEFAB / USASERIE               | `allow_serial_number`                               |                                                                    |
| CODFAB / AD_CODFAB                   | `manufacturer_code`                                 |                                                                    |
| DTALTER                              | `updated`                                           | auditoria automática                                               |
| DESCRPRODNFE                         | `description`                                       | Huram não tem descrição específica para NF-e                       |
| MVA / ICMSGERENCIA                   | `icms_aliquot`                                      | sem MVA                                                            |

### 2.3 FALTA (demais campos da lista)

Todos os campos não citados acima. Agrupados por área (ver seção 3):

- **Identificação**: CODGRUPOPROD (família/gênero), CODGENERO, GRUPODESCPROD, CODMARCA (código), CODCTACTB*, CODTAB, PADRAO, SOLCOMPRA, CONFERE, REMETER, MOTIVOINCEXC, STATUSINCEXC, HOMEPAGE, ENDIMAGEM, NOMETAB, CODUSU, TITCONTEST, LISCONTEST, SELECIONADO, APRESDETALHE, CODFILTRO*, CODPRODROI, CODPROD\*, CODGAR, CODCOS, CODFORMAPONTA, CODFORMPREC, OBSETIQUETA, PERMCOMPPROD, PRODINTERNO, PRODUZAUT, TIPUTILCOM, VISIVELAPPOS, ENQREINTEGRA, CODATIVREINTEGRA, CODRFA, PERCROYALTY, INTEGRAECONECT, INTEGRAFOX, MAXMULTECONECT, FORCAEXPECONECT, NUVERSAO, NUVERSAOIMG, ATUNUVERSAO, NURFE, IDGRADE, GRADEPADRAO, TIPOSN.
- **Tamanho/embalagem**: M3, CODVOLCOMPRA, CODVOLPLAN, CODVOLRES, CODVOLPESOVAR, CODVOLKANBAN, CONVERVOL, LOTECOMPRAS, LOTECOMPMINIMO, AGRUPMIN, AGRUPCOMPMINIMO, ARREDAGRUP, ARREDPRECO, QTDAGRUPAMENTOMTZ, TAMANHOMEDIOPECA, PERCTOLPESOMAIOR/MENOR (+SEP), CONFCEGAPESO, REGISTRARPESO, INCPESOBRUTO, INCPESOLIQUIDO, CONTARPORPESO, USACONTPESOVAR, CALRUPTURAESTOQUE, LASTRO (embalagem ok), CODLOCALPADRAO, EXIGELASTROCAMADAS, EXIGELASTROCAMADAS, DESVIOMAX, DESVIOMAXTOLCONFSEP, DESVIOMINTOLCONFSEP, VALCAPM3, QTDPECAFRAC, DESVIOMAX.
- **EAN/códigos**: CODBARDIFGTIN, CODBARTRIBDIFGTIN, CODBARCOMP, CODBARBALANCA, USACODBARRASQTD, TIPGTINNFE, TIPCONTESTWMS (ver), CODAGREGACAO, CODIDCNAE, MD5PAF, CODPRODSUBST, CODPRODSUBKIT, QTDIDENTIF, TIPOIDENTIF, MODETIQSEPWMS, IMPETIQSEPWMS, IMPETIQCONF, IMPRIMIR, CONFIRMAIMP, DUM-14 (ver `master_dun14`), CODNBS.
- **Classificação fiscal**: STATUSNCM, CODEXNCM, CODNATREND, CODCLASTRIBNAC, CODIPI (ver PARCIAL), CODENQIPIENT, CODENQIPISAI, CSTIPIENT, CSTIPISAI, GRUPOICMS2, GRUPOIS, GRUPOIBSCBS, CODICMSFAST, TIPLANCNOTA, TIPCONTEST, TIPSUBST, CODTRIBMUNISS, CODTRIBMUNISS, CNAE, CODANP, CODAUTCODIF, NATEFDCONTM410M810, CONESTORIGPROD, ORIGPROD (ok), INDTIPREFBCICMSST, TPIRRFEXT, TPCREDPRESIBSZFM, FCI (CODFCI / CODFCICALC), NPROCSUFRAMA, TIPOITEMSPED, CALCDIFAL, PERCREDBASEICMSEFET, REDBASEIRF, REDBASEINSS, PERCIRF, PERCINSS, TEMIRF, TEMINSS, TEMICMS, TEMISS, TEMIPIVENDA, TEMIPICOMPRA, CODANVISA, MOTISENCAOANVISA, CODCPR, CODCAT, CODTER, CODPAT, CAT1799SPRES, AD_ALIQICMS, ALIQICMSINTEFD, ALIQINTERNACAT42, ALIQGERAL, ALIQNAC, ALIQIMP, ALIQFECOP, ALIQFETHAB, CODVOLFETHAB, PRODSUJFECOP, CONSPRODCAT42, DESDESCCALCPIS, PERCCMTFED, PERCCMTEST, PERCCMTMUN, PERCCMTNAC, PERCCMTIMP, PERCMISTGLP, PERCMISTGNN, PERCMISTGNI, PERCINDMISTURA, VLRPARTIDAGLP, CODSERVTELECOM, CODTRIBMUNISS, FORMULACAO (ver agro), CODFILTROCTA, CODCTACTBEFD, CODCTACTB2/3/4, CODCPRB, TEMCREDPISCOFINSAQUI, TEMCREDPISCOFINSDEPR, CREDPISCOFINSAQUIPAR, TOPFATURCON, SERFATURCON, SERVPRESTTER, SERVPARAINDUST, SERVDESPNTRIB, TIPOINSSESPECIAL, PERCINSSESPECIAL, CODTRIBMUNISS, DIFAL/FECOP/FETHAB/FUST/FUNTTEL (campos correspondentes), MVAPADRAO, MVAORIGINALDRCST, MVAORIGINALADRCST, PARTICIPAADRCST, PRODALIADRCST, DESCPRODDRCST, DESCVENCONSUL, CODNAT, CODPRODAGRUPAPT / ENC, TIPORECEITAMOD21, NROPROCESSO, TIPOSN, GERIMPNRETREINFAQ, CALCFUSTPRO, CALCFUNTTELPRO, WMSPRODRASTSERMED, NATBCPISCOFINS, CODREGMAPA, PERCTOLVARCST, DIASCST, QTDCST, CONTROLMEDIC, ICMSGERENCIA, CODCENCUS, CODNAT.
- **Tributos (valores)**: GRUPOCSSL, CODPRODAGRUPAPT, PCT_BF, PRZ_BF, DECVLRENT, VLRCOMERC, VLRCOMERCCALC, VLRPARCIMPEXT, VLRPARCIMPEXTCALC, VALCBGLOBAL, PERCAUMENTCUSTO, GERACUSTCOMPSEG, CALCFUSTPRO, PERCQUEBRATEC.
- **Estoque/validade/WMS**: ESTSEGQTD, ESTSEGDIAS, ESTMAXQTD, ESTMAXDIAS, DTALTERESQ, DTALTEREMQ, DTVALDIF, SHELFLIFEMIN, DTVALDIF, USALOTEDTVAL, USALOTEDTFAB, USASTATUSLOTE, TAMLOTE, TAMSERIE, FRAGMENTALOTE, UNIDMINARMAZ, ORIGEMFAT, USAPONTOS, CODRFA, REGRAWMS, UTILIZAWMS, USASERIESEPWMS, WMSPRODRASTSERMED, TIPOCONTAGEM, MAXMULTECONECT, USAIMPAGRUPMIN, RASTRESTOQUE, BLOQVENDAFRAC, LEADTIME (ok), DIASEXPEDICAO, QTDPEDPEND, PERCTOLVARCST, CODPARCCONSIG, CODSERVTELECOM, ARMAZELOTE (ok), TEMRASTROLOTE (ok), SHELFLIFE (ok), CALRUPTURAESTOQUE, FIXOAGENDA, IDENTIMOB (ver imobilizado).
- **Compras/vendas/preço/contabilidade**: CODCTACTB, CODCTACTB2..4, CODNAT, CODCENCUS, CODPROJ, CODFILTRO, CODMOEDA, CODTAB, CODVTP, CODPRODAGRUPAPT, CODPRODSUBST, DECCUSTO, DECVLR, DECQTD, DECVLRENT, DESCMAX (ok), DESVIOMAX (ok), MULTIPVENDA, CODFORMPREC, LOTECOMPRAS, PERCAUMENTCUSTO, PRAZOVAL (ok), PERCNAT, ESTMAX (ok), ORDCALCCUSTPROD, FLEX, DESCMAXFLEX, ACRESCMAX, TEMCOMISSAO, COMPONOBRIG, FATTOTAL, AP1RCTEGO, CALCULOGIRO, NUMITEMREA, PROMOCAO, USAPONTOS, COMGER/COMVEND (parcial), AD_PERCCOM, AD_GRUPOPRECO, AD_MAXIMA, AD_MAXIMA_TIPO, AD_QTDMAX, AD_LIBERADO, AD_LIBERADO_BKP, AD_OBRIGATORIO, AD_CATEGORIAMETA, AD_SEGUIMENTO, AD_FORALINHA, AD_ALTERNATIVO, AD_PESOIMP, AD_AUDCOMP, AD_AUDWMS, AD_AUDFSC, AD_NEWPROD, AD_DUM, AD_INTCORP, AD_CODFAM, AD_CODUSUALTER, AD_PRODPARC, AD_TIPDISTRI, AD_IDEXTERNO, AD_INTWEB, AD_NOMEWEB, AD_RETORNOAPI, AD_DESCRICAOWEB, AD_DESCECOM, AD_GRUPOICMSPROD, ENVIAECOMMERCE, CODTAB, CODCTACTB.
- **Segmentados (não se aplicam ao Huram como regra geral — ver seção 3)**: Medicamentos (REFMERCMED, TERMOLABIL, TEMPMINIMA/MAXIMA (ok), CONTROLADO, IDENPORTARIA, IDENOTC, IDENCORRELATO, IDENCOSME, PRODFALTA, CODFAB, STATUSMED, CODCPR, SEQSPR, SEQSCA, SEQSTE, CODCAT, CODTER, CODPAT, MVAAJUSTADO, INFPUREZA, FABRICANTE (ok), CODBENEFNAUF, LISTALPM, ONEROSO, TIPCONTESTWMS, CODGENERO, CODLST, CODBARBALANCA, CODANVISA, RECEITUARIO, EXIGEBENEFIC, NATEFDCONTM410M810), Agronegócio (CULTURA, CIENTIFICO, CLASSEAGT, GRUPOQUIMICO, CLASSETOX, PRINCATIVO, FORMULACAO, CONCENTRACAO, MODOAPLIC, EPOCAAPLIC, MANEJOINT, DOSAGEM, VOLDOSAGEM, DOSAGEMPOR, VOLDOSAGEMPOR, RENDIMENTO, RENDIMENTOPR, RENDIMENTOHA, APLICACAO, INTERVALO, CARENCIA, GRUPOTRANSG, GERAPLAPROD, TIPO* de agro, COMERCIALIZACAOAGRI, CODAUTCODIF, CODPRODAGRUPAPT(ENC), CODFILTROREQ), Combustíveis (PERCMISTG*, VLRPARTIDAGLP, CODVOLFETHAB, ALIQFETHAB, OPEEXPFETHAB, OPEINTFETHAB, OPEINTESTFETHAB, ALIQFECOP, PRODSUJFECOP, CODANP, CODENQIPI*), Telecom (CODSERVTELECOM, TIPOSN, CALCFUNTTELPRO, CODSERVTELECOM), Imobilizado (IDENTIMOB, UTILIMOB, CODAREASEP, CODATIVREINTEGRA, ENQREINTEGRA, PERCCMT*), Kits (CODCONFKIT, TIPOKIT, CODPRODSUBKIT, EXIBCOMPEXPKIT), Obra/construção (OBRACONSTCIVIL, CLASSIFCESSAOOBRA, CODBENEFNAUF).

Observação: a lista acima agrupa por área; a contagem exata de FALTA por área está na seção 3 e é aproximada (ver "Open" da seção 5).

### 2.4 Campos da coleção que NÃO estão na lista Sankhya (criações do Huram)

`cfop`, `cst_csosn` (formato Huram), `icms_aliquot`, `ipi`, `pis`, `cofins` (como alíquotas), `cost_price`, `cost_origin`, `cost_locked`, `cost_type`, `cost_average`, `last_cost`, `last_purchase`, `allow_lot_control`, `allow_validity_control`, `allow_serial_number`, `liberado_b2b`, `b2b_min_order_qty`, `fiscal_status`, `fiscal_validation_notes`, `cadastro_status`, `is_industrial`, `modelo`, `dun14`, `fragile`, `special_storage`, `max_stacking`, `transport_restrictions`, `storage_temperature`, `packaging_type`, `packaging_qty`, `pallet_*`, `master_*`, `dim_*`, `weight_*`, `variations`, `photos`, `documents`, `technical_sheet`, `main_photo`, `internal_observations`, `description`, `subcategory`, `category`, `sem GTIN` (valor do `ean`).

---

## 3. Resumo por área temática

Contagens são estimativas feitas por correlação de nome e semântica nesta rodada; devem ser refeitas campo a campo quando a análise for validada pelo usuário.

| Área                                       | Existe / parcial (aprox.) | Falta (aprox.) | Parecer                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------------ | ------------------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Identificação do produto                | ~12                       | ~40            | **Essencial**: código, descrição, marca, situação, referência, fabricante, grupo/família. Faltam família/gênero (CODGENERO), tipo de uso e fornecedor preferencial por código.                                                                                                                                                                                                                                                                                                |
| 2. Tamanho, embalagem e paletização        | ~12                       | ~25            | **Essencial**: unidades de compra/planejamento (CODVOLCOMPRA, CODVOLPLAN), m³, tamanho médio, tolerâncias de peso (receb./separação). Lastro/camadas já existem.                                                                                                                                                                                                                                                                                                              |
| 3. EAN e códigos de barras                 | ~2                        | ~10            | **Essencial**: EAN da unidade e da caixa separados (ver seção 4), tipo GTIN para NF-e, código de balança, código composto.                                                                                                                                                                                                                                                                                                                                                    |
| 4. Classificação fiscal                    | ~6                        | ~60            | **Essencial**: NCM (existe), CEST (existe), origem (existe), CFOP (existe), situação/exceção NCM (STATUSNCM), CST/CSOSN por regime, descrição NF-e (DESCRPRODNFE), unidade tributável. Parte grande (SPED, FCI, benefício UF) é específica de operação com regimes especiais.                                                                                                                                                                                                 |
| 5. Tributos                                | ~6                        | ~80            | **Essencial**: ICMS, PIS, COFINS com grupo tributário e alíquota; IPI compra/venda. **Avaliar caso a caso**: CPRB, FUST/FUNTTEL (telecom), FETHAB/FECOP (combustíveis), ISS/IRRF/INSS (serviços), MVA/DIFAL (ST/DIFAL conforme UFs atendidas). IBS/CBS são obrigatórios a partir da reforma tributária — avaliar quando entrarem em vigor.                                                                                                                                    |
| 6. Estoque, validade e WMS                 | ~10                       | ~35            | **Essencial**: estoque mín./máx./segurança (existem parcialmente), lote, série, validade, prazo mínimo de validade no recebimento (DTVALDIF / SHELFLIFEMIN), localização. WMS (área de separação, regra de armazenagem, tipo de contagem) só se o Huram operar WMS nesse cadastro.                                                                                                                                                                                            |
| 7. Compras, vendas, preços e contabilidade | ~12                       | ~60            | **Essencial**: compra mínima/lote de compra, margem, desconto, comissão (já existem em forma simples), moeda, contas contábeis (CODCTACTB), natureza e centro de resultado. Multiplicadores, fórmulas de precificação e "AD\_\*" são específicos da origem.                                                                                                                                                                                                                   |
| 8. Integrações e campos específicos        | ~3                        | ~45            | **Depende de decisão**: Máxima, Corpem, EConect, Sankhya Checkout, e-commerce (nome/descrição web, retorno API), código antigo, auditorias. Só criar se houver integração ativa no Huram.                                                                                                                                                                                                                                                                                     |
| 9. Campos segmentados                      | ~3                        | ~110           | **Não se aplicam como regra geral**: medicamentos (CONTROLADO, ANVISA, IDEN\*), agronegócio (cultura, dosagem, carência), combustíveis (FETHAB, ANP, mistura GLP/GNN), telecom (CODSERVTELECOM), obra civil e kits. O Huram é operação logística/distribuidora: avaliar apenas se algum cliente vender esses itens. Imobilizado (IDENTIMOB, UTILIMOB) só se o módulo de patrimônio for usado no cadastro de produto — o Huram já tem o `tipo_finalidade = ativo_imobilizado`. |

---

## 4. As 3 colunas novas da origem

| Campo origem           | Descrição (pedido do usuário)                                | Existe no Huram?               | Correspondência                                                                                                                                                                           |
| ---------------------- | ------------------------------------------------------------ | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **EAN_UNIDADE**        | GTIN/EAN da unidade                                          | **PARCIAL**                    | `products.ean` (um código só, ou "SEM GTIN"). Sem separação unidade × caixa. Recomendação: manter `ean` como EAN da unidade e tratar como equivalente.                                    |
| **EAN_CAIXA**          | GTIN/EAN da caixa/fardo                                      | **FALTA** (parcial via DUN-14) | `products.master_dun14` guarda DUN-14 da caixa, mas não há EAN de caixa no formato EAN-13/14 separado. Criar campo `ean_caixa` (text, validação de dígito) é candidato.                   |
| **FILTRO_GRAN_ROMANO** | Registra por que o item entrou na seleção (filtro de origem) | **FALTA**                      | Não existe. É um campo de rastreio de cadastro em lote, ligado à importação de planilha. Candidato a `origem_selecao` (text) ou campo de auditoria da importação, decidido com o usuário. |

---

## 5. Ordem de criação recomendada e decisões do usuário

### 5.1 Ordem sugerida (migrações em etapas verificáveis, após a planilha do usuário)

1. **Etapa 1 — Identificação e EAN**: `ean_caixa`, `descricao_nfe`, `marca_codigo`, `familia`/`genero`, `tipo_gtin_nfe`. Verificar com `db_query` após migração.
2. **Etapa 2 — Fiscal**: `status_ncm`, `cst_ipi`, grupo tributário ICMS/PIS/COFINS (texto + alíquota), `unidade_tributavel`, benefício UF. Validar contra `fiscal-validations.ts`.
3. **Etapa 3 — Embalagem e paletização**: `unidade_compra`, `unidade_planejamento`, `m3`, `tamanho_medio_peca`, tolerâncias de peso. Ligar às abas Unidades e Geral.
4. **Etapa 4 — Estoque e validade**: `estoque_seguranca`, `prazo_min_validade_receb`, `tipo_contagem`, rastreio de lote/série completo.
5. **Etapa 5 — Compras e contabilidade**: `lote_compra`, `conta_contabil`, `natureza`, `centro_resultado`, `projeto`.
6. **Etapa 6 — Origem da seleção**: `origem_selecao` (FILTRO_GRAN_ROMANO), junto com a importação por planilha.
7. **Etapa 7 (só se houver demanda)**: integrações (Máxima, Corpem, EConect, e-commerce) e segmentos.

Cada etapa: migração aditiva (nunca alterar migração já aplicada), `apply_migrations`, `db_describe_object`, depois a tela.

### 5.2 Decisões que dependem do usuário

- Confirmar quais áreas segmentadas se aplicam (medicamentos, agro, combustíveis, telecom, imobilizado, kits).
- Confirmar o regime tributário das empresas (Simples/CSOSN ou Lucro/CST) — define se ICMS/PIS/COFINS entram como grupo ou alíquota.
- Confirmar se há integração ativa com Máxima, Corpem, EConect e e-commerce.
- Confirmar o significado de FILTRO_GRAN_ROMANO (texto livre ou lista fechada de motivos).
- Confirmar se EAN_CAIXA deve ser EAN-14 separado ou usar só o DUN-14 existente.
- Confirmar se IBS/CBS (reforma tributária) entram já nesta rodada.

---

## 6. Open

- Análise preliminar por nome e semântica; a classificação de cada um dos 459 campos deve ser revalidada com o usuário, e os PARCIAIS precisam de confirmação.
- As contagens por área (seção 3) são aproximadas.
- Gravação de `dim_*`, `master_*`, `pallet_*`, `weight_*` e `storage_temperature` na tela não foi verificada nesta rodada; a análise assume que estão no schema e no tipo `Product`.
- Nenhuma alteração de schema, migração ou tela nesta rodada.
