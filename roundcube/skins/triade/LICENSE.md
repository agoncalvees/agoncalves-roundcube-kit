# Licença das skins TRIADE

As skins `triade`, `triade_gobpb`, `triade_tern` e `triade_danaus` são **obras
derivadas da skin Elastic** do Roundcube Webmail:

- Skin "Elastic" - Copyright (c) The Roundcube Dev Team, autor original
  Aleksander Machniak.
- Licença: Creative Commons Attribution-ShareAlike 3.0
  (http://creativecommons.org/licenses/by-sa/3.0/).

Por exigência da licença CC BY-SA 3.0, estas skins são distribuídas sob a
**mesma licença (CC BY-SA 3.0)**, mantendo os créditos aos autores originais.

## Componentes referenciados (não copiados)

As skins TRIADE não copiam arquivos do Elastic: elas o herdam em tempo de
execução (`"extends": "elastic"`) e o CSS compilado referencia
`../../elastic/...`. Esses recursos continuam sob suas próprias licenças, como
descrito em `skins/elastic/README.md` da instalação do Roundcube:

- Bootstrap Framework 4 (MIT) - https://github.com/twbs/bootstrap
- Font Awesome 5 Free (fontes: SIL OFL 1.1; ícones: CC BY 4.0) - https://fontawesome.com/
- Fonte Roboto (Apache License 2.0)

Fonte própria incluída: Atkinson Hyperlegible Next (SIL OFL 1.1), em `fonts/`.

O Roundcube Webmail em si é licenciado sob GNU GPL v3 ou posterior, com
exceções para skins e plugins; ele não é distribuído neste pacote.

## Arquivos próprios

Templates `templates/login.html`, `templates/includes/layout.html` e
`templates/includes/footer.html` são adaptações dos templates homônimos do
Elastic 1.6.20 (mesma licença).
Logotipos e favicons em `images/` são **placeholders provisórios de
laboratório** e não representam marcas oficiais de nenhum cliente.
