# Roteiro da skin TRIADE

Plano de evolução da skin `triade` e das identidades de cliente, do acabamento
atual até uma experiência própria. Vale junto com [PRODUCT.md](../PRODUCT.md)
(por que), [DESIGN.md](../DESIGN.md) (como parece) e
[white-label.md](white-label.md) (como cada cliente personaliza).

Estado de partida (branch `skin/app-interno`): login Imersão, modo escuro com
marca, pior caso de e-mail e contatos, estados vazios "Discreto", contraste AA
medido por identidade, 35 testes E2E.

## Regras que valem para todas as fases

1. **Nada muda de lugar.** Menu à esquerda, pastas, lista e leitura como no
   Elastic; ícones e rótulos das ações também. Recurso novo **acrescenta** um
   caminho mais curto e mantém o antigo.
2. **Sem editar Elastic nem core.** Skin (LESS, templates por herança, `triade.js`)
   ou um plugin próprio `triade` quando precisar de servidor (preferência salva,
   configuração por cliente, hook do Roundcube).
3. **Toda feature pode ser desligada por cliente** (`meta.json > config`) e, quando
   fizer sentido, pelo usuário (Preferências).
4. **Pronto = testado.** Cada item entra com teste E2E, pior caso (`/break-ui`) e
   contraste AA nas 4 identidades, claro e escuro.
5. **Movimento só com propósito.** Nada animado em ação de teclado ou de lista
   repetida; `prefers-reduced-motion` sempre.

Tamanho: **P** até 1 dia, **M** 2 a 4 dias, **G** 1 semana ou mais.

---

## Fase 0: destravar a produção (antes de qualquer feature)

Sem isso, tudo o que vier depois pode não chegar ao usuário.

| Item | Por quê | Pronto quando | Tam. |
|---|---|---|---|
| Pacote de implantação | `package.ps1` precisa gerar exatamente o que vai para `/usr/share/roundcube/skins` e `plugins` | Pacote instalado num Debian 13 do lab com o roteiro de [deploy-debian.md](deploy-debian.md) | P |

