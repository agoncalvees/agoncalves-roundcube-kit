# Prompt de continuidade - TRIADE Webmail (skin white-label para Roundcube)

Você vai continuar um projeto já em andamento. Leia tudo antes de agir.

## Regras invioláveis

- **Nunca** conectar, acessar ou modificar o servidor de produção `papa1` (nem SSH, HTTP ou IMAP). Quem executa comandos lá é o usuário; você só prepara roteiros e arquivos.
- Não editar o Elastic nem o core do Roundcube: tudo por herança de skin (`"extends"` no `meta.json`) e pelo plugin próprio `triade`.
- Só dados fictícios no laboratório (`*.test`, `*.example`), senhas demonstrativas no `.env`.
- Não inventar logotipos oficiais; só usar arquivos enviados pelo usuário.
- Preservar licenças (Elastic CC BY-SA 3.0; Roundcube GPLv3+).
- Nada pode afetar os outros clientes do `papa1` (GOBPB, atas, danaus etc.).

## O projeto

- Repositório: `https://github.com/agoncalvees/agoncalves-roundcube-kit` (branch `main`). Pasta local: `C:\Users\triade\Documents\triade-webmail` (Windows 10, PowerShell).
- Laboratório local em Docker: Roundcube **1.6.20** (imagem oficial, PHP 8.4.27) + MariaDB 11.8.10 + GreenMail 2.1.16 (IMAP/SMTP em memória, sem relay). URL `http://localhost:8080`.
- O Docker roda **dentro da distro WSL2 `postgrid-debian13`** (não há Docker no Windows). Os scripts usam `scripts/lib/Lab.ps1`. A VM do WSL desliga quando ociosa: mantenha uma sessão aberta (`wsl -d postgrid-debian13 -e sleep infinity`) ou rode `.\scripts\start.ps1` de novo.
- Scripts (PowerShell): `start.ps1 [-Skin triade_tern] [-NoSeed]`, `stop.ps1`, `build.ps1 [-Watch]` (compila LESS), `seed.ps1 [-Reset|-Check|-Limites]`, `test.ps1 [-InfraOnly]`, `package.ps1 [-Identidade tern -HostName webmail.tern.com.br]`.
- Rode os testes **sempre pelo `test.ps1`** (ele popula a conta de pior caso "limites" antes do Playwright). Playwright fixado em 1.65.0.
- `CLAUDE.md`, `README.md`, `PRODUCT.md`, `DESIGN.md` e `docs/` descrevem o projeto.

## Arquitetura da skin

- Herança: `elastic` <- `triade` (base: templates, tokens LESS, componentes, JS) <- `triade_<cliente>` (`triade_tern`, `triade_gobpb`, `triade_danaus`: só `styles/_brand.less`, imagens e `meta.json`).
- Tokens em `roundcube/skins/triade/styles/tokens/_tokens.less`; mapa para variáveis do Elastic em `_elastic-map.less`. Cada identidade redefine tokens no `_brand.less` (incluindo variantes de contraste para o modo escuro).
- Templates sobrescritos do Elastic: `login.html`, `includes/layout.html` (carrega o CSS da skin ativa; necessário no pacote Debian), `includes/footer.html`, além de outros do usuário. Hashes de origem em `templates/UPSTREAM.sha256`.
- Fonte: Atkinson Hyperlegible Next (OFL), hospedada na skin.
- Plugin `roundcube/plugins/triade`: densidade, ações rápidas na linha, leitura "Folha" e resposta rápida. É inerte fora da família de skins triade.

## O que foi feito nesta sessão

