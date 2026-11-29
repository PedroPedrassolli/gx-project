# ADR 0017: reports de problema

- **Data:** 28/11/2026
- **Situação:** aceita (GXP-170; as telas no GXP-176 e a aba do admin no GXP-177).

## Contexto

O Pedro pediu em 28/11 um jeito de reportar problema em toda tela, com motivo, observação e o
que precisamos para depurar, e disse que é essencial. Até aqui não havia nada: o escopo só
previa um "reportar bug de carta" na mesa, e a triagem precisa do admin (ADR 0016).

## Decisão

1. **`POST /api/bug_reports`, com ou sem login:** motivo de uma lista fechada (carta com efeito
   ou regra errada, texto ou tradução, imagem da carta, tela, erro ou travou, algo estranho no
   duelo, outro), observação de até 1.000 caracteres (obrigatória em "Outro"), a carta quando o
   report vem do detalhe dela e o contexto. A resposta traz o número do report.
2. **Contexto:** só as chaves que o front coleta (`BugReports::Context::SCHEMA`), cada uma com o
   seu tipo; o resto sai sem erro, para um front velho continuar mandando. As rotas perdem a
   query (onde ficam os tokens da nova senha e da verificação de e-mail) e o código da sala, e
   qualquer texto perde o valor de `token=`. Guardado, o contexto tem no máximo 16 KB (acima
   disso volta 422). O servidor junta o jogador, a data, o user agent (até 500 caracteres) e o
   `X-Request-Id` do pedido; nunca IP, cookie ou senha. A observação e o contexto ficam fora do
   log.
3. **Partida:** se o contexto traz uma partida em que quem mandou jogou, o report fica ligado a
   ela (`match_id`, que vira nulo quando a partida sai do banco). O admin abre o replay de
   qualquer partida acabada, do lado que escolher (`?team=`), e só o replay.
4. **Limites:** 5 por hora por conta (contados no banco, 429), 3 por hora por IP sem o cookie de
   login e 10 por hora por IP ao todo (Rack::Attack). Um cookie inventado só troca o limite de
   3 pelo de 10.
5. **Triagem:** `/api/admin/bug_reports` lista os mais novos primeiro, 50 por página, com filtro
   de estado, motivo, carta e data e a contagem por estado. O detalhe traz tudo, a partida (com
   o lado de quem mandou), a carta, o jogador e o histórico. O estado (novo, visto, resolvido,
   descartado) e a nota interna mudam com uma linha na auditoria (`kind: "bug_report"`,
   `bug_report_id`), sem pedir a senha de novo: a triagem não mexe em conta nem no jogo.
6. **Aviso no Slack:** com o `SLACK_WEBHOOK_URL` na Vercel (webhook de entrada do Slack, que o
   plano grátis permite), cada report novo manda para o #gx-project o número, o motivo, a carta,
   a tela e o link do admin, nunca o texto do jogador. Sem a variável, com endereço que não é do
   Slack ou se o Slack falhar (3 s de limite), o report fica só no admin e a falha vai para o
   log.
7. **Retenção e LGPD:** o report resolvido ou descartado sai 90 dias depois de fechado, aos
   poucos, quando chega um report novo (como a limpeza das partidas, sem processo agendado). A
   exportação da conta traz os reports sem a nota interna, e a exclusão da conta apaga os
   reports; a linha da auditoria fica, sem a ligação. A política de privacidade diz isso.

## Consequências

- O aviso no Slack só começa quando o Pedro criar o webhook e colar o endereço na Vercel.
- **Onde fica o botão (GXP-176):** fixo no canto de baixo à direita, acima da barra de abas do
  celular, com um espaço no fim de toda página para o rodapé não ficar embaixo dele
  (conferido no `layout.spec`). Na mesa do duelo, nenhum canto fica livre em toda largura (a
  mão, as colunas e a barra do jogador ocupam os quatro em alguma delas): o report fica no fim
  da coluna do duelo, que no celular e no tablet é o "Mais". O detalhe de cada carta tem
  "Reportar problema nesta carta".
- **Contexto no front:** tirado quando o report abre, e é exatamente o que "O que vai junto"
  mostra. A versão do app é o commit do deploy (`VERCEL_GIT_COMMIT_SHA`, 7 caracteres; "local"
  fora da Vercel). Os pedidos que falharam saem do `request()` e os erros do console, dos
  eventos `error` e `unhandledrejection`. Para caber nos 16 KB, saem primeiro os erros mais
  velhos, depois os pedidos e por fim o duelo.
- **Sem rede**, o texto fica no navegador (`gx-report-rascunho`) e vai sozinho quando a conexão
  volta; o rascunho some quando o report chega.
- **Error boundary:** um em volta de cada página, que volta ao normal ao trocar de página, e
  outro em volta do app inteiro. Os dois mostram "Algo deu errado", "Recarregar" e o report já
  com o erro.
- **Aba "Reports" do admin (GXP-177):** a lista guarda os filtros na URL (`estado`, `motivo`,
  `carta`, `de`, `ate`) e o menu do admin mostra quantos reports novos há. O detalhe mostra o
  texto sempre como texto, o que veio junto em seções, a triagem e "Copiar como issue"
  (Markdown com o texto citado e o link do admin; sem permissão para a área de transferência,
  o texto aparece para copiar à mão). O replay abre do lado de quem mandou
  (`/duelo/:id/replay?lado=N`, que o replay manda para a API como `team`).