**Fora do roteiro (decidido em 2026-12-02):**
- **xskin**: plugin pago; não será analisado nem trazido para o lab. O que se
  sabe pelas fontes públicas fica em [compatibilidade-plugins.md](compatibilidade-plugins.md#xskin-plugin-de-terceiros)
  (logos pelo `skin_logo` do core; parece servir só aos skins do Roundcube Plus).
  A convivência com ele só será vista na implantação.
- **Manuais de marca de GOBPB, TERN e DANAUS**: entram só na implantação de cada
  cliente (tokens e imagens trocados, contraste revalidado pelo teste 03; P por
  cliente). Até lá, cores e logos dessas identidades seguem provisórios.

---

## Fase 1: produtividade na lista (o que o usuário sente todo dia)

A lista de mensagens é a tela mais usada. Cada clique economizado ali se
multiplica por centenas de vezes ao dia.

| Item | Como | Skill | Pronto quando | Tam. |
|---|---|---|---|---|
| ~~**Ações rápidas na linha**~~ **feito (2026-12-02)**, implementado direto sem protótipo (arquivar, excluir, marcar lida, sinalizar) | Botões na linha ao passar o mouse/focar; chamam `rcmail.command` com a mensagem da linha. Teclado: aparecem no foco da linha | `/prototype` (3 direções) | Ação em 1 clique, acessível por teclado, sem mudar a barra de cima; desligável por cliente | M |
| **Avatares com iniciais** | Círculo com iniciais do remetente na lista, no cabeçalho da leitura e em contatos; cor estável por pessoa, de uma paleta derivada da marca com contraste AA | `/prototype` (densidade e posição) | Nomes CJK, árabe, emoji e sem nome tratados (`/break-ui`); desligável pelo usuário | M |
| **Agrupar por data** (Hoje, Ontem, Esta semana, Este mês, Mais antigas) | Cabeçalhos inseridos na lista quando ordenada por data, sem threads | `/emil-design-eng` | Some ao ordenar por outra coluna ou usar conversas; não quebra seleção múltipla | M |
| ~~**Densidade**~~ (feito no esqueleto do plugin) | Classe `triade-compact` no `body` + altura de linha; preferência do usuário | — | Escolha salva por usuário; só desktop (toque mantém linhas grandes) | P |
| **Prévia do texto** na linha | Precisa de dado do servidor (trecho do corpo); plugin com hook de lista | — | Custo de IMAP medido e aceitável | G |
| **Desfazer** após arquivar/excluir | Aviso "Arquivada · Desfazer" por alguns segundos; move de volta | — | Funciona pelas ações rápidas e pela barra; some sozinho | M |
| **Atalhos de teclado** | `e` arquiva, `#` exclui, `u` não lida, `s` sinaliza, `/` busca, `c` escreve, `?` lista os atalhos | — | Desligado por padrão; nunca dispara dentro de campos de texto | M |
| **Filtros rápidos** | Chips "Não lidas", "Com anexo", "Sinalizadas" acima da lista, usando o filtro que o Roundcube já tem | — | Mesmo resultado do menu de filtro do Elastic | P |
| **Primeiro acesso** | 3 dicas em uma linha, uma vez só (ações rápidas, modo escuro, Aparência) | — | Fecha e não volta; preferência salva | P |
| **Cota quase cheia** | Aviso antes de lotar a caixa, com o que fazer | — | Aparece a partir de 90% | P |

**Decidido (2026-12-02): criar o plugin próprio `triade`.** A skin continua
dona do visual; o plugin cuida do que precisa de servidor:

- preferências do usuário salvas na conta (hooks `preferences_sections_list`,
  `preferences_list`, `preferences_save`), numa seção "Aparência";
- configuração por cliente lida do `meta.json` da identidade e exposta ao JS
  (`rcmail->output->set_env`), com padrão seguro quando faltar;
- dados extras para a lista (prévia do texto), só depois de medir o custo de IMAP.

Regras do plugin: sem tabela própria no banco (preferências do Roundcube bastam),
sem alterar comportamento quando a skin ativa não é `triade*`, tudo desligável,
inerte quando outra skin (inclusive do xskin) está ativa e empacotado junto da skin pelo
`package.ps1`. Fica em `roundcube/plugins/triade/`.

---

## Fase 2: celular de verdade

PRODUCT.md confirma uso no celular. Hoje funciona, mas parece site.

| Item | Como | Skill | Pronto quando | Tam. |
|---|---|---|---|---|
| Revisão "parece instalado" | Toque sem flash, campos que não dão zoom, área segura (notch), barra de status na cor da marca, 100vh | `/mobile-native` | Checklist do skill aplicado e testado em aparelho real (iOS e Android) | P |
| **Deslizar na linha** (arquivar/excluir) | Gesto 1:1 com o dedo, cancelável, velocidade conta; mesma ação da Fase 1 | `/gestures` | Funciona com rolagem vertical sem conflito; desfazer disponível | M |
| **App instalável (PWA) por identidade** | Manifest com nome, ícone e cor de cada cliente | — | "Adicionar à tela inicial" mostra a marca do cliente | P |
| Leitura confortável | Tamanho de texto e largura de linha da mensagem no celular | `/emil-design-eng` | Mensagem HTML larga não quebra a tela (`/break-ui`) | P |

---

## Fase 3: marca em todo lugar

Hoje o produto ainda "vira Roundcube" em algumas telas.

| Item | Como | Pronto quando | Tam. |
|---|---|---|---|
| **Telas de erro e sessão expirada** | Override de `error.html` com parede da marca, mensagem clara e contato do suporte da identidade | Nenhuma tela mostra o visual padrão do Elastic | P |
| **Aviso institucional** (manutenção, comunicado) | Texto em `meta.json > config` mostrado no login e numa faixa discreta no app; o usuário pode fechar | Cliente publica aviso sem deploy de código | P |
| **Impressão com marca** | `print.less` com logo e rodapé da identidade | Mensagem impressa sai com o logo do cliente | P |
| **Tela "Sobre"** | Nome do produto, suporte e créditos (Elastic CC BY-SA, Roundcube GPL) | Licenças visíveis e marca do cliente na frente | P |
| Assinatura padrão por identidade (opcional) | Modelo de assinatura sugerido por cliente | Depende de plugin | M |
| ~~**Cabeçalho da leitura**~~ | Feito na leitura "Folha" (2026-12-03): avatar, nome em destaque, endereço secundário, data relativa, menu ⋯, anexos em miniatura e resposta rápida. Falta o selo de externo (Fase 6) | Mesmas informações do Elastic, mais legíveis | M |
| ~~Leitura confortável (desktop)~~ | Feito na "Folha": texto puro na fonte da marca, máx. 68ch | Texto puro não passa de ~80 caracteres por linha | P |
| Telas de Configurações | Pior caso e estado vazio (identidades, respostas, pastas) | `/break-ui` sem quebras | M |
| Carregamento | Esqueleto de linhas no lugar de "Carregando…", sem animação chamativa | `prefers-reduced-motion` respeitado | P |
| Rolagem e foco | Barras de rolagem e anel de foco consistentes com a marca nos dois modos | Contraste ≥3:1 | P |

---

## Fase 4: personalização (cliente e usuário)

O objetivo do PRODUCT.md: cliente novo só com tokens, imagens e textos. Esta
fase transforma isso em painel de opções.

**Por cliente** (`meta.json > config`, sem código):
- liga/desliga cada feature das fases 1 a 3;
- textos do login, aviso institucional, suporte;
- densidade padrão, avatares sim/não, agrupar por data sim/não;
- imagem da parede do login.

**Por usuário** (Preferências > Aparência, precisa do plugin):
- densidade;
- avatares;
- agrupar por data;
- modo escuro (já existe).

**Ferramenta interna** (P a M): um script `new-identity` que cria
`triade_<cliente>` a partir de cor primária, cor forte, destaque e logos,
calcula as variantes de contraste (`-on-dark`, `compose-on-rail`,
`secondary-tint`) e roda o teste 03. Hoje isso é feito à mão.

---

## Fase 5: qualidade contínua (corre em paralelo a tudo)

| Item | Como | Tam. |
|---|---|---|
| ~~Regressão visual por identidade~~ | Feito: `tests/e2e/09-regressao-visual.spec.js` compara login, caixa (claro/escuro), Escrever e Aparência nas 4 identidades; o que muda sozinho fica mascarado. Referências por sistema (gerar as do Windows com `--update-snapshots`) | M |
| ~~Acessibilidade automática~~ | Feito: `tests/e2e/08-acessibilidade.spec.js` (axe, WCAG 2.1 AA) nas telas principais e nas 4 identidades, claro e escuro; exceções do Elastic/core listadas no próprio teste | P |
| Atualização do Roundcube | Ao subir de versão, `templates/UPSTREAM.sha256` mostra quais overrides precisam ser revistos; roteiro escrito | P |
| Contatos de pior caso por script | `seed.ps1 -Limites` também importa `limites-contatos.vcf` (hoje só os testes importam) | P |
| Aprender com as sessões | `/learn-taste` ao fim de cada etapa grande, para as regras de design virarem padrão | P |

---

## Fase 6: segurança visível (pele + plugin, sem mexer no servidor)

O usuário é a última barreira contra golpe. Avisos discretos, na hora certa,
sem alarme falso.

| Item | Como | Onde | Tam. |
|---|---|---|---|
| **Remetente externo** | Faixa na leitura: "Este e-mail veio de fora da organização". Domínios internos em `meta.json > config` | plugin + skin | P |
| **Nome de exibição falsificado** | Alerta quando o nome traz um e-mail diferente do endereço real | plugin | P |
| **Link enganoso** | Ao passar o mouse, mostra o domínio real; avisa quando texto e destino do link não batem | skin | M |
| **Anexo perigoso** | Destaque em `.exe`, `.js`, `.html` e Office com macro antes de baixar | skin | P |
| **Último acesso** | "Seu último acesso foi em…" após o login (hook de login, preferência do usuário) | plugin | M |
| **Login mais claro** | Aviso de Caps Lock, mostrar senha, mensagem de bloqueio por tentativas | skin | P |
| **Senha forte** | Medidor na tela do plugin `password`, com as regras da política, sem serviço externo | skin | P |
| **Sessão expirando** | Aviso 2 minutos antes, com "continuar conectado" | skin + plugin | P |
| **Envio para fora** | Confirmação ao enviar para domínio externo ou para muitos destinatários; desligável por cliente | plugin | M |

### Recomendações para a equipe da produção (não executadas daqui)

- Atualizar para Roundcube 1.6.22 (correções de segurança); validar antes no lab.
- Plugins que já vêm com o Roundcube: `managesieve` (férias e filtros, exige
  Sieve no Dovecot), `attachment_reminder`, `newmail_notifier`.
- Cabeçalhos de segurança no servidor web (CSP, HSTS).
- Segunda etapa de login (2FA): exige plugin de terceiros e decisão própria.

---

## Ordem sugerida

1. **Fase 0**: testar o pacote de implantação num Debian 13 do lab.
2. ~~**Esqueleto do plugin `triade`**~~ **feito (2026-12-02)**: `roundcube/plugins/triade`,
   seção "Aparência" com densidade (Normal/Compacta), `triade_features` e
   `triade_density_default` por cliente, `rcmail.env.triade`, inerte fora da
   família triade, no lab e no `package.ps1`; teste `06-plugin-triade`.
3. **Fase 1**: ~~ações rápidas na linha~~ (feito; teste `07-acoes-rapidas`), depois avatares (maior ganho diário).
4. **Fase 2**: revisão mobile e deslizar (reaproveita as ações da Fase 1).
5. **Fase 3**: itens P, um por vez, entre as features maiores.
6. **Fase 4**: quando houver 2 ou 3 features desligáveis, juntar em configuração.
7. **Fase 5**: regressão visual e axe feitos em 2026-12-03; o resto da fase segue em paralelo.
8. **Fase 6**: remetente externo, nome falsificado e link enganoso primeiro.

## Fora do escopo (por enquanto)

- Mudar a estrutura de telas do Elastic (layout em três colunas, posição do menu).
- Editor de mensagem novo (TinyMCE continua).
- Qualquer acesso, teste ou implantação no servidor de produção (papa1) a partir
  deste laboratório.