1. **Modelo de login "painel"** (padrão para todos os clientes): imagem da identidade à esquerda (token `@triade-wall-image`) e painel claro à direita (largura `clamp(22rem, 30vw, 30rem)`) com logo, "Entrar na sua conta", e-mail e senha na mesma tela, botão com seta; erro de login exibido dentro do formulário. No celular a imagem vira faixa no topo. Arquivos: `templates/login.html`, `styles/components/_login.less`.
2. **Rótulo do login conforme `username_domain`:** com ele definido, aparece "Usuário ou e-mail" e "Use seu usuário (ou e-mail completo) e sua senha." (localização em `skins/triade/localization/*.inc`, lógica em `js/triade.js`).
3. **Identidade TERN:** logos oficiais (`tern-logo.webp`, `tern-logo-negativo.webp`, `tern-simbolo-negativo.webp` no menu, `favicon.png`) e imagem do login (`tern-login.webp`, 1586x992; o ideal seria 2560x1600). Originais em `brand-assets/tern/originais/`. Cores: primária `#3c3d3c`, forte `#2a2b2a`, destaque `#cd9142`, modo escuro `#9a6726` / link `#e0b07a` (contraste conferido). Direção visual e guia de corte em `docs/direcao-visual-tern.md` e `docs/tern-login-guia.png`.
4. **Resposta rápida com anexos** (`js/triade.js` + `plugins/triade/triade.php`): botão "Anexar", arrastar e soltar, lista com remover; envio multipart para `plugin.triade-quick-reply`; os anexos entram como no Escrever (`addAttachment`). Aviso ao clicar "abrir editor completo" com anexos ("O anexo não vai para o editor completo…", com "Abrir mesmo assim" e "Continuar aqui").
   - **Limites lidos do servidor**, sem valor fixo: por arquivo = `upload_max_filesize`; soma = mínimo entre `post_max_size` − 64 KB e (`max_message_size` − 64 KB) ÷ 1,33 (base64); quantidade = `max_file_uploads`. O servidor confere de novo com o corpo real (que inclui a citação). Exposto ao JS em `rcmail.env.triade.upload`.
5. **Lab espelhando a produção:** PHP 100M/150M/512M (`lab/roundcube/php/zz-triade-lab.ini`), `max_message_size = 150M`. Isolamento por **bloco `if` por `HTTP_HOST`** em `lab/roundcube/config/triade-lab.inc.php` (`include_host_config = false`, como em produção): `http://127.0.0.1:8080` simula `webmail.tern.com.br` (com `username_domain`), `localhost` simula os demais clientes.
6. **Pacote por cliente:** `.\scripts\package.ps1 -Identidade tern -HostName webmail.tern.com.br` gera `dist/triade-tern-0.1.0.tar.gz` com `skins/triade`, `skins/triade_tern`, `plugins/triade`, o roteiro e dois trechos para colar no `config.inc.php`:
   - `trecho-config-tern-piloto.php`: libera `triade_tern` em Configurações (só se a lista de skins já existir) e adiciona o plugin `triade` no host da TERN, **sem** trocar a skin padrão.
   - `trecho-config-tern.php`: `skin = triade_tern`, `skins_allowed = ['triade_tern']`, `dont_override += skin`, plugin `triade`, só no host da TERN.
   - Os dois **só acrescentam** às listas (`array_merge`); testados contra uma configuração simulada com `xskin`, `password` e `tern_branding`: nada é removido, e os outros hosts ficam idênticos.
7. **Roteiro de produção:** `docs/implantacao-tern-papa1.md` (também vai no pacote), com fases: levantamento (só leitura), backup, proteção dos outros hosts (`skins_allowed` explícito se o global for vazio), instalação, piloto, tornar padrão, conferência, consolidação futura dos blocos da TERN e reversão.
8. **Testes:** corrigidos a condição de corrida do avatar na leitura (o código só funcionava se a foto já tivesse falhado), os helpers de pior caso (criam pela interface o grupo vazio e a identidade longa, esperam o catálogo carregar, inclusive no celular) e a espera pela recarga ao trocar a skin nos testes 03, 08 e 09. Referências visuais `-win32` adicionadas.
   - Resultado: 48 passaram na suíte completa; as 3 falhas eram instabilidade dos testes (lab lento ou corrida já corrigida) e passaram ao rodar de novo. **Pendente:** as referências `-darwin` (Mac) estão desatualizadas; no Mac rode `npx playwright test tests/e2e/09-regressao-visual.spec.js --update-snapshots`.

