---
name: TRIADE Webmail
description: Skin white-label do Roundcube 1.6 (derivada do Elastic) com uma identidade por cliente, só por tokens.
colors:
  primary: "#0f2f80"
  primary-strong: "#001530"
  accent: "#f7a701"
  compose-on-rail: "#feba2d"
  rail-selected: "#002b63"
  primary-on-dark: "#3b6ce8"
  link-on-dark: "#96b0f3"
  neutral-0: "#ffffff"
  neutral-50: "#f5f6f7"
  neutral-100: "#ebecee"
  neutral-200: "#d6dade"
  neutral-300: "#b8bdc5"
  neutral-500: "#29313f"
  neutral-900: "#0e131b"
  text-secondary: "#6e7176"
  danger: "#b3261e"
  flagged: "#c02a27"
  success-message: "#27803a"
  dark-background: "#21292c"
  dark-selection: "#374549"
  dark-font: "#c5d1d3"
typography:
  body:
    fontFamily: "Atkinson Hyperlegible Next, Roboto, Segoe UI, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  list-empty:
    fontFamily: "Atkinson Hyperlegible Next, Roboto, Segoe UI, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
  rail-label:
    fontFamily: "Atkinson Hyperlegible Next, Roboto, Segoe UI, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
  login-title:
    fontFamily: "Atkinson Hyperlegible Next, Roboto, Segoe UI, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 800
    lineHeight: 1.15
  login-field:
    fontFamily: "Atkinson Hyperlegible Next, Roboto, Segoe UI, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
rounded:
  login: "0.375rem"
  elastic: "0.25rem"
spacing:
  list-line: "35px"
  list-line-touch: "47px"
  rail: "78px"
  header: "58px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.neutral-0}"
    rounded: "{rounded.elastic}"
  button-primary-dark:
    backgroundColor: "{colors.primary-on-dark}"
    textColor: "{colors.neutral-0}"
  button-danger:
    backgroundColor: "{colors.flagged}"
    textColor: "{colors.neutral-0}"
  login-action:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.primary-strong}"
    rounded: "{rounded.login}"
  rail:
    backgroundColor: "{colors.primary-strong}"
    textColor: "{colors.neutral-0}"
    width: "{spacing.rail}"
  rail-selected:
    backgroundColor: "{colors.rail-selected}"
    textColor: "{colors.neutral-0}"
  rail-compose:
    backgroundColor: "{colors.primary-strong}"
    textColor: "{colors.compose-on-rail}"
  list-empty:
    textColor: "{colors.text-secondary}"
    typography: "{typography.list-empty}"
  toast-success:
    backgroundColor: "{colors.success-message}"
    textColor: "{colors.neutral-0}"
---

# Design System: TRIADE Webmail

Os valores acima são os da identidade padrão **TRIADE**, compilados de
`roundcube/skins/triade/styles/tokens/_tokens.less`. As outras identidades
(gobpb, tern, danaus) redefinem tokens no próprio `styles/_brand.less`; ver
[docs/white-label.md](docs/white-label.md). Cores ainda são **provisórias**
até os manuais de marca oficiais (PRODUCT.md).

## Overview

**Creative North Star: "Marca na frente, Roundcube por baixo"**

Cada cliente precisa reconhecer o webmail como produto da própria empresa, mas
quem usa todo dia não pode perder nenhum hábito: o menu fica à esquerda, pastas,
lista e leitura seguem o Elastic, ícones e rótulos não mudam. A marca entra pela
cor do trilho, pela parede do login, pelo logo e pela matiz dos neutros, nunca
pela reorganização da tela.

É um produto de operação (Operate), lido o dia inteiro: densidade do Elastic,
nada de decoração, movimento só no login. A acessibilidade é requisito, não
ajuste: fonte escolhida por legibilidade, contraste AA medido por teste em cada
identidade, nos modos claro e escuro.

**Key Characteristics:**
- Uma base (`triade`) e identidades só por tokens, imagens e textos.
- Neutros derivados da cor forte da marca (rampa `@triade-n-*`), nenhum cinza solto.
- Contraste ≥4,5:1 em todo texto, verificado por `tests/e2e/03` e `05`.
- Estados vazios "Discretos": uma linha no topo da lista, sem ilustração.
- Modo escuro preservado, com variantes de marca calculadas para fundo escuro.

## Colors

Uma cor de marca forte (trilho e parede), uma primária para ação e seleção, um
destaque raro; o resto é neutro com a matiz da marca.

