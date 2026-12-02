---
version: 1
slug: "roundcube-skins-triade-templates-login-html"
primary_target: "roundcube/skins/triade/templates/login.html"
related_targets: ["roundcube/skins/triade/styles"]
---

# Tela de login (skin triade e identidades)

Mode: Operate (tarefa: entrar). Público: equipes corporativas dos clientes, desktop e celular.
Constraints: herança do Elastic; formulário e campos do Roundcube; acessível (WCAG AA); modo escuro;
identidades só por tokens/imagens/meta.json. Referência de acabamento do usuário: login split da
Webflow (painel escuro recortado com cantos arredondados à esquerda, formulário limpo à direita).

## Direction contract

THESIS: Entrar é atravessar a marca: a parede do cliente é a página inteira e o formulário fica sobre ela, sem cartão. Escolhida em 2026-12-02 entre 4 variações (Recepção 50/50, Horizonte, Assinatura, Imersão). Recusa o cartão centralizado sobre fundo neutro do Elastic e a divisão 50/50 anterior.

OWN-WORLD: Parede = viewport inteira, imagem oficial da identidade (@triade-wall-image) sobre a cor forte da marca, com véu radial na cor da parede atrás do formulário. Texto branco; botão "Entrar" na cor de destaque (@triade-login-action / -ink, ≥3:1 contra a parede, texto ≥4,5:1). Logotipo negativo. Igual nos modos claro e escuro.

STORY: O usuário reconhece a própria empresa antes de ler qualquer coisa, lê um comunicado opcional do cliente abaixo do formulário e entra sem procurar nada.

FIRST VIEWPORT: Desktop: coluna de 400px centralizada sobre a imagem: logotipo, "Entrar na sua conta", e-mail, senha, botão Entrar; erro acima dos campos. Celular: mesma coluna no alto, véu uniforme, sem rolagem até 667px.

MOTION: a imagem assenta ao abrir (escala 1,04→1, 900ms ease-out) e o formulário sobe 8px (420ms); botão encolhe 2% ao pressionar. Nada com movimento reduzido.

SIGNATURE: a imagem da marca de ponta a ponta com o botão dourado; no app, a cor da parede continua como o trilho do menu.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
