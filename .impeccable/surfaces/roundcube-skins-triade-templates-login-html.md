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

THESIS: Entrar é chegar à recepção do cliente: a parede de marca à esquerda, o balcão à direita. Recusa o cartão centralizado sobre fundo neutro do Elastic, em que a marca é um logo pequeno.

OWN-WORLD: Parede = metade esquerda inteira (50%), sem cantos nem margem, com a imagem de fundo oficial da identidade (token @triade-wall-image) sobre a cor forte da marca; sem textos na TRIADE (pedido do usuário: "pode tirar tudo isso"). Balcão: metade direita branca, logotipo oficial, rótulos visíveis, botão primário cheio. Neutros de rampa derivada da marca.

STORY: O usuário reconhece a própria empresa antes de ler qualquer coisa, lê um comunicado opcional do cliente e entra sem procurar nada.

FIRST VIEWPORT: Desktop: 50% / 50% ("quero a pagina do login 50% 50% nao quero os cantos arendodados"). Esquerda: imagem cobrindo a metade. Direita: coluna de 400px centralizada com logotipo, "Entrar na sua conta", e-mail, senha, botão Entrar; erro aparece acima dos campos. Celular: imagem vira faixa superior de ponta a ponta; formulário logo abaixo, sem rolagem.

FORM: Recepção corporativa, posição 4 da minha lista. seed:cb8930b579588a93

SIGNATURE: a parede de marca (cor cheia do cliente + nome em escala arquitetônica) que no app continua como o trilho do menu.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
