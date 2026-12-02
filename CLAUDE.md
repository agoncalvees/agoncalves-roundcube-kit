# CLAUDE.md

Laboratório Roundcube 1.6.20 + skin white-label TRIADE (derivada do Elastic). Detalhes em README.md.

## Regras invioláveis
- NUNCA conectar, acessar ou modificar o servidor de produção (papa1). Nada de SSH/HTTP/IMAP para ele.
- Não publicar o repositório nem enviar dados para serviços externos.
- Só dados fictícios (`*.test`, `*.example`); senhas só demonstrativas (`.env`).
- Não editar o Elastic nem o core do Roundcube; tudo via herança (`"extends"` no meta.json).
- Não inventar logotipos oficiais: `images/` contém placeholders.
- Preservar créditos/licenças (Elastic CC BY-SA 3.0; Roundcube GPLv3+).

## Comandos (PowerShell)
- `.\scripts\start.ps1` / `.\scripts\stop.ps1` - lab em http://localhost:8080
- `.\scripts\build.ps1 [-Watch]` - compila LESS (necessário após editar .less)
- `.\scripts\test.ps1` - infra + Playwright (screenshots em docs/screenshots)
- `.\scripts\seed.ps1 [-Reset|-Check]`, `.\scripts\package.ps1`

## Ambiente desta máquina
- Docker só existe dentro da distro WSL2 `postgrid-debian13`; scripts usam `scripts/lib/Lab.ps1` (`Invoke-LabDocker`).
- Do Git Bash, chame `wsl.exe` com `MSYS_NO_PATHCONV=1`. O aviso "Failed to start the systemd user session" é inofensivo.
- Scripts .ps1 devem ser UTF-8 **com BOM** (Windows PowerShell 5.1); JSON/JS sem BOM.
- Playwright fixado em 1.65.0 (usa o Chromium já em cache).

## Arquitetura da skin
- `elastic` <- `triade` (templates/tokens/componentes) <- `triade_<cliente>` (só `_brand.less`, imagens, meta.json).
- Tokens: `roundcube/skins/triade/styles/tokens/_tokens.less`; mapa para variáveis Elastic em `_elastic-map.less` (lazy eval do LESS: última definição vence).
- Overrides de template: `login.html`, `includes/layout.html` (CSS por `env:skin` - necessário no pacote Debian, que tem elastic/styles/styles.css), `includes/footer.html`. Hashes de origem em `templates/UPSTREAM.sha256`.
- Build gera `styles.css` e `styles.min.css` (ambos ignorados pelo Git).
- Textos/branding por identidade em `meta.json > config` (product_name, skin_logo, triade_login_*, triade_support_*).
- GreenMail é em memória: reiniciar `mail` apaga as mensagens (start.ps1 repopula).
