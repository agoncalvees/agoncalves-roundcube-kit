# Implantação da skin TRIADE · TERN no papa1

Roteiro para quem tem acesso autorizado ao papa1. **O laboratório e o Claude não
acessam o papa1**: cada comando é executado por você, na janela de mudança aprovada.

## Arquitetura real (levantamento de 2026-12-03, sem alterações no servidor)

- Servidor multiempresa: atas.com.br, danaus.com.br, gobpb.org, mail.tern.com.br,
  tern.com.br. Debian 13, Roundcube 1.6.20 (pacote Debian), PHP 8.4, Apache 2.
- VirtualHosts próprios (80 e 443) para `papa1.danaus.com.br`, `webmail.gobpb.org`
  e `webmail.tern.com.br` (`/etc/apache2/sites-enabled/webmail.tern.com.br.conf`).
  A TERN acessa por `https://webmail.tern.com.br/roundcube/`.
- `include_host_config = false`. O isolamento por cliente é feito com **blocos `if`
  por `HTTP_HOST` dentro de `/etc/roundcube/config.inc.php`**:
  - GOBPB (`// GOBPB_CUSTOM_THEME`): `skin`, `skins_allowed`, `dont_override` e outros.
  - TERN: três blocos já existentes, com `username_domain = tern.com.br`,
    `username_domain_forced = false`, `login_username_filter = null`,
    `product_name = Webmail TERN`, `skin_logo` em `https://webmail.tern.com.br/branding/`
    e o plugin `tern_branding`.
- Plugins globais: `xskin` (arquivos não localizados; efeito não confirmado) e `password`.
- Limites: `upload_max_filesize=100M`, `post_max_size=150M`, `memory_limit=512M`,
  `max_message_size=150M`.

## Princípios desta implantação

1. **Mesmo mecanismo de produção:** um bloco `if` por `HTTP_HOST`, com a mesma
   condição dos blocos atuais da TERN. `include_host_config` continua desligado.
2. **Nada muda para GOBPB, atas, danaus e demais.** O bloco só vale para
   `webmail.tern.com.br`. A lista global de plugins não é alterada.
3. **Os blocos atuais da TERN não são editados nem removidos** nesta implantação. O
   bloco novo (`// TERN_TRIADE_SKIN`) vem depois deles e só **acrescenta** à lista
   de plugins (`triade`); `tern_branding`, `xskin`, `password` e as regras de login
   continuam. A consolidação dos blocos da TERN fica para depois do piloto (fase 8).
4. **Autenticação intacta:** a skin não muda `username_domain` nem o filtro de login.
   Quando `username_domain` está definido, a tela de login passa a dizer "Usuário ou
   e-mail" (em vez de "E-mail"), porque o servidor completa o domínio.
5. **Toda fase é reversível**, com backup e `php -l` antes de recarregar.

Validado no lab (o mesmo `if` simulando o host da TERN em `http://127.0.0.1:8080`,
incluindo o `username_domain`): login só com o usuário funciona com a skin nova,
e os demais hosts ficam idênticos. Os trechos do pacote também foram testados
contra uma configuração simulada com `xskin`, `password` e `tern_branding`: nenhum
plugin é perdido, e os hosts `webmail.gobpb.org` e `papa1.danaus.com.br` não mudam.

## 0. No Windows, antes da janela

```powershell
.\scripts\test.ps1
```
```powershell
.\scripts\package.ps1 -Identidade tern -HostName webmail.tern.com.br
```

Leve `dist\triade-tern-<versão>.tar.gz` e `dist\SHA256SUMS`. O pacote contém
`skins/triade`, `skins/triade_tern`, `plugins/triade`,
`trecho-config-tern-piloto.php`, `trecho-config-tern.php`, este roteiro e o
`MANIFEST.sha256`.

## 1. Levantamento complementar (só leitura)

### 1.1 Plugin `tern_branding` (prioridade: possível conflito com a skin)

```sh
grep -n "tern_branding" /etc/roundcube/config.inc.php
D=$(ls -d /usr/share/roundcube/plugins/tern_branding /var/lib/roundcube/plugins/tern_branding 2>/dev/null | head -1); echo "$D"
ls -laR "$D"
grep -nE "add_hook|include_stylesheet|include_script|register_handler|add_texts|config->set|skin|logo|product_name" -r "$D"
grep -nE "Alias|DocumentRoot|branding" /etc/apache2/sites-enabled/webmail.tern.com.br.conf
```

Classifique o que ele faz e siga a linha correspondente:

| O `tern_branding`... | Efeito com a skin TRIADE · TERN | Decisão |
|---|---|---|
| só define `skin_logo`/`product_name`/textos | a skin já define os seus no `meta.json`, que vale por cima enquanto ela está ativa | manter; sem conflito |
| injeta CSS/JS (`include_stylesheet`/`include_script`) sem checar a skin | estilos feitos para o Elastic aplicados sobre a TERN: risco de quebra visual | no piloto, comparar telas; depois, condicionar o plugin à skin ou retirá-lo do bloco da TERN (fase 8) |
| tem templates em `skins/elastic/` dentro do plugin | **valem também para a TRIADE**, que herda do Elastic | conflito provável: tratar antes do piloto (me envie a lista de arquivos) |
| usa hooks de login (`authenticate`, `login_after`, `template_object_loginform`) | pode alterar o formulário que a skin estiliza | testar login no piloto com atenção |

Se possível, copie o diretório do plugin (sem segredos) para o lab: eu reproduzo o
conflito e ajusto a skin antes de ir para produção.

### 1.2 Configuração atual

```sh
dpkg -l roundcube-core | tail -1
grep -nE "HTTP_HOST|_CUSTOM_THEME" /etc/roundcube/config.inc.php
grep -nE "^\s*\$config\['(skin|skins_allowed|dont_override|plugins)'\]" /etc/roundcube/config.inc.php
ls -ld /usr/share/roundcube/skins/*
ls /usr/share/roundcube/skins/elastic/styles/ | head
php -r 'echo ini_get("upload_max_filesize")," ",ini_get("post_max_size")," ",ini_get("max_file_uploads"),"\n";'
postconf message_size_limit
```

Anote:

- **Ordem no arquivo:** a linha em que o `$config['plugins']` global é definido e as
  linhas dos três blocos da TERN. O bloco novo entra **depois de todos eles**.
- **`skins_allowed` global:** se estiver vazio ou ausente, todos os hosts sem bloco
  próprio (papa1.danaus.com.br, atas...) mostram **todas** as pastas de `skins/` em
  Configurações > Interface. Ao copiar `skins/triade` e `skins/triade_tern`, elas
  passariam a aparecer lá. Ver fase 3.
- **`message_size_limit` do Postfix:** se estiver no padrão (~10 MB), anexos maiores
  serão recusados no envio, independentemente do webmail.

## 2. Backup

```sh
sudo cp -a /etc/roundcube/config.inc.php /etc/roundcube/config.inc.php.antes-tern-$(date +%F-%H%M)
sudo tar -czf /root/roundcube-antes-tern-$(date +%F-%H%M).tar.gz \
  /etc/roundcube /usr/share/roundcube/skins /usr/share/roundcube/plugins
```

## 3. Não expor as pastas novas aos outros hosts

Só necessário se o `skins_allowed` global estiver vazio/ausente (fase 1.2). Neste
caso, antes de copiar as skins, torne explícita a lista **atual** no global. Para
os usuários nada muda: as mesmas opções de hoje, agora declaradas.

```php
// Lista explícita das skins atuais (antes de instalar a TRIADE), para que pastas
// novas em skins/ não apareçam para os demais clientes.
$config['skins_allowed'] = ['elastic', 'elastic2025', 'larry', 'classic'];   // <- ajuste à lista real
```

O GOBPB e a TERN sobrescrevem esse valor nos seus blocos, como já fazem hoje.

## 4. Instalar os arquivos (ninguém vê ainda)

```sh
sha256sum -c SHA256SUMS
tar -xzf triade-tern-*.tar.gz && cd triade-tern-*/
sha256sum -c MANIFEST.sha256
sudo cp -r skins/triade skins/triade_tern /usr/share/roundcube/skins/
sudo cp -r plugins/triade /usr/share/roundcube/plugins/
for d in /usr/share/roundcube/skins/triade /usr/share/roundcube/skins/triade_tern /usr/share/roundcube/plugins/triade; do
  sudo chown -R root:root "$d"
  sudo find "$d" -type d -exec chmod 755 {} +
  sudo find "$d" -type f -exec chmod 644 {} +
done
sudo -u www-data php -l /usr/share/roundcube/plugins/triade/triade.php
```

Sem o bloco de configuração, nenhum host usa estes arquivos.

## 5. Piloto (só webmail.tern.com.br, sem trocar o padrão)

Cole o conteúdo de `trecho-config-tern-piloto.php` (sem a linha `<?php`) **no final**
de `/etc/roundcube/config.inc.php`, depois dos blocos atuais da TERN. Ele:

- adiciona `triade_tern` à lista de skins da TERN (só se a lista existir);
- adiciona o plugin `triade` à lista da TERN (os existentes continuam);
- **não** muda a skin padrão.

