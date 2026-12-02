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

- Não faz parte da distribuição oficial do Roundcube e não está disponível no
  laboratório (plugin comercial/de terceiros, depende de licença e de arquivos
  da instalação de produção). Por isso **não foi testado**.
- Riscos de compatibilidade a validar antes de qualquer implantação:
  1. **Seleção de skin**: plugins desse tipo costumam controlar ou sobrescrever a
     skin ativa/preferência do usuário. Confirmar se a skin `triade_*` pode ser
     definida como padrão com o xskin ativo, ou se o xskin força as próprias skins.
  2. **CSS/JS injetados**: verificar se o xskin injeta folhas de estilo que
     sobrescrevem as variáveis/cores do Elastic (conflito com os tokens TRIADE).
  3. **Templates**: verificar se o xskin substitui templates do Elastic
     (`login.html`, `includes/layout.html`, menu). A TRIADE sobrescreve apenas
     `login.html` e `includes/footer.html`.
  4. **Logos/branding**: confirmar se o xskin define logotipos por conta própria
     (concorrendo com `skin_logo` definido no `meta.json` das identidades).
  5. **Skins `elastic2025` e `gobpb`**: identificar se pertencem ao xskin ou são
     skins independentes, e qual delas é a padrão hoje.
- Estratégia recomendada para a próxima etapa: obter (por quem tem acesso
  autorizado) a versão do xskin, sua documentação e a lista de opções em uso -
  sem segredos - e reproduzir o cenário em um lab separado com licença de teste,
  ou planejar a implantação com o xskin desativado para as identidades TRIADE.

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
