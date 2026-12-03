# Compatibilidade com os plugins da produção (xskin e password)

Situação nesta etapa: **documentação de diferenças**. Nenhuma configuração da
produção foi copiada ou consultada; o servidor de produção não foi acessado.

## Ambiente de referência x laboratório

| Item | Produção de referência | Laboratório |
|---|---|---|
| Roundcube | 1.6.20+dfsg-0+deb13u1 (pacote Debian) | 1.6.20 (imagem oficial `roundcube/roundcubemail:1.6.20-apache`) |
| PHP | 8.4.27 | 8.4.27 (mesma versão, verificado com `php -v` na imagem) |
| Banco | MariaDB | MariaDB 11.8.10 (série do Debian 13) |
| IMAP/SMTP | Dovecot + Postfix | GreenMail 2.1.16 (memória, sem relay) |
| Caminho | `/usr/share/roundcube/` | `/var/www/html/` |
| Skins | classic, elastic, elastic2025, gobpb, larry | elastic + skins TRIADE |
| Plugins | xskin, password (+ outros não informados) | archive, zipdownload, markasjunk, password (stub) |

## password (plugin core do Roundcube)

- Distribuído com o próprio Roundcube 1.6 - mesma versão no lab e na produção.
- Não possui templates próprios por skin em 1.6 (`plugins/password/skins` não
  existe na imagem 1.6.20): a tela é gerada pelo core e estilizada pela skin
  ativa. **Validado no laboratório** (teste `04-plugins.spec.js`): o formulário
  renderiza dentro da skin TRIADE, com o botão na cor primária da identidade.
- Plugins que tenham `skins/elastic/` funcionam com as skins TRIADE, pois o
  Roundcube procura a pasta de skin do plugin percorrendo toda a cadeia
  `triade_x -> triade -> elastic` (`rcube_plugin::local_skin_path`).
- O lab usa um driver `sql` fictício que sempre recusa a troca (o GreenMail não
  suporta troca de senha). **A troca de senha real não é testável aqui**: driver,
  política de senha e mensagens dependem da configuração de produção, que deve
  ser revisada em uma etapa própria, com autorização.
- Pontos a verificar na produção (sem alterar nada): `password_confirm_current`
  (exibe o campo "Senha atual"), `password_minimum_length`/`password_require_nonalpha`
  (texto de ajuda), e se há customização de mensagens/localização.

## xskin (plugin de terceiros)

> **Decidido (2026-12-02): o xskin não será analisado nem trazido para o lab
> (plugin pago).** Esta seção fica como registro; a convivência só será vista na
> implantação.

Plugin comercial do Roundcube Plus. Não existe no laboratório e o código não é
público, então **nada aqui foi testado**. A análise abaixo (2026-12-02) usa só as
páginas públicas do fabricante (fontes no fim da seção); papa1 não foi acessado.

### O que as fontes públicas dizem

- O xskin existe para os **skins do próprio Roundcube Plus**: "needs to be
  installed for our skins to work properly". Funciona sem mudar a configuração.
- Configuração em `plugins/xskin/config.inc.php`. Opções citadas:
  `remove_vendor_branding` (tira o logo roundcubeplus.com do login),
  `disable_colors` (esconde a escolha de cor), imagem de fundo do login,
  `allow_mobile_html_composing`. As cores de cada skin ficam nos arquivos do
  próprio skin (`skins/<skin>/assets/_colors.scss`), não no xskin.
