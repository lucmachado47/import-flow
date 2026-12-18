# Guia do Usuário — Import Flow

Bem-vindo ao **Import Flow**, o sistema feito para controlar compras em lote (no Brasil, Japão e China), calcular automaticamente o custo real de cada unidade em Reais (`R$`), registrar vendas avulsas ou em kit, dividir corridas de motoboy entre vários pedidos e acompanhar seu lucro líquido em tempo real.

> **Dica:** Este guia foi escrito em linguagem simples e bem organizada. Você pode consultá-lo sempre que precisar ou colar este texto em um assistente de IA para tirar dúvidas rápidas sobre como usar o sistema.

---

## Sumário

1. [Acesso ao Sistema e Idioma (`PT | EN`)](#1-acesso-ao-sistema-e-idioma-pt--en)
2. [Ordem Recomendada de Uso no Dia a Dia](#2-ordem-recomendada-de-uso-no-dia-a-dia)
3. [O Que Cada Tela Faz e o Significado de Cada Campo](#3-o-que-cada-tela-faz-e-o-significado-de-cada-campo)
   - [3.1 Configurações](#31-configurações)
   - [3.2 Produtos e Lotes de Compra](#32-produtos-e-lotes-de-compra)
   - [3.3 Vendas](#33-vendas)
   - [3.4 Entregas de Motoboy](#34-entregas-de-motoboy)
   - [3.5 Painel (Dashboard)](#35-painel-dashboard)
4. [Como Funciona na Prática](#4-como-funciona-na-prática)
   - [4.1 Câmbio Travado (Snapshot) e Custo Congelado](#41-câmbio-travado-snapshot-e-custo-congelado)
   - [4.2 Compras em Lote por Origem (`BR`, `JP`, `CN`)](#42-compras-em-lote-por-origem-br-jp-cn)
   - [4.3 Vendas em Kit (Combos), Baixa e Estorno Automático de Estoque](#43-vendas-em-kit-combos-baixa-e-estorno-automático-de-estoque)
   - [4.4 Rateio do Motoboy Entre Várias Vendas (Exemplo Passo a Passo)](#44-rateio-do-motoboy-entre-várias-vendas-exemplo-passo-a-passo)
   - [4.5 Rastreio dos Correios](#45-rastreio-dos-correios)
   - [4.6 Planilhas Excel (`.xlsx`): Exportação e Importação](#46-planilhas-excel-xlsx-exportação-e-importação)
5. [Dúvidas Frequentes (FAQ)](#5-dúvidas-frequentes-faq)

---

## 1. Acesso ao Sistema e Idioma (`PT | EN`)

### Como entrar
- Na tela **Acesso do administrador**, informe seu **E-mail** e sua **Senha** e clique em **Entrar**.
- O Import Flow é um ambiente privado de **Admin Único** (não existe botão de criar conta ou recuperar senha na tela). Qualquer alteração de senha ou acesso é feita diretamente no painel do Supabase.
- Para sair com segurança, clique em **Sair** no rodapé do menu lateral (ou dentro do menu no celular).

### Como trocar o idioma da interface (`PT | EN`)
O sistema funciona totalmente em **Português do Brasil (`PT`)** e **Inglês (`EN`)**. Você pode alternar a qualquer momento usando o botão compacto **`PT | EN`**:

| Onde encontrar o botão `PT \| EN` | Como usar |
|---|---|
| **Tela de login (`Acesso do administrador`)** | No canto superior direito da tela. |
| **Computador (sistema aberto)** | No rodapé do menu lateral esquerdo, acima do botão **Sair**. |
| **Celular (sistema aberto)** | Na barra superior e também dentro do menu lateral ao tocar no botão de menu. |

**Salvamento automático:**
- Na primeira vez que você abre o sistema, ele detecta o idioma do seu navegador (se o navegador estiver em português, abre em **PT** automaticamente; caso contrário, abre em **EN**).
- Assim que você clica em **PT** ou **EN**, sua escolha fica **salva automaticamente** no navegador para as próximas visitas, e até o formato de datas e números se ajusta ao idioma escolhido.

---

## 2. Ordem Recomendada de Uso no Dia a Dia

Para que todos os cálculos de custo, estoque e lucro fiquem sempre redondos, siga este fluxo simples:

```text
1. Configurações  -->  2. Produtos (Lotes)  -->  3. Vendas  -->  4. Entregas (Motoboy)  -->  5. Painel
```

1. **Configurações** *(fazer primeiro e revisar só quando o câmbio ou taxas mudarem)*: defina suas cotações travadas (`JPY → BRL`, `CNY → BRL`, `USD → BRL`), a comissão padrão do exportador e o valor padrão do motoboy.
2. **Produtos** *(sempre que comprar mercadoria)*: cadastre cada lote de compra (ou importe uma planilha `.xlsx`). O sistema calcula o **Custo Unitário Base** e abastece o estoque automaticamente.
3. **Vendas** *(sempre que fechar um pedido)*: registre vendas simples ou em **Kit**. O estoque baixa na hora e você já pode colar o **Código de Rastreio** dos Correios.
4. **Entregas** *(quando chamar o motoboy para levar pacotes aos Correios)*: registre a corrida e marque todas as vendas que foram naquela viagem para dividir o custo automaticamente.
5. **Painel** *(acompanhamento diário)*: confira quanto investiu, quanto faturou, seu **Lucro Líquido**, o **Valor em Estoque** e baixe o relatório completo em Excel quando quiser.

---

## 3. O Que Cada Tela Faz e o Significado de Cada Campo

### 3.1 Configurações
É onde você define os valores padrão que o sistema vai usar para poupar seu tempo nos próximos cadastros.

| Campo / Elemento | O que significa |
|---|---|
| **Taxas de Câmbio Travadas** (`JPY → BRL`, `CNY → BRL`, `USD → BRL`) | Cotações fixas usadas para converter compras em Iene (`JPY`), Yuan (`CNY`) ou Dólar (`USD`) para Real (`BRL`). Ficam fixas até você alterá-las aqui. |
| **Comissão Padrão do Exportador (BRL)** | Valor em Reais pré-preenchido automaticamente quando você cria um novo lote do Japão (`JP`) ou da China (`CN`). É ignorado em compras do Brasil (`BR`). |
| **Taxa Padrão de Motoboy (BRL)** | Valor em Reais pré-preenchido ao abrir uma nova corrida em **Entregas** (vem configurado inicialmente em `R$ 30,00`, podendo ser alterado em cada corrida). |
| **Salvar Configurações** | Grava as novas taxas para os **próximos** cadastros. |
| **Descartar Alterações** | Cancela o que você digitou e volta para os últimos valores salvos. |

> **Importante:** Conforme o aviso na própria tela (**O câmbio travado protege o histórico**), mudar qualquer taxa em **Configurações** vale **apenas para futuros lotes e entregas**. Nada do passado é alterado.

---

### 3.2 Produtos e Lotes de Compra
É o controle de estoque e de compras da loja. Cada linha da tabela representa um **lote de compra** (se você comprou o mesmo produto em duas datas diferentes, com custos ou câmbios diferentes, cadastre como dois lotes separados para manter o lucro exato de cada lote).

#### Botões e filtros do topo
- **Baixar Modelo**: baixa uma planilha Excel (`.xlsx`) pronta para você preencher e importar vários lotes de uma vez.
- **Importar .xlsx**: abre a janela para enviar sua planilha e validar tudo antes de salvar.
- **Novo Lote**: abre o formulário para cadastrar uma compra manualmente.
- **Busca e filtro de origem**: pesquise pelo nome do produto ou categoria e filtre por **Todos**, **Brasil (BR)**, **Japão (JP)** ou **China (CN)**.

#### Cartões de resumo
| Cartão | Significado |
|---|---|
| **Total de Lotes** | Quantidade total de lotes cadastrados e quantos ainda têm estoque ativo (`ativos com estoque disponível`). |
| **Unidades em Estoque** | Soma de todas as unidades disponíveis hoje comparada ao total de unidades compradas. |
| **Valor em Estoque** | Dinheiro ainda parado em mercadoria (unidades restantes multiplicadas pelo **Custo Unitário Base** de cada lote). |

#### Colunas da tabela e campos do formulário (`Novo Lote de Compra`)
| Campo / Coluna | O que significa |
|---|---|
| **Nome do Produto** | Nome principal do item (ex.: *Sony WH-1000XM5*). |
| **Categoria / Variante** *(opcional)* | Detalhe como cor, modelo ou categoria (ex.: *Áudio / Azul Meia-Noite*). |
| **Origem** | País de compra: **Brasil (BR)**, **Japão (JP)** ou **China (CN)**. |
| **Data da Compra** (`Comprado em`) | Data em que o lote foi comprado. |
| **Quantidade Comprada** | Total de unidades que vieram nesse lote. Ao criar um novo lote, o estoque disponível começa igual a esse número. |
| **Quantidade Disponível em Estoque** | Aparece ao editar um lote; indica quantas unidades ainda restam (deve estar entre `0` e a quantidade comprada). |
| **Moeda de Compra** | Moeda em que você pagou os produtos (varia conforme a origem). |
| **Valor Total do Lote** | Valor total pago **pelos produtos do lote inteiro** (não o preço de 1 unidade), na moeda escolhida. |
| **Câmbio** (`Valor do Lote e Câmbio`) | Cotação usada para converter o lote para Reais (`BRL direto` quando pago em `BRL`). |
| **Custos Extras do Lote (BRL)** | Somente para lotes `JP` e `CN`: **Frete Internacional (R$)**, **Imposto de Importação (R$)** e **Comissão do Exportador (R$)**, todos informados pelo valor **total do lote** em Reais. Para lotes `BR`, aparecem como `Nacional (R$ 0,00)`. |
| **Custo Unitário Base** | Quanto custou **cada unidade** pronta na sua mão, já com câmbio, frete internacional, imposto e comissão divididos pela quantidade comprada. |
| **Simulador de Custo Unitário Base e Margem** / **Preço Sugerido de Venda (R$)** *(opcional)* | Campo opcional dentro do formulário para testar um preço de venda e ver na hora o **Lucro Unitário Estimado** (em `R$` e `%`). Não trava o preço real da venda — serve apenas como referência! |
| **Estoque** (selos) | **Em Estoque** (verde), **Estoque Baixo** (amarelo — quando restam 2 ou menos unidades, ou 20% ou menos do lote) e **Esgotado** (cinza — 0 unidades). |

---

### 3.3 Vendas
É o histórico completo de pedidos dos clientes, mostrando receita, custos, rateio de motoboy, lucro e rastreamento.

#### Cartões de resumo
| Cartão | Significado |
|---|---|
| **Vendas** | Total de pedidos registrados e total de unidades vendidas. |
| **Faturamento Total** | Soma de todo o valor bruto recebido em `BRL`. |
| **Lucro Líquido** | Soma do lucro de todas as vendas, já descontando o custo base dos produtos e o rateio de motoboy. |
| **Lucro Médio %** | Média das margens percentuais de lucro entre todas as vendas registradas. |

#### Filtros e colunas da tabela
- Você pode buscar por **cliente, produto ou código de rastreio** e filtrar por **Todas**, **Com Motoboy** ou **Sem Motoboy**.
- Cada linha exibe: **Data**, **Cliente**, **Itens** (com selo **Kit** quando tiver mais de 1 produto), **Unid.**, **Receita**, **Custo dos Itens**, **Rateio Motoboy** (valor em `R$` ou selo **Sem motoboy**), **Custo Total**, **Lucro** (em `R$` e `%`), **Rastreio** e **Ações** (Editar / Excluir).

#### Campos ao clicar em `Nova Venda` (`Registrar Venda`)
| Campo | O que significa |
|---|---|
| **Data da Venda** | Data em que a venda foi realizada. |
| **Valor Total Recebido (R$)** | Valor total em Reais que o cliente pagou pelo pedido (no caso de kit, o valor total do kit inteiro). |
| **Cliente** *(opcional)* | Nome do comprador para facilitar buscas e entregas. |
| **Código de Rastreio** *(opcional)* | Código dos Correios (ex.: `BR123456789BR`). Pode ser adicionado depois editando a venda. |
| **Entrega de Motoboy** *(opcional)* | Permite vincular a venda a uma corrida já existente ou deixar em **Sem motoboy — vincular depois**. |
| **Produtos na Venda** (`Adicionar Produto`) | Escolha um lote com estoque disponível e a **Quantidade**. Clique em **Adicionar Produto** para incluir outros itens na mesma venda e formar um **Kit**. |
| **Prévia da Venda em Tempo Real** | Mostra antes de salvar o **Custo Base dos Itens**, o **Custo Total (BRL)**, o **Lucro Estimado** e o **Impacto no Estoque** de cada lote. |

---

### 3.4 Entregas de Motoboy
Controla as corridas de motoboy (por exemplo, levando vários pacotes de clientes diferentes até os Correios) e divide o valor da corrida de forma justa entre as vendas.

#### Cartões de resumo
| Cartão | Significado |
|---|---|
| **Total de Corridas** | Quantidade de entregas de motoboy cadastradas (e lembrete da sua taxa padrão). |
| **Gasto Total com Motoboy** | Soma de todos os valores pagos em corridas de motoboy. |
| **Vendas Vinculadas** | Quantas vendas já estão associadas a uma corrida e quantas ainda estão sem motoboy. |
| **Custo Médio / Unid.** | Valor médio gasto com motoboy por unidade enviada. |

#### Campos ao clicar em `Nova Entrega de Motoboy`
| Campo | O que significa |
|---|---|
| **Data da Entrega** | Data em que o motoboy fez a corrida. |
| **Valor Total do Motoboy (R$)** | Valor pago pela corrida inteira (já vem preenchido com o padrão das **Configurações**, ex.: `R$ 30,00`, mas você pode digitar outro valor). |
| **Observações** *(opcional)* | Anotação livre (ex.: *Postagem da manhã nos Correios do centro*). |
| **Vincular Vendas a Esta Corrida** | Lista de vendas disponíveis para marcar (com filtro por cliente/produto e botão **Selecionar todas**). Você pode misturar vendas de clientes diferentes na mesma corrida. |
| **Prévia do Rateio por Unidade** | Mostra em tempo real: **Vendas Vinculadas**, **Unidades na Corrida**, **Custo por Unidade** e o **Rateio do Motoboy por Venda**. |

---

### 3.5 Painel (Dashboard)
É a tela inicial do sistema, feita para você bater o olho e saber a saúde financeira da loja em segundos.

| Indicador (KPI) | Como é calculado |
|---|---|
| **Total Investido** | Soma de `(Quantidade Comprada × Custo Unitário Base)` de todos os lotes cadastrados. |
| **Faturamento Total** | Soma do **Valor Total Recebido** em todas as vendas registradas. |
| **Lucro Líquido** | Soma do lucro de todas as vendas (`Receita - Custo Base dos Itens - Rateio Motoboy`). |
| **Lucro Médio** | Média dos percentuais de lucro (`Lucro ÷ Custo Total × 100`) de todas as vendas. |
| **Valor em Estoque** | Soma de `(Quantidade Disponível × Custo Unitário Base)` dos produtos que ainda não foram vendidos. |

Além dos 5 cartões, o **Painel** traz:
- Botões rápidos no topo: **Exportar Excel (.xlsx)** e **Registrar Venda**.
- Atalhos de navegação rápida: **Produtos e Estoque**, **Histórico de Vendas**, **Entregas de Motoboy** e **Câmbio Travado**.
- Tabela **Vendas Recentes**: exibe os 10 últimos pedidos com **Rateio Motoboy**, **Custo Total**, **Lucro**, botões de **Rastreio** e o link **Ver todas as vendas**.

---

## 4. Como Funciona na Prática

### 4.1 Câmbio Travado (Snapshot) e Custo Congelado
Em planilhas comuns, quando você atualiza o dólar ou o iene hoje, todas as compras antigas mudam de preço e estragam seu lucro histórico. No Import Flow isso **nunca acontece**, graças a uma dupla proteção:

1. **Trava no cadastro do lote (snapshot do câmbio):** quando você cria um lote em **Produtos**, o sistema copia e congela a cotação atual de **Configurações** dentro daquele lote. Se amanhã o dólar subir ou cair e você atualizar em **Configurações**, os lotes antigos continuam usando o câmbio do dia em que foram comprados.
2. **Trava no registro da venda (snapshot do custo unitário):** quando você registra uma venda em **Vendas**, o sistema congela o **Custo Unitário Base** daquele momento dentro dos itens vendidos. Assim, o lucro daquela venda fica protegido para sempre.

---

### 4.2 Compras em Lote por Origem (`BR`, `JP`, `CN`)
Cada país de origem libera apenas as moedas que fazem sentido para ele e aplica as regras certas de custos extras:

| Origem | Moedas permitidas | Custos Extras (`Frete Internacional`, `Imposto`, `Comissão`) |
|---|---|---|
| **Brasil (`BR`)** | `BRL` | **Não existem** — ficam ocultos e sempre zerados (`R$ 0,00`), e o câmbio é sempre `1`. |
| **Japão (`JP`)** | `JPY` ou `BRL` | **Habilitados** — comissão vem pré-preenchida das **Configurações** (você pode ajustar). |
| **China (`CN`)** | `USD`, `CNY` ou `BRL` | **Habilitados** — comissão vem pré-preenchida das **Configurações** (você pode ajustar). |

**Por que compras `BR` não têm frete internacional, imposto ou comissão?**
Porque compras nacionais já são pagas em Reais dentro do Brasil e não passam por exportador nem desembaraço aduaneiro. O sistema oculta e zera esses três campos automaticamente para evitar erros de lançamento.

#### Exemplo prático de cálculo do `Custo Unitário Base` (lote `JP`)
Suponha que você comprou **5 unidades** de um fone no Japão (`JP`) pagando em Iene (`JPY`):
- **Valor Total do Lote:** `¥ 50.000`
- **Câmbio travado (`JPY → BRL`):** `0,036` → `50.000 × 0,036 = R$ 1.800,00`
- **Frete Internacional:** `R$ 200,00`
- **Imposto de Importação:** `R$ 150,00`
- **Comissão do Exportador:** `R$ 50,00`

Cálculo automático do sistema:
1. **Total do lote:** `R$ 1.800,00 + R$ 200,00 + R$ 150,00 + R$ 50,00 = R$ 2.200,00`
2. **Custo Unitário Base:** `R$ 2.200,00 ÷ 5 unidades = R$ 440,00` por unidade
3. Se você digitar `R$ 660,00` no **Preço Sugerido de Venda**, o simulador mostra **Lucro Unitário Estimado** de `R$ 220,00` (`+50,0%` sobre o custo base).

---

### 4.3 Vendas em Kit (Combos), Baixa e Estorno Automático de Estoque
- **Venda simples:** selecione 1 produto e a quantidade vendida.
- **Venda em Kit (combo):** clique em **Adicionar Produto** dentro de **Registrar Venda** para incluir 2 ou mais produtos (inclusive de lotes diferentes) no mesmo pedido, informando um único **Valor Total Recebido (R$)**. O pedido recebe automaticamente o selo **Kit**.
- **Baixa automática de estoque:** ao clicar em **Registrar Venda**, o sistema verifica se há estoque suficiente de todos os itens e dá baixa nas quantidades de cada lote de uma só vez. Se um lote não tiver unidades suficientes, a venda é bloqueada antes de salvar.
- **Estorno automático ao excluir:** se um cliente cancelar ou você precisar refazer uma venda, clique no botão de excluir (**Excluir e Restaurar Estoque**). O sistema apaga a venda e **devolve automaticamente** todas as unidades de volta para o estoque de cada lote original.

---

### 4.4 Rateio do Motoboy Entre Várias Vendas (Exemplo Passo a Passo)
Quando um único motoboy leva pacotes de vários clientes na mesma viagem até os Correios, o Import Flow divide o valor da corrida **proporcionalmente à quantidade de unidades** de cada venda.

#### Exemplo numérico simples
Imagine uma corrida de motoboy que custou **`R$ 30,00`** levando **2 vendas** com um total de **3 unidades**:
- **Venda da Ana:** 2 unidades
- **Venda do Bruno:** 1 unidade

Como o sistema faz a conta automaticamente:
1. **Total de unidades na corrida:** `2 + 1 = 3 unidades`
2. **Custo por unidade:** `R$ 30,00 ÷ 3 unidades = R$ 10,00 por unidade`
3. **Rateio de cada venda:**
   - **Ana (2 unidades):** `2 × R$ 10,00 = R$ 20,00`
   - **Bruno (1 unidade):** `1 × R$ 10,00 = R$ 10,00`

| Cliente | Unidades na Venda | Conta do Rateio | Rateio Motoboy |
|---|---:|---|---:|
| Ana | 2 | `2 × R$ 10,00` | `R$ 20,00` |
| Bruno | 1 | `1 × R$ 10,00` | `R$ 10,00` |
| **Total da corrida** | **3** | — | **`R$ 30,00`** |

Esse valor entra automaticamente no **Custo Total** de cada venda e recalcula o **Lucro Líquido** tanto na tela **Vendas** quanto no **Painel**.

#### E quando não houve motoboy? (Selo `Sem motoboy`)
Se o cliente retirou em mãos, recebeu por outro meio sem custo de motoboy, ou se você ainda vai postar o pedido depois, basta deixar a venda sem entrega vinculada:
- Ela aparece com o selo **`Sem motoboy`** e custo de rateio **`R$ 0,00`**.
- Se você vincular essa venda a uma corrida mais tarde (pela tela **Entregas** ou clicando em editar a venda), o rateio e o lucro são atualizados na hora.

---

### 4.5 Rastreio dos Correios
Em qualquer venda que tenha um **Código de Rastreio** preenchido (tanto no **Painel** em **Vendas Recentes** quanto na tela **Vendas**), você tem dois botões práticos ao lado do código:
1. **Copiar:** copia o código de rastreio para a área de transferência (o botão confirma mudando rapidamente para **Copiado**) para você colar no WhatsApp do cliente ou no site dos Correios.
2. **Correios:** abre diretamente o site oficial de rastreamento dos Correios (`rastreamento.correios.com.br`) em uma nova aba.

---

### 4.6 Planilhas Excel (`.xlsx`): Exportação e Importação

#### Exportar todo o controle para Excel
- Na tela **Painel**, clique em **Exportar Excel (.xlsx)**.
- O sistema baixa um único arquivo `.xlsx` com **3 abas prontas**:
  1. `Products` — todos os lotes com câmbio, custos extras, `Unit Base Cost`, valor em estoque e simulação de margem.
  2. `Sales` — todas as vendas com itens, receita, custo dos itens, rateio de motoboy, lucro em `R$` e `%`, e código de rastreio.
  3. `Deliveries` — todas as corridas de motoboy, custo por unidade e vendas vinculadas.

#### Importar vários produtos de uma vez
Na tela **Produtos**:
1. Clique em **Baixar Modelo** para obter uma planilha `.xlsx` já formatada com exemplos.
2. Preencha seus lotes no Excel (ou use uma planilha sua).
3. Clique em **Importar .xlsx** e selecione ou arraste o arquivo (`.xlsx` ou `.xls`).
4. Revise a tabela **Prévia da Validação**:
   - **Válida** (verde): pronta para importar.
   - **Aviso** (amarelo): será importada, mas o sistema ajustou algo automaticamente (por exemplo, zerou custos extras de um lote `BR` ou ajustou câmbio de compra em `BRL` para `1`).
   - **Inválida** (vermelho): mostra o motivo exato na coluna **Notas de Validação** para você corrigir.
5. Nada entra no banco de dados antes de você clicar em **Confirmar Importação**. Se houver linhas válidas e inválidas juntas, o sistema importa apenas as válidas e ignora as inválidas.

#### Preenchimento inteligente de colunas em branco
- **Quantidade Disponível** em branco → assume automaticamente a **Quantidade Comprada**.
- **Taxa de Câmbio** em branco → puxa o câmbio travado das **Configurações** (ou `1` se a moeda for `BRL`).
- **Comissão** em branco em lotes `JP` ou `CN` → puxa a **Comissão Padrão do Exportador** das **Configurações**.
- **Data da Compra** em branco → usa a data de hoje.

#### Suporte a cabeçalhos em Português ou Inglês
Você não precisa se preocupar com o idioma da planilha nem com acentos ou letras maiúsculas: o importador reconhece tanto os nomes em **português** quanto em **inglês**.

| Campo | Exemplos em Português aceitos | Exemplos em Inglês aceitos | Obrigatório? |
|---|---|---|---|
| Produto | `Nome`, `Produto`, `Nome do Produto` | `name`, `product`, `product_name` | Sim |
| Categoria | `Categoria`, `Variante` | `category`, `variant` | Não |
| Origem | `Origem`, `País` (`BR`, `JP` ou `CN`) | `origin`, `country` | Sim |
| Moeda | `Moeda de Compra`, `Moeda` | `purchase_currency`, `currency` | Não (usa padrão da origem) |
| Qtd. comprada | `Quantidade Comprada`, `Quantidade` | `quantity_purchased`, `quantity` | Sim |
| Qtd. disponível | `Quantidade Disponível`, `Estoque` | `quantity_available`, `stock` | Não (assume qtd. comprada) |
| Valor do lote | `Valor Total do Lote`, `Valor Total` | `total_product_value`, `batch_value` | Sim |
| Câmbio | `Taxa de Câmbio`, `Câmbio`, `Cotação` | `exchange_rate_used`, `exchange_rate` | Não (usa Configurações) |
| Frete intl. | `Frete Internacional (BRL)`, `Frete` | `intl_shipping_brl`, `intl_shipping` | Não (`0` para `BR`) |
| Imposto | `Imposto de Importação (BRL)`, `Imposto` | `import_tax_brl`, `import_tax` | Não (`0` para `BR`) |
| Comissão | `Comissão (BRL)`, `Comissão do Exportador` | `commission_brl`, `commission` | Não (usa Configurações em `JP`/`CN`; `0` em `BR`) |
| Preço sugerido | `Preço Sugerido (BRL)`, `Preço Sugerido de Venda` | `suggested_price_brl`, `suggested_price` | Não |
| Data da compra | `Data da Compra`, `Comprado em` (`AAAA-MM-DD`) | `purchased_at`, `purchase_date` | Não (usa data de hoje) |

---

## 5. Dúvidas Frequentes (FAQ)

### Posso alterar o câmbio depois?
**Sim, com segurança!**
- **Em Configurações:** você pode atualizar `JPY → BRL`, `CNY → BRL` e `USD → BRL` sempre que quiser. As novas cotações passam a valer **somente para os próximos lotes** que você cadastrar. Lotes antigos e vendas antigas não mudam.
- **Ao editar um lote já cadastrado:** se você editar um lote mantendo a mesma moeda estrangeira, o sistema mantém o **Câmbio histórico preservado**. Se trocar a moeda para outra moeda estrangeira, ele aplica o câmbio travado atual das **Configurações**. Mesmo editando o lote, vendas já concluídas mantêm o custo unitário que foi congelado na hora da venda.

### O que acontece se eu excluir uma venda?
Ao confirmar **Excluir e Restaurar Estoque**, a venda é removida permanentemente e **todas as unidades vendidas voltam automaticamente para o estoque** dos respectivos lotes de produtos. Se a venda fazia parte de uma entrega de motoboy, o rateio das outras vendas daquela corrida também é recalculado na hora.

### Posso excluir um produto (lote) que já foi vendido?
**Não diretamente.** Se um lote já estiver vinculado a alguma venda registrada, o sistema bloqueia a exclusão para evitar inconsistências no histórico financeiro e exibe um aviso. Se realmente precisar apagar esse lote, exclua primeiro as vendas vinculadas a ele e depois exclua o lote.

### Errei o produto ou a quantidade de uma venda. Posso editar?
Ao clicar em editar uma venda (**Editar Detalhes da Venda**), você pode alterar livremente a **Data da Venda**, o **Valor Total Recebido (R$)**, o **Cliente**, o **Código de Rastreio** e a **Entrega de Motoboy**.
Já os **produtos e quantidades** ficam travados após a criação para proteger a integridade do estoque e do custo congelado. Para mudar os itens ou quantidades de um pedido:
1. Exclua a venda (o estoque é restaurado automaticamente).
2. Clique em **Nova Venda** e registre o pedido correto.

### Uma venda ficou como `Sem motoboy`. Isso é um problema?
**Não!** O selo **Sem motoboy** apenas indica que o custo de motoboy daquela venda é `R$ 0,00` (ideal para retiradas presenciais, entregas próprias ou vendas que ainda serão postadas). Se depois você mandar o pacote por motoboy, basta abrir **Entregas** e vincular a venda à corrida — ou editar a venda e selecionar a corrida.

### O que acontece se eu excluir uma entrega de motoboy?
Suas vendas **não são excluídas**. Elas apenas são desvinculadas daquela corrida e voltam automaticamente para o status **`Sem motoboy`** (`R$ 0,00` de rateio), recalculando o lucro líquido na mesma hora.

### Se minha planilha Excel tiver 2 linhas com erro e 18 corretas, preciso começar tudo do zero?
Você decide! Na janela **Importar Produtos do Excel (.xlsx)**:
- Você pode **corrigir as 2 linhas** no seu arquivo Excel e clicar em **Escolher Outro Arquivo** para importar as 20 de uma vez; **ou**
- Clicar em **Confirmar Importação** para gravar imediatamente as **18 linhas válidas** (as 2 inválidas são ignoradas sem causar erro no banco de dados).

### Como o sistema calcula o percentual de lucro (`Lucro %`)?
O percentual mostra o retorno sobre o custo total da venda:
```text
Lucro (R$) = Valor Recebido - (Custo Base dos Itens + Rateio Motoboy)
Lucro (%)  = (Lucro (R$) ÷ Custo Total) × 100
```
Por exemplo, se o custo total de um pedido foi `R$ 200,00` e você recebeu `R$ 300,00`, seu lucro é `R$ 100,00`, o que representa **`+50,0%`** sobre o valor investido naquele pedido.
