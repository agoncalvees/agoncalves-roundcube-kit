# Direção visual - imagem do login TERN

A imagem ocupa a área à esquerda do login (o painel branco com o formulário fica
à direita). Ela é decorativa: não leva texto nem logo, porque o logotipo já está
no painel e um texto dentro de imagem seria cortado e não seria lido por leitores
de tela.

## Especificação técnica

| Item | Valor |
|---|---|
| Tamanho | **2560 x 1600 px** (proporção 16:10) |
| Formato | JPG ou WebP, sem transparência, sRGB (eu otimizo para a web) |
| Corte | automático e centralizado (o navegador preenche a área sem distorcer) |
| Área segura | o miolo **1400 x 790 px** no centro - ver `docs/tern-login-guia.png` |
| Faixa do celular | a imagem vira uma faixa larga no topo (proporção ~3:1) mostrando o meio vertical da área segura |
| Modo escuro | a mesma imagem (ela já é escura) |

Regras práticas:

1. **Nada importante fora da área segura.** Em notebook 1024 px a imagem fica quase
   quadrada; em monitor largo, bem horizontal. Só o miolo aparece em todas.
2. **A faixa horizontal do meio precisa ser interessante sozinha**, porque é ela
   que aparece no celular.
3. **A borda direita encosta no painel branco.** Evite branco puro nessa borda,
   para a divisa entre imagem e painel continuar nítida.
4. **Sem pessoas, banco de imagens de escritório, telas de computador ou texto.**

## Paleta (extraída do logotipo TERN)

| Papel | Cor | Uso na imagem |
|---|---|---|
| Grafite escuro | `#2a2b2a` | fundo dominante (60-80% da área) |
| Grafite | `#3c3d3c` | planos e volumes |
| Dourado | `#cd9142` | **um** acento: lâmina, linha ou reflexo |
| Dourado claro | `#e0b07a` | brilho pontual, com moderação |

## Direção recomendada: "Rota de voo"

A trinta-réis (*tern*) é uma ave marinha de voo longo e preciso; o símbolo da TERN
são lâminas angulosas em grafite e dourado, como asas em movimento. A imagem
continua essa forma em grande escala:

- Campo grafite fosco, com **planos angulares sobrepostos** (como as lâminas do
  símbolo, mas enormes e cortados pela borda), em 2-3 tons de grafite.
- **Uma lâmina ou trajetória dourada** atravessando a área segura na diagonal,
  subindo da esquerda para a direita - leva o olho até o painel do formulário.
- Acabamento fosco/papel, **sem brilho neon, glow ou lens flare** (a TRIADE já usa
  feixes de luz; a TERN fica mais sóbria e gráfica).
- Ritmo: grandes áreas calmas + um ponto de tensão (o dourado). Pouca informação.

### Alternativas

- **Facetas (mais gráfica):** composição só de triângulos e polígonos grafite em
  baixo contraste, com uma única faceta dourada. Mais neutra e atemporal.
- **Litoral ao entardecer (fotográfica):** mar/costa em silhueta, tratada em
  duotom grafite + dourado, com uma ave pequena em voo dentro da área segura.
  Mais emocional, porém exige foto própria ou licenciada.

## Para gerar com IA (opcional)

> Abstract corporate background, 16:10, matte charcoal field (#2a2b2a, #3c3d3c),
> large overlapping angular blade shapes like stylized wings, cropped by the edges,
> one single golden (#cd9142) blade crossing diagonally from lower left to upper
> right through the center, flat graphic style, subtle paper texture, no glow,
> no text, no logos, no people, calm negative space, high resolution.

## Como entregar

Mande o arquivo aqui na conversa. Eu salvo o original em
`brand-assets/tern/originais/`, gero a versão otimizada em
`roundcube/skins/triade_tern/images/tern-login.webp`, ligo no token
`@triade-wall-image` da TERN e mostro como ficou em desktop, notebook e celular.