Commits: `c025945` (enviado ao GitHub) e `349c3e1` (correção dos testes, **ainda não enviado**: `git push origin main`).

## Produção (papa1): o que já se sabe

- Multiempresa: atas.com.br, danaus.com.br, gobpb.org, mail.tern.com.br, tern.com.br. Debian 13, Roundcube 1.6.20 (pacote Debian), Apache 2 com vhosts próprios para `papa1.danaus.com.br`, `webmail.gobpb.org` e `webmail.tern.com.br` (`/etc/apache2/sites-enabled/webmail.tern.com.br.conf`).
- TERN acessa `https://webmail.tern.com.br/roundcube/`.
- `include_host_config = false`. O isolamento é por **blocos `if` no `/etc/roundcube/config.inc.php`**. O GOBPB usa o bloco `// GOBPB_CUSTOM_THEME` (`skin`, `skins_allowed`, `dont_override`, `product_name` etc.).
- A TERN já tem 3 blocos com a condição `strtolower(explode(':', $_SERVER['HTTP_HOST'] ?? '', 2)[0]) === 'webmail.tern.com.br'`, que definem `username_domain = tern.com.br`, `username_domain_forced = false`, `login_username_filter = null`, `product_name = Webmail TERN`, `skin_logo` em `/branding/` e o plugin `tern_branding`. **Não editar nem remover esses blocos**: o bloco novo vai depois deles.
- Plugins globais: `xskin` (arquivos não localizados; efeito não confirmado) e `password`.
- Limites: `upload_max_filesize=100M`, `post_max_size=150M`, `memory_limit=512M`, `max_message_size=150M`. Conferir `postconf message_size_limit` (o padrão do Postfix é ~10 MB).

## Próximo passo (onde paramos)

O usuário quer colocar em produção **pelo piloto**. Pacote pronto em `dist\` (SHA256 `20863973d92f64ab0a0fc0bab688506a107a447ac9f020f1f211113262e98e99`). Antes de ligar o piloto, falta **a saída do levantamento (só leitura)**, que o usuário vai executar no papa1:

```sh
grep -n "tern_branding" /etc/roundcube/config.inc.php
D=$(ls -d /usr/share/roundcube/plugins/tern_branding /var/lib/roundcube/plugins/tern_branding 2>/dev/null | head -1); echo "$D"; ls -laR "$D"
grep -nE "add_hook|include_stylesheet|include_script|skin|logo" -r "$D"
grep -nE "^\s*\\\$config\['(skins_allowed|plugins)'\]" /etc/roundcube/config.inc.php
grep -nE "HTTP_HOST" /etc/roundcube/config.inc.php
postconf message_size_limit
```

Ao analisar:

- **`tern_branding`:**
  - Se tiver templates em `skins/elastic/` dentro do plugin: eles também valem para a TRIADE (que herda do Elastic). Há conflito provável; resolva no lab antes do piloto.
  - Se injetar CSS/JS sem checar a skin: há risco visual; compare no piloto e depois condicione o plugin à skin ou retire-o só do bloco da TERN.
  - Se só definir logo ou nome do produto: sem conflito, porque o `meta.json` da `triade_tern` vale por cima enquanto ela está ativa.
- **`skins_allowed` global vazio:** os hosts sem bloco próprio passariam a listar as pastas novas. Torne explícita a lista atual antes de copiar as skins (sem efeito para os usuários).
- **Depois:** backup → copiar as skins e o plugin → colar `trecho-config-tern-piloto.php` no final do `config.inc.php` → `php -l` → piloto com 2 ou 3 usuários (checklist na fase 5 do roteiro) → só então `trecho-config-tern.php` (TERN como padrão).
- **Pontos a validar no piloto:** o `HTTP_HOST` recebido pelo PHP, os arquivos da skin carregando em `/roundcube/` (sem 404), login só com o usuário, o comportamento do `xskin` e o GOBPB inalterado.
