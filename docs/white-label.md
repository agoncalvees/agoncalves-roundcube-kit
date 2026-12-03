# Arquitetura white-label

## Princípio

Uma skin base (`triade`) concentra **todos** os templates, componentes e regras.
Cada cliente é uma **skin de identidade** mínima que usa a herança nativa do
Roundcube (`"extends"` no `meta.json`, resolvida recursivamente):

```
elastic  (oficial, intocado)
   └── triade            templates sobrescritos, tokens, componentes, JS
         ├── triade_gobpb    tokens + imagens + meta.json
         ├── triade_tern     tokens + imagens + meta.json
         └── triade_danaus   tokens + imagens + meta.json
```

Nenhum template é duplicado entre identidades. O nome `triade_gobpb` evita
conflito com a skin `gobpb` já existente na produção de referência.

## O que cada identidade configura

| Item | Onde | Observação |
|---|---|---|
| Cores (primária, menu, destaque, fundo do login) | `styles/_brand.less` | tokens de `triade/styles/tokens/_tokens.less` |
| Logo reduzido (menu lateral) | `images/logo-small.svg` + `skin_logo["*"]` | também aparece apagado no painel de leitura vazio (`triade/watermark.html` lê o logo do menu; não copie esse arquivo) |
| Favicon | `images/favicon.svg` + `skin_logo["[favicon]"]` | |
| Nome do produto (título da página) | `meta.json > config.product_name` | |
| Imagem de fundo do login (página inteira) | `@triade-wall-image` em `styles/_brand.less` | `none` = só a cor da parede; a imagem precisa de área lisa no centro |
| Botão "Entrar" | `@triade-login-action` / `@triade-login-action-ink` | ≥3:1 contra a parede e texto ≥4,5:1 |
| "Criar email" no menu lateral | `@triade-color-compose-on-rail` | padrão: destaque clareado; defina quando o destaque não der ≥4,5:1 sobre `@triade-color-primary-strong` (danaus, gobpb) |
| Texto secundário (remetente, data, dicas) | `@triade-secondary-tint` | padrão 40%; baixe se o remetente ficar abaixo de 4,5:1 (gobpb usa 33%). O teste `03-white-label` mede o contraste de cada identidade |
| Frase sob o logo do login | `config.triade_login_subtitle` | |
| Logo do login | `images/logo-dark.svg` + `skin_logo["login"]` e `["login[dark]"]` | versão para fundo escuro nos dois modos (o login é sempre sobre a parede) |
| Suporte (e-mail/telefone) | `config.triade_support_email` / `triade_support_phone` | `support_url` também é suportado |
| Cor da barra do navegador móvel | `meta.json > meta.theme-color` | |
| Recursos do plugin `triade` ligados | `meta.json > config.triade_features` | `density`, `row_actions` (ações rápidas na linha), `quick_reply` (resposta rápida na leitura); ex.: `{"row_actions": false}`; ausente = ligado. Ver `roundcube/plugins/triade/README.md` |
| Densidade padrão da lista | `config.triade_density_default` | `normal` (Elastic) ou `compact`; o usuário muda em Preferências > Aparência |

Comunicado da tela de login (`triade_login_notice_title`, `_text`, `_url`,
`_label`) é conteúdo da implantação, não da skin: defina no arquivo de
configuração do cliente (no lab: `lab/roundcube/config/triade-lab.inc.php`).
Textos fixos da interface (título "Entrar na sua conta", rótulos do diretório,
"E-mail") ficam em `triade/localization/<idioma>.inc`.

Chaves em `meta.json > config` são aplicadas pelo Roundcube como configuração
e adicionadas a `dont_override` enquanto a skin estiver ativa.

## Selecionar a identidade

- Laboratório: `scripts/start.ps1 -Skin triade_tern` (ou `LAB_SKIN` no `.env`).
- Produção (futuro): `$config['skin'] = 'triade_tern';` no arquivo de
  configuração do host/virtual host correspondente. Para várias marcas no mesmo
  servidor, use um arquivo de configuração por domínio (`include_host_config`).

## Criar uma nova identidade

1. Copie `roundcube/skins/triade_tern` para `roundcube/skins/triade_<id>`.
2. Ajuste `meta.json`, `styles/_brand.less` e as imagens.
3. Adicione o bind mount em `compose.yaml` e o nome em `skins_allowed`
   (`lab/roundcube/config/triade-lab.inc.php`).
4. `scripts/build.ps1` e recarregue o navegador.

## Detalhe técnico importante (carregamento do CSS)

No Roundcube, um caminho `"/..."` dentro de um template é resolvido **começando
pela skin onde o template foi encontrado**. O `includes/layout.html` do Elastic
pede `/styles/styles.css`; o pacote Debian (`roundcube-core` 1.6, trixie) traz
`skins/elastic/styles/styles.css`, então o CSS do Elastic venceria o da skin
TRIADE. A imagem Docker oficial não tem esse arquivo, o que esconderia o problema
no laboratório.

Solução: `triade/templates/includes/layout.html` (único template estrutural
sobrescrito) carrega `skins/<skin ativa>/styles/styles.css` usando `env:skin`.
Assim cada identidade carrega a própria folha, em qualquer empacotamento. O build
gera `styles.css` e `styles.min.css` em todas as skins (o Roundcube serve o
`.min.css` quando existe). O comportamento Debian foi simulado no laboratório
(cópia temporária de `styles.css` no Elastic do container) e os testes passaram.
