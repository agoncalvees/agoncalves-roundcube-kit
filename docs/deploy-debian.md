# Implantação futura em Debian (rascunho - NÃO executar sem aprovação)

> Este documento descreve como instalar o pacote gerado por
> `scripts/package.ps1`. Nenhuma etapa deve ser executada na produção sem
> janela de mudança aprovada, backup e teste prévio em homologação.

## Conteúdo do pacote `triade-skins-<versão>.tar.gz`

```
triade-skins-<versão>/
├── skins/triade/          skin base (estende elastic)
├── skins/triade_gobpb/    identidade (estende triade)
├── skins/triade_tern/
├── skins/triade_danaus/
├── plugins/triade/        plugin da skin (Aparência, configuração por cliente; GPLv3+)
├── INSTALL.md             este documento
├── LICENSE.md             CC BY-SA 3.0 (derivado do Elastic)
└── MANIFEST.sha256        hash de cada arquivo
```

## Pré-requisitos no servidor

- Roundcube 1.6.x com a skin `elastic` instalada em `<roundcube>/skins/elastic`.
- O pacote Debian traz `skins/elastic/styles/styles.css`; as skins TRIADE já
  tratam isso (override de `includes/layout.html`, ver `docs/white-label.md`).
- Após atualizar o Roundcube, comparar os templates do Elastic com
  `skins/triade/templates/UPSTREAM.sha256` e revisar os overrides se mudarem.

## Passos (homologação primeiro)

```sh
sha256sum -c SHA256SUMS                      # integridade do pacote
tar -xzf triade-skins-<versão>.tar.gz
cd triade-skins-<versão> && sha256sum -c MANIFEST.sha256
sudo cp -r skins/triade skins/triade_* /usr/share/roundcube/skins/
sudo chown -R root:root /usr/share/roundcube/skins/triade*
sudo find /usr/share/roundcube/skins/triade* -type d -exec chmod 755 {} +
sudo find /usr/share/roundcube/skins/triade* -type f -exec chmod 644 {} +
sudo cp -r plugins/triade /usr/share/roundcube/plugins/
sudo chown -R root:root /usr/share/roundcube/plugins/triade
sudo find /usr/share/roundcube/plugins/triade -type d -exec chmod 755 {} +
sudo find /usr/share/roundcube/plugins/triade -type f -exec chmod 644 {} +
cd /usr/share/roundcube && sudo bin/updatecss.sh --dir skins/triade   # opcional
```

Ativação (arquivo de configuração local, ex.: `/etc/roundcube/config.inc.php`
ou por host):

```php
$config['skin'] = 'triade';            // ou triade_gobpb / triade_tern / triade_danaus
$config['plugins'][] = 'triade';       // opcional: sem ele a skin funciona, só sem "Aparência"
```

O plugin não age quando a skin ativa não é da família `triade`. Configuração por
cliente: ver `plugins/triade/README.md`.

Revisar antes a interação com o plugin **xskin** (ver
`docs/compatibilidade-plugins.md`).

## Reversão

```php
$config['skin'] = '<skin anterior>';
```
e remover `/usr/share/roundcube/skins/triade*`, `'triade'` de
`$config['plugins']` e `/usr/share/roundcube/plugins/triade`. A preferência
`triade_density` fica gravada nos usuários e é ignorada sem o plugin. Usuários com a preferência
apontando para uma skin removida voltam automaticamente para a skin do sistema.
