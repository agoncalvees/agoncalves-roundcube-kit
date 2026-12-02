# Identidade DANAUS (skin `triade_danaus`)

Skin de identidade que estende `triade` (que por sua vez estende o Elastic,
(c) The Roundcube Dev Team / Aleksander Machniak, CC BY-SA 3.0 - ver
`../triade/LICENSE.md`).

Contém somente:

- `meta.json` - nome do produto, textos da tela de login, suporte, logos (`skin_logo`).
- `styles/_brand.less` - tokens da identidade (cores provisórias).
- `styles/{styles,embed,print}.less` - importam a base TRIADE + `_brand.less`.
- `images/` - **placeholders** de logo/favicon. Substituir pelos arquivos oficiais
  do cliente quando fornecidos (não inventar logotipos).

Não adicione templates aqui: ajustes de layout pertencem à skin `triade`.