### Primary
- **Azul do Fundo Oficial** (#0f2f80): links, botão principal, foco, contador de não lidas, seleção.
- **Marinho do Logotipo** (#001530): trilho do menu, parede do login, cabeçalhos de painel no celular.

### Secondary
- **Dourado do Símbolo** (#f7a701): botão "Entrar", ponto de não lida, contorno de foco sobre a parede. Clareado (#feba2d) é o "Criar email" do trilho.

### Neutral
- **Rampa da marca** (`@triade-n-0` a `@triade-n-900`, #ffffff a #0e131b): texto (n-900), bordas (n-200), cabeçalhos e busca (n-50), campos (n-300).
- **Texto secundário** (#6e7176): remetente, data, linha de lista vazia. `@triade-secondary-tint` controla o clareamento (padrão 40%).

### Estados
- **Sinalizada / Excluir** (#c02a27): texto da mensagem sinalizada e fundo do botão de perigo. Modo escuro: #ff9b98.
- **Aviso de sucesso** (#27803a): fundo do aviso verde, texto branco.
- **Erro do login** (#b3261e): texto e borda do alerta junto ao formulário.

### Named Rules
**The Measured Contrast Rule.** Toda cor nova de identidade precisa dar ≥4,5:1 para texto e ≥3:1 para borda/foco, nos dois modos. Se a cor da marca não atinge, a identidade define uma variante (`-on-dark`, `compose-on-rail`, `secondary-tint`) em vez de aceitar a falha.

**The Error Stays Bright Rule.** `@color-error` do Elastic não muda. O "Sair" no trilho tem o rótulo na cor dos outros botões do trilho (o vermelho não passava 4,5:1 nos trilhos das identidades) e só o ícone em coral claro (`@triade-color-logout-icon`, #ff9b98). Os vermelhos sobre fundo claro usam `@color-list-flagged` e `@color-btn-danger-background`.

**The Secondary Text Rule.** Texto secundário (remetente/data/tamanho na linha selecionada, tamanho de anexo) usa `@triade-secondary-tint-selected` para manter 4,5:1 também sobre o fundo de seleção; no escuro, `@color-dark-font`. O `@color-dark-hint` do Elastic foi clareado para #a6b8bb pelo mesmo motivo. Medido pelo teste de acessibilidade (axe) em `tests/e2e/08-acessibilidade.spec.js`.

## Typography

**Body Font:** Atkinson Hyperlegible Next (fallback Roboto, Segoe UI, system-ui), variável 200 a 800, hospedada na skin.

**Character:** projetada para leitores com baixa visão; o zero cortado e os "I/l/1" distintos são intencionais e ficam.

### Hierarchy
- **Login title** (800, 2rem): nome do produto sobre a parede.
- **Body** (400, 14px): base do Elastic (`@page-font-size`), listas, leitura, formulários.
- **List empty** (400, 0.9375rem): linha "Nenhuma mensagem em **Pasta**.", com o nome em 600.
- **Rail label** (400, 0.75rem): rótulos do trilho, para "Configurações" caber inteiro.

### Named Rules
**The Slashed Zero Stays Rule.** A fonte não tem zero sem traço e a distinção 0/O é o motivo de tê-la escolhido. Não misture outra fonte só para os dígitos.

## Layout

A estrutura é a do Elastic e não muda: trilho de 78px, lista de pastas, lista de mensagens e painel de leitura no desktop; painéis empilhados com cabeçalho na cor forte no celular. Breakpoints do Elastic: 480, 768, 1024 e 1200px.

- Linha de lista: 35px no desktop, 47px no toque.
- Acima de 1200px os botões da barra vão até 8rem, para "Responder a todos" caber.
- No celular a lista reserva espaço para o botão flutuante (Criar) não cobrir a última linha.
- Em 480px ou menos as abas rolam para o lado em vez de cortar o rótulo.

## Elevation & Depth

Plano, como o Elastic: profundidade por camadas de tom (trilho escuro, superfícies n-50, conteúdo branco) e bordas n-200. Sombras só nos menus suspensos e diálogos herdados do Elastic. No login, a parede e o cartão se separam por cor, não por sombra.

## Shapes

Raio de 0.25rem herdado do Elastic na interface interna; 0.375rem (`@triade-radius`) no login. Linhas de lista e itens do trilho são retângulos sem raio.

## Components

### Buttons
- **Primário:** fundo primária, texto branco. No modo escuro, `primary-on-dark` com texto branco.
- **Secundário:** cinza da rampa (`lighten(@color-black, 40%)`), texto branco ≥4,5:1.
- **Perigo:** #c02a27, texto branco.
- **Login "Entrar":** destaque da identidade com tinta própria (`@triade-login-action-ink`), pressão `scale(.97)` em 160ms.

### Navigation (trilho)
- Fundo `primary-strong` nos dois modos; rótulos brancos; item ativo e hover `lighten(primary-strong, 10%)`.
- "Criar email" em `compose-on-rail`.
- A base (Modo escuro, Sobre, Sair) segue a cor do trilho também no modo escuro.

### Lists
- Seleção: tom da primária sobre branco (light), #374549 (dark).
- Nome cortado mostra o nome completo ao passar o mouse ou focar (`js/triade.js`, seletor `TRUNCATED`).
- Assunto em árabe/hebraico segue a direção do próprio texto; o ícone de status fica à esquerda.

### Estado vazio "Discreto" (assinatura)
Uma linha `p.triade-list-empty[role=status]` no topo da lista, com o nome da pasta, catálogo ou grupo em negrito e, na busca, "Limpar pesquisa". Substitui o texto centralizado do Elastic e o aviso flutuante. Vale para mensagens e contatos. O painel de leitura vazio mostra o símbolo da identidade apagado (`watermark.html`).

### Ações rápidas na linha
Arquivar, lida/não lida, sinalizar e excluir à direita da mensagem, só com mouse
(`hover` + ponteiro fino) ou pelo teclado (Tab na linha em foco). Ícones de 2rem na
cor secundária, hover na primária (Excluir: vermelho de perigo), fundo da linha
com degradê sobre o fim do assunto. Agem só na linha, sem selecionar nem abrir.
Escondem a bandeira de contorno do Elastic para não duplicar "Sinalizar".

### Leitura "Folha"
Escolhida em 2026-12-03 entre três protótipos (Sereno, Folha, Editorial). A mensagem
é um cartão branco (raio .875rem, borda `@triade-n-100`, sombra leve tingida da
marca) sobre o fundo `@triade-n-50`; no escuro, cartão um tom acima do fundo do
Elastic, sem sombra. Ordem dentro do cartão: assunto (1,25rem, 700) → remetente
(avatar com iniciais na primária sobre tinta 7%, nome em negrito, endereço
discreto, "para você, … e mais N" que abre os cabeçalhos do Elastic, data curta
"· há N dias" com a data completa no título) → texto → anexos → resposta rápida.
- Detalhes, Cabeçalhos, Texto simples/HTML, Nova janela e Imprimir ficam no menu
  "Mais opções" (⋯); os links do Elastic continuam no HTML, ocultos.
- Texto simples usa a fonte da marca (não monoespaçada) com no máximo 68ch.
  E-mail em HTML mantém o visual de quem enviou.
- Anexos: miniaturas em grade (imagem real via `_thumb=1`; nos outros, selo do
  tipo com cor por família: PDF vermelho, planilha verde, documento azul…), "Ver"
  e "Baixar" ao passar o mouse ou focar. A prévia grande de imagem do Elastic no
  fim do texto some (seria repetida).
- Resposta rápida: campo "Responder a Fulano…", botões de contorno "Todos" e
  "Encaminhar". Envio com 5 s para desfazer; Ctrl+Enter envia; o texto fica
  guardado na sessão ao trocar de mensagem; "abrir editor completo" leva o texto
  para o Escrever. Campo em 16px (o celular não dá zoom).
- Até 480px o cartão ocupa a largura toda, sem borda nem raio. (O iframe da
  leitura no computador já tem menos de 768px: não use esse corte aqui.)

### Avisos (toasts)
Só para o que a tela ainda não diz. Busca sem resultado e "N contatos encontrados" não geram aviso, porque a lista e o rodapé já informam.

## Do's and Don'ts

### Do:
- **Do** mudar uma identidade só em `_brand.less`, imagens e `meta.json`.
- **Do** rodar `scripts/test.ps1` depois de mudar cor: `03-white-label` mede o contraste de cada identidade.
- **Do** usar o estado vazio "Discreto" em qualquer lista nova.
- **Do** usar `@triade-ease-out` (cubic-bezier(.23, 1, .32, 1)) e respeitar `prefers-reduced-motion`.

### Don't:
- **Don't** mover, renomear ou trocar ícones de ações do Elastic.
- **Don't** editar o Elastic ou o core; sobrescrever por herança e registrar o hash em `templates/UPSTREAM.sha256`.
- **Don't** inventar logotipos oficiais: `images/` tem placeholders.
- **Don't** usar cinza solto: derive da rampa `@triade-n-*`.
- **Don't** animar ações de teclado ou de lista; movimento só no login.
