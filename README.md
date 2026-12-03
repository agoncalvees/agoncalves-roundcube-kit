# TRIADE Webmail - laboratório e skin white-label

Laboratório local do **Roundcube 1.6.20** para desenvolver a skin corporativa
**TRIADE** (derivada do Elastic) e a base white-label das identidades TRIADE,
GOBPB, TERN e DANAUS.

> Fundação técnica. O redesign definitivo ainda **não** foi feito: a skin tem só
> uma alteração visual pequena e verificável (cores via tokens, faixa de
> identidade, bloco de identidade no login).

**Regra:** este projeto nunca acessa o servidor de produção. O laboratório usa
somente servidores locais em containers e dados fictícios (`*.test`, `*.example`).

## Pré-requisitos (Windows)

- Docker Engine + Compose **no Windows** (Docker Desktop) **ou** dentro de uma
  distro WSL2. Os scripts detectam sozinhos; para forçar uma distro:
  `$env:TRIADE_WSL_DISTRO = 'nome-da-distro'`. A escolha fica em `.lab/local.json`.
- Node.js 20+ (compilação LESS e Playwright). Python não é necessário no host:
  o script de carga roda num container.
- Porta 8080 livre (configurável com `LAB_HTTP_PORT` no `.env`).

Neste computador: Docker 26.1 / Compose 2.26 rodam na distro WSL2
`postgrid-debian13` (Debian 13); não há Docker no Windows. Os containers usam o
projeto Compose `triade-webmail`, separado de qualquer outro projeto da distro.

## Uso rápido (PowerShell)

```powershell
.\scripts\start.ps1            # sobe tudo, compila a skin se preciso e popula as caixas
.\scripts\stop.ps1             # para (use -Down para remover containers; -Purge apaga o banco)
.\scripts\build.ps1            # compila as skins (-Watch recompila ao salvar .less)
.\scripts\seed.ps1 -Reset      # recria as mensagens fictícias (-Check só conta)
.\scripts\seed.ps1 -Limites    # recria a conta de pior caso (nomes longos, RTL, 1.284 msgs; ~2 min)
.\scripts\test.ps1             # verificações de infraestrutura + Playwright
.\scripts\package.ps1          # gera dist\triade-skins-<versão>.tar.gz (todas as identidades)
.\scripts\package.ps1 -Identidade tern   # só base + TERN + plugin + config-tern.inc.php
.\scripts\start.ps1 -Skin triade_tern   # sobe com outra identidade como padrão
```

Se a política de execução bloquear scripts:
`powershell -ExecutionPolicy Bypass -File .\scripts\start.ps1`.

- URL: <http://localhost:8080> (publicado só em `127.0.0.1`)
- Contas (senhas exclusivamente demonstrativas, definidas em `.env`):

| Conta | Senha |
|---|---|
| admin@triade.test | demo-admin-2026 |
| comercial@triade.test | demo-comercial-2026 |
| suporte@triade.test | demo-suporte-2026 |

## Arquitetura do laboratório

```
Windows (este diretório) --bind mount--> container roundcube (Apache + PHP 8.4.27)
                                             │  rede "frontend": 127.0.0.1:8080 -> :80
                                             │  rede "backend" (internal, sem internet)
                                             ├── db    mariadb:11.8.10   (volume db_data)
                                             └── mail  greenmail 2.1.16  (IMAP 3143 / SMTP 3025)
```

- Imagens: `roundcube/roundcubemail:1.6.20-apache`, `mariadb:11.8.10`,
  `greenmail/standalone:2.1.16`, `python:3.13-slim` (carga). Tags conferidas no
  Docker Hub.
- O GreenMail nunca faz relay: toda mensagem fica local, inclusive para domínios
  externos fictícios. Ele guarda as mensagens **em memória** - `start.ps1`
  repopula as caixas automaticamente quando estão vazias.
- Configuração do Roundcube no lab: `lab/roundcube/config/triade-lab.inc.php`
  (pt_BR, America/Sao_Paulo, pastas especiais, sem corretor ortográfico externo).

## Desenvolvimento da skin

1. Edite `roundcube/skins/triade/...` no Windows.
2. Templates/JS/imagens: basta recarregar o navegador.
3. LESS: `.\scripts\build.ps1` (ou `-Watch`) e recarregue. Não é preciso
   reiniciar containers. Alternativa: `LAB_DEVEL_MODE=1` no `.env` + `start.ps1`
   compila LESS no navegador (mais lento; útil para inspeção).

Estrutura e convenções: `roundcube/skins/triade/README.md`.
White-label: `docs/white-label.md`. Plugins de produção: `docs/compatibilidade-plugins.md`.
Implantação futura: `docs/deploy-debian.md`.

## Estrutura

```
compose.yaml                 serviços do laboratório
.env.example                 valores demonstrativos (copiado para .env)
lab/roundcube/config/        configuração do Roundcube (somente lab)
lab/seed/seed.py             gerador de ~96 mensagens fictícias pt-BR
roundcube/skins/triade/      skin base (estende elastic)
roundcube/skins/triade_*/    identidades (estendem triade): gobpb, tern, danaus
scripts/                     start, stop, build, seed, test, package (+ lib/Lab.ps1)
tools/build-skins.mjs        compilação LESS (less + clean-css)
tests/e2e/                   testes Playwright
docs/                        white-label, compatibilidade, deploy, screenshots
```

Gerados e ignorados pelo Git: `.cache/` (cópia do Elastic extraída da imagem
oficial, usada só para compilar), `node_modules/`, `dist/`, `test-results/`,
`playwright-report/`, `.lab/`, `.env`, `*.css` compilados das skins.

## Testes

`.\scripts\test.ps1` executa:

- Infraestrutura: containers ativos; porta só em 127.0.0.1; rede backend
  `internal`; db/mail sem rede externa; IMAP/SMTP apontando só para o GreenMail;
  ausência de conexões de saída inesperadas; nenhuma referência ao servidor de
  produção em código/config; templates sobrescritos ainda batem com o Elastic da
  imagem; CSS servido idêntico ao arquivo local.
- Playwright (`tests/e2e`): skin e herança, tokens, login, leitura com anexo,
  conversa, pesquisa, pastas especiais, envio e recebimento, criar/excluir pasta,
  troca de identidade (GOBPB/TERN/DANAUS) e UI do plugin password.
  Screenshots em `docs/screenshots/`.

## Licenças

O Roundcube (GPLv3+) e o Elastic (CC BY-SA 3.0) **não** são copiados para este
repositório: o lab usa a imagem oficial e a skin herda o Elastic em tempo de
execução. As skins TRIADE são obras derivadas do Elastic e seguem a CC BY-SA 3.0
com os créditos originais - ver `roundcube/skins/triade/LICENSE.md`.
Logotipos em `images/` são placeholders provisórios, não marcas oficiais.
