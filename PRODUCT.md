# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Equipes corporativas das empresas clientes da TRIADE (comercial, suporte,
administrativo), usando o webmail no trabalho diário em desktop e no celular.

## Product Purpose

Webmail corporativo white-label baseado no Roundcube 1.6: cada cliente recebe
um webmail com a própria identidade (logo, cores, nome do produto, suporte,
tela de login), sem manter um tema separado por cliente. Sucesso: o usuário
final percebe o webmail como produto da própria empresa, e a TRIADE adiciona um
cliente novo mexendo só em tokens, imagens e textos.

## Positioning

Uma base única (skin `triade`, derivada do Elastic) com identidades por cliente
por herança nativa do Roundcube: a marca do cliente fica em primeiro plano, não
"um Roundcube recolorido". Objetivo principal declarado: **marca própria forte**.

## Operating Context

- Roundcube 1.6.20 em Debian 13 (Apache, PHP 8.4, MariaDB, Postfix/Dovecot).
- Produção com os plugins xskin e password ativos.
- Identidades atuais: TRIADE, GOBPB, TERN, DANAUS.
- Desenvolvimento em laboratório local (Docker) com dados fictícios.

## Capabilities and Constraints

- Todas as funções do Roundcube (ler, compor, enviar, pesquisar, pastas,
  contatos, configurações) devem continuar funcionando; o tema não remove
  funcionalidade.
- Sem modificar o Elastic nem o core; somente herança de skin.
- A produção usa o plugin **xskin** (pago). Ele não será analisado nem trazido
  para o laboratório; a convivência só será vista na implantação
  (`docs/compatibilidade-plugins.md` resume as fontes públicas).
- Desktop e celular.
- Para não gerar chamados de suporte, preservar: a posição dos elementos
  (menu à esquerda, pastas, lista e leitura como no Elastic), os ícones e
  rótulos das ações, e o modo escuro.

## Brand Commitments

- Existem **manuais de marca oficiais** dos clientes; os de GOBPB, TERN e
  DANAUS entram só na implantação de cada um. Até lá, logos e cores são placeholders; não inventar logotipos oficiais.
- O tema é de autoria de Arthur Gonçalves, feito para a TRIADE.

## Evidence on Hand

- Logos/cores oficiais: ainda não fornecidos (placeholders em
  `roundcube/skins/*/images`).
- Screenshots do estado atual: `docs/screenshots/`.

## Product Principles

1. A marca do cliente é protagonista; o Roundcube é infraestrutura invisível.
2. Uma base, muitas identidades: personalização só por tokens, imagens e textos.
3. Nunca trocar funcionalidade ou hábito de uso por estética.
4. Acessível por padrão, não como ajuste posterior.

## Accessibility & Inclusion

Exigência de acessibilidade confirmada (norma exata a definir: WCAG 2.x AA
como mínimo de trabalho até a confirmação).
