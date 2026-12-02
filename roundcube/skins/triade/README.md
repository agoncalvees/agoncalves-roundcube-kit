# Skin TRIADE (Roundcube 1.6)

Skin corporativa white-label derivada do **Elastic** (c) The Roundcube Dev Team /
Aleksander Machniak - licença CC BY-SA 3.0 (ver `LICENSE.md`).

Herança: `triade` estende `elastic`; cada identidade (`triade_gobpb`,
`triade_tern`, `triade_danaus`) estende `triade` e só contém tokens, imagens e
`meta.json`.

```
triade/
├── meta.json                 # "extends": "elastic" + textos/config da identidade padrão
├── templates/                # SOMENTE templates sobrescritos (o resto vem do Elastic)
│   ├── login.html            # bloco de identidade na tela de login
│   ├── includes/layout.html  # carrega o CSS da skin ATIVA (compatível com o pacote Debian)
│   ├── includes/footer.html  # carrega js/triade.js
│   └── UPSTREAM.sha256       # hashes do Elastic de origem (checados em scripts/test.ps1)
├── styles/
│   ├── styles.less           # entrada: Elastic -> tokens -> mapeamento -> componentes
│   ├── embed.less, print.less
│   ├── tokens/_tokens.less   # design tokens (fonte única de cores/tipografia/forma)
│   ├── tokens/_elastic-map.less  # tokens -> variáveis do Elastic
│   ├── components/           # _typography, _identity, _login (tela "recepção")
│   └── *.css, *.min.css      # GERADOS por scripts/build.ps1 (não editar)
├── localization/             # textos da skin (pt_BR, en_US): título do login, rótulos
├── js/triade.js              # JavaScript complementar (rótulo "E-mail" no login)
├── images/                   # logo.svg, logo-dark.svg, logo-small.svg, favicon.svg (placeholders)
│   └── icons/                # ícones próprios (futuro)
└── fonts/                    # Atkinson Hyperlegible Next (OFL), self-hosted
```

Compilação: `scripts/build.ps1` (gera `styles.css` **e** `styles.min.css`).
Ver `docs/white-label.md` para o motivo do override de `includes/layout.html`.

Créditos: Roundcube Webmail, skin Elastic - https://roundcube.net
