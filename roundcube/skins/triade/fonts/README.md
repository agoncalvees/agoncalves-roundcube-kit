# Tipografia

Vazio por enquanto: a skin usa a fonte Roboto fornecida pelo Elastic
(`../../elastic/fonts`). Para uma fonte corporativa própria:

1. Coloque aqui os arquivos `.woff2`/`.woff` (verifique a licença de uso web).
2. Declare `@font-face` em `styles/components/_typography.less` (URLs relativas
   a este diretório: `url("../fonts/arquivo.woff2")`).
3. Ajuste `@triade-font-family` em `styles/tokens/_tokens.less`.
