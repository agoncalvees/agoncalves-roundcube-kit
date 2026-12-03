# Plugin `triade`

Recursos de servidor da skin TRIADE. A skin cuida do visual; o plugin, do que
precisa do servidor. Licença: GPLv3+ (como o Roundcube).

- **Preferências > Aparência**: densidade da lista (Normal / Compacta,
  `triade_density`) e ações rápidas na linha liga/desliga (`triade_row_actions`),
  salvas nas preferências do usuário. Sem tabela própria no banco.
- **Configuração por cliente** exposta ao JS em `rcmail.env.triade`
  (`features`, `density`).
- **Inerte fora da família TRIADE**: com outra skin ativa (elastic, xskin…), não
  cria seção, não grava preferência e não expõe nada.

## Configuração

Ordem de prioridade (a última vence): padrão no código → config principal do
Roundcube (servidor) → `meta.json > config` da identidade (cliente).

| Chave | Padrão | O que faz |
|---|---|---|
| `triade_features` | `{"density": true, "row_actions": true}` | Liga/desliga cada recurso. Chave ausente = ligado |
| `triade_density_default` | `"normal"` | Densidade quando o usuário não escolheu ou o recurso está desligado |

Exemplo em `skins/triade_<cliente>/meta.json`:

```json
"config": {
  "triade_features": { "density": false },
  "triade_density_default": "compact"
}
```

O plugin **não** lê `plugins/triade/config.inc.php` de propósito: esse arquivo
seria carregado depois do `meta.json` e anularia a configuração do cliente.

Para travar a escolha do usuário, inclua `triade_density` ou `triade_row_actions`
em `dont_override`.

## Ações rápidas na linha

Arquivar, marcar como lida/não lida, sinalizar e excluir aparecem à direita da
mensagem ao passar o mouse (ou com Tab a partir da linha em foco). Agem só sobre
aquela linha, sem mudar a seleção nem abrir a mensagem. "Arquivar" só aparece
com o plugin `archive` configurado (`archive_mbox`) e fora da pasta de arquivo.
Excluir na Lixeira (exclusão definitiva) pede confirmação. Não aparecem sem mouse
(celular, tablet).

## Instalação

Copie a pasta para `plugins/triade` e acrescente `'triade'` a `$config['plugins']`.
No Debian: `/usr/share/roundcube/plugins/triade` (ver `docs/deploy-debian.md`).