- **Logos**: o fabricante manda usar o `skin_logo` do core ("use the Roundcube
  skin_logo configuration setting"), o mesmo mecanismo do `meta.json` da TRIADE.
- **Escolha de skin**: o fabricante usa o mecanismo do core
  (`$config['dont_override'] = ['skin']`), não uma opção do xskin.
- Suporta configuração por domínio (`include_host_config`, um arquivo de
  configuração do xskin por domínio), igual ao plano de identidades da TRIADE.
- Compatível com Roundcube 1.5 e 1.6 (página atualizada em março de 2026).
  Licença com 1 ano de atualizações. Versão de PHP e se o código é cifrado
  (ionCube): não informado.

### As 5 perguntas

| # | Pergunta | Resposta | Grau |
|---|---|---|---|
| 1 | O xskin força as próprias skins? | Não há sinal disso: a escolha de skin documentada é a do core (`skin`, `skins_allowed`, `dont_override`). Falta saber se o xskin acrescenta skins à lista de Preferências | Provável, falta confirmar |
| 2 | Injeta CSS/JS que sobrescreve o Elastic? | Não documentado. Ele injeta algo no login (imagem de fundo, logo do fabricante) e o seletor de cor; não se sabe se isso acontece fora dos skins dele | **Aberta** |
| 3 | Troca templates (login, layout, menu)? | Não documentado. Os skins do Roundcube Plus trazem templates próprios; se o xskin altera templates de outros skins, só o código responde | **Aberta** |
| 4 | Logos concorrem com `skin_logo`? | Não: o fabricante usa o próprio `skin_logo` do core. Exceção: o logo do fabricante no login, removível com `remove_vendor_branding` | Respondida (fonte do fabricante) |
| 5 | `elastic2025` e `gobpb` são do xskin? Qual é a padrão? | Nenhum dos dois nomes aparece nas páginas do Roundcube Plus (os skins deles têm nomes como `outlook`, `w21`). Parecem skins independentes; a padrão só se sabe lendo `$config['skin']` da produção | Provável / **aberta** |

Leitura geral: o xskin parece ser o "motor" dos skins do Roundcube Plus, não um
plugin que muda qualquer skin. Se isso se confirmar, as skins TRIADE convivem com
ele sem ajuste. O risco real está nas perguntas 2 e 3.

### Como fechar as perguntas abertas (sem tocar em papa1)

1. **Pedir a quem tem acesso autorizado** (nunca buscar no servidor): o pacote
   do xskin na versão em uso, `plugins/xskin/config.inc.php` **sem a chave de
   licença**, e os valores de `skin`, `skins_allowed`, `dont_override` e
   `plugins` da configuração do Roundcube.
2. **Ler o código** em busca dos hooks que afetam outras skins: `render_page`,
   `template_object_*`, `template_container`, `startup`/`config_get` com `skin`,
   `include_stylesheet`/`include_script`, `preferences_list` com `skin`. Ver se
   cada um verifica o nome da skin ativa antes de agir.
3. **Rodar no lab**: montar o xskin como mais um plugin no `compose.yaml`
   (arquivo `.env` fica com a licença de teste, fora do Git) e rodar
   `scripts/test.ps1`. A suíte atual (35 testes, 4 identidades, claro e escuro)
   já mede login, cores, logos e contraste; qualquer interferência aparece ali.
4. Se o código for cifrado (ionCube) e não der para ler, o passo 3 vira a única
   evidência; acrescentar um teste que compara as folhas de estilo e scripts
   carregados com e sem o xskin.

Plano B, se o xskin interferir: ativar o xskin só nos domínios que usam skins do
Roundcube Plus (`include_host_config`) e deixá-lo fora da lista `plugins` nos
domínios das identidades TRIADE.

Fontes (páginas públicas do fabricante, lidas em 2026-12-02):
- https://helpdesk.roundcubeplus.com/knowledgebase.php?article=11 (xskin obrigatório para os skins deles)
- https://helpdesk.roundcubeplus.com/knowledgebase.php?article=9 (logos via `skin_logo`)
- https://helpdesk.roundcubeplus.com/knowledgebase.php?article=18 (`remove_vendor_branding`)
- https://helpdesk.roundcubeplus.com/knowledgebase.php?article=17 (`disable_colors`)
- https://helpdesk.roundcubeplus.com/knowledgebase.php?article=10 (`dont_override` para a skin)
- https://helpdesk.roundcubeplus.com/knowledgebase.php?article=24 (cores nos arquivos do skin)
- https://helpdesk.roundcubeplus.com/knowledgebase.php?article=7 (versões do Roundcube)
- https://roundcubeplus.com/news/plugins-support-multi-domain-configuration
- https://roundcubeplus.com/product/50

## Outras diferenças relevantes para a implantação

- **Pacote Debian x imagem oficial**: no Debian os arquivos do Roundcube vivem em
  `/usr/share/roundcube` com configuração em `/etc/roundcube`. A lista pública de
  arquivos do `roundcube-core` (trixie) mostra `skins/elastic/styles/styles.css`,
  ausente na imagem Docker. A skin TRIADE trata isso (ver `docs/white-label.md`),
  e o cenário foi simulado no lab com sucesso.
- O Debian 13 já oferece `roundcube-core 1.6.22+dfsg-0+deb13u1` (e o Docker Hub,
  `1.6.22`). O lab segue 1.6.20 para espelhar a produção; avaliar a atualização.
- As skins TRIADE referenciam fontes/imagens do Elastic por caminho relativo
  (`../../elastic/...`): o Elastic precisa estar instalado no mesmo diretório
  de skins (já está na produção de referência).
- `bin/updatecss.sh --dir skins/triade` (cache-busting de imagens) pode ser
  executado após a instalação, como recomenda o README do Elastic.
