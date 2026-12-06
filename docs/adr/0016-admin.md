# ADR 0016: admin

- **Data:** 28/11/2026
- **Situação:** aceita (GXP-168 e GXP-169; as telas no GXP-174 e no GXP-175).

## Contexto

O escopo pede o admin dentro do próprio front, por papel (3.8), e o Pedro disse em 28/11 que o
admin é importante. Até aqui o papel existia na conta (`users.role`), sem rota nem tela.

## Decisão

1. **O papel só muda por fora da API:** as tasks `admin:promover` e `admin:rebaixar` (apelido
   na variável `APELIDO`), rodadas pelo workflow manual *Banco de produção* com os inputs
   `papel` e `apelido`, lidos por variável de ambiente. Nenhuma rota muda o papel.
2. **`/api/admin/*`** passa pelo `Api::Admin::BaseController`: sem login 401, sem o papel 403.
   Banir, desbanir, ajustar DP e encerrar partida pedem a senha de novo quando ela foi digitada
   há mais de 15 minutos (`sessions.confirmed_at`; a API responde 428 e o front manda a senha
   para `POST /api/admin/confirmation`). Limites próprios no Rack::Attack: 120 pedidos e 5
   senhas por minuto por IP.
3. **Auditoria:** cada ação grava uma linha em `admin_actions` (quem, o quê, em quem, a partida,
   o motivo obrigatório, o antes e o depois) na mesma transação da ação. A linha não muda nem
   sai; se a conta do admin ou do jogador for apagada, a linha fica sem a ligação
   (`on_delete: nullify`). A mudança de papel pela task também fica registrada, sem admin.
4. **Banimento** (`users.banned_at`, `banned_until` e `ban_reason`): motivo e prazo (até o fim
   de um dia ou sem prazo). Na hora, as sessões são apagadas (e a sessão de conta banida não
   vale, se sobrar alguma), o login é recusado com o prazo e o motivo, o duelo em andamento
   termina como desistência do banido (o outro ganha normalmente) e a sala dele fecha (ou ele
   sai da sala de outro). Apelido e e-mail continuam reservados. O admin não bane a si mesmo
   nem outro admin.
5. **Ajuste de DP** pelo razão (`reason: "admin"`, o motivo na nota): entra no extrato do
   jogador, nunca deixa o saldo negativo e não conta para o nível.
6. **Encerrar partida travada:** acaba sem vencedor e sem prêmio (`finish_reason: "admin"`) e
   a sala volta a esperar.
7. **Busca** por apelido ou e-mail, por parte e sem maiúsculas; o acento sai da busca (apelido
   e e-mail não têm acento). O detalhe traz decks, coleção, partidas recentes, extrato de DP,
   vitórias contra personagem e as ações do admin na conta.
8. **LGPD:** a exportação da conta traz o banimento e as ações da moderação na conta, sem dizer
   qual admin agiu; a política de privacidade diz que o registro fica, sem ligação com a conta,
   se ela for excluída.

9. **Valores do jogo e interruptores** (GXP-169): `game_settings` guarda só o que o admin
   mudou (chave, valor, versão e quem mudou); o resto vem do padrão no código
   (`GameSettings::DEFAULTS`). São os pesos de raridade (soma 100, alguma rara com peso), o
   anti-farm (turnos e minutos do duelo curto, DP dele e teto diário) e os interruptores de loja
   (compra, código e conversor), duelo contra personagem, criação de sala e cadastro. Desligado,
   o servidor responde 503 com a mensagem do admin, e a sessão diz o que está em manutenção. O
   que já começou termina. Cada mudança tem motivo, entra na auditoria, pede a senha de novo e
   leva a versão vista: se outro admin mudou antes, volta 409. "Voltar ao padrão" apaga a linha.
   O valor é lido uma vez por pedido (`Current.game_settings`), sem cache entre pedidos: o Solid
   Cache fica no próprio banco (ler o cache já seria uma consulta) e um cache na memória deixaria
   as outras instâncias da Vercel com o valor velho; a tabela tem no máximo 6 linhas.
10. **Banlists continuam no YAML** (`db/seeds/jogo`), mudadas por PR: o import do workflow do
    banco sobrescreveria uma edição feita no admin. O admin só mostra a lista e o link do arquivo.
11. **Desempenho** (GXP-183, ADR 0023): o percentil 75 do LCP, INP, CLS, FCP e TTFB medido nas
    visitas dos jogadores, por tela de entrada, nos últimos 7 ou 28 dias e por aparelho. Só
    leitura.

## Consequências

- O primeiro admin é o Pedro, pelo workflow, depois do deploy.
- Banir no meio do duelo roda a engine para encerrar a partida, pelo mesmo caminho da
  desistência.
- As denúncias da 3.8 ficam para quando o social voltar; no lugar delas, os reports de problema
  (GXP-170) entram no admin.
