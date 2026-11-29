# ADR 0017: reports de problema

- **Data:** 28/11/2026
- **Situação:** aceita (GXP-170; as telas no GXP-176).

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
- O botão, o modal, a coleta do contexto, o error boundary e a aba "Reports" do admin, com o
  "Copiar como issue", ficam no GXP-176.