```sh
sudo php -l /etc/roundcube/config.inc.php      # tem de dizer "No syntax errors"
sudo systemctl reload apache2                  # opcional; o PHP relê o arquivo a cada requisição
```

Com 2 ou 3 usuários da TERN: Configurações > Preferências > Interface >
**TRIADE · TERN**. Valide:

- [ ] **HTTP_HOST:** a opção aparece (prova que o bloco casa com o host recebido pelo PHP)
- [ ] **Assets em `/roundcube/`:** imagem do login, logotipo, fontes, ícones e favicon
      carregam (F12 > Rede, nenhum 404)
- [ ] **Login** como hoje: só usuário (domínio completado) e e-mail completo
- [ ] caixa de entrada, leitura, pesquisa, pastas, contatos, Escrever com anexo
- [ ] resposta rápida com e sem anexo; anexo de 20–50 MB; aviso do editor completo
- [ ] troca de senha (plugin `password`), modo escuro, celular
- [ ] **`tern_branding`:** comparar telas com e sem a skin; anotar qualquer estilo ou
      logo estranho
- [ ] **`xskin`:** a escolha da skin funciona e persiste após sair e entrar
- [ ] **Outros clientes:** `webmail.gobpb.org` e `papa1.danaus.com.br` idênticos a antes

A tela de login no piloto continua a atual (a skin escolhida só vale depois de entrar).

## 6. Tornar padrão na TERN

Substitua o bloco do piloto pelo conteúdo de `trecho-config-tern.php` (mesmo local,
mesmo cuidado):

- `skin = triade_tern` e `skins_allowed = ['triade_tern']` **só no host da TERN**
- `dont_override` com `skin` (usuário não troca), como no GOBPB
- plugin `triade` acrescentado, sem remover nenhum

```sh
sudo php -l /etc/roundcube/config.inc.php
```

Quem tinha outra skin salva passa para a TERN automaticamente.
Enquanto a TRIADE · TERN está ativa, o `meta.json` dela define `skin_logo` e
`product_name` (logos da skin, "Webmail TERN"), por cima dos valores do bloco atual.

## 7. Conferência pós-mudança

```sh
sudo tail -f /var/log/roundcube/errors.log
```

- `https://webmail.tern.com.br/roundcube/`: login com a imagem e o logotipo da TERN,
  rótulo "Usuário ou e-mail"; Ctrl+U mostra `skins/triade_tern/styles/styles.min.css`.
- `https://webmail.gobpb.org/roundcube/` e `papa1.danaus.com.br`: idênticos a antes.
- Nenhum erro novo no log.

## 8. Depois do piloto: consolidar a TERN (opcional, outra janela)

Com o comportamento do `tern_branding` e do `xskin` conhecido, decida:

- manter os três blocos atuais + `TERN_TRIADE_SKIN`, ou
- unir tudo num único bloco `// TERN_CUSTOM`, mantendo integralmente
  `username_domain`, `username_domain_forced`, `login_username_filter` e
  `product_name`; retirar `skin_logo`/`tern_branding` só se ficarem redundantes
  com a skin (confirmado no piloto).
- Se o `xskin` impuser a própria skin à TERN, retire-o **só** do bloco da TERN:
  `$config['plugins'] = array_values(array_diff($config['plugins'], ['xskin']));`

## 9. Reversão (a qualquer momento)

```sh
sudo cp -a /etc/roundcube/config.inc.php.antes-tern-<data> /etc/roundcube/config.inc.php
sudo php -l /etc/roundcube/config.inc.php
```

Ou apague só o bloco `// TERN_TRIADE_SKIN`. Opcional: remover
`/usr/share/roundcube/skins/triade`, `.../triade_tern` e `/usr/share/roundcube/plugins/triade`.
Os usuários da TERN voltam à skin anterior no próximo carregamento. O plugin não
cria tabelas; grava só duas preferências (densidade e ações rápidas), inertes sem ele.

## Limites de anexo da resposta rápida (automáticos)

Lidos do servidor, sem valor fixo: 100 MB por arquivo (`upload_max_filesize`),
~112 MB somando os arquivos (`max_message_size` 150M ÷ 1,33 do base64, menos reserva
MIME; `post_max_size` 150M), até `max_file_uploads` arquivos. O servidor confere de
novo com o corpo real (que inclui a citação). O Postfix e o servidor do destinatário
podem ter limites menores.

## Próximos clientes

O mesmo padrão serve a qualquer cliente com host próprio: crie a identidade
(`roundcube/skins/triade_<cliente>`), gere
`.\scripts\package.ps1 -Identidade <cliente> -HostName <host>` e repita este
roteiro, investigando antes as personalizações que o cliente já tem no `config.inc.php`.
