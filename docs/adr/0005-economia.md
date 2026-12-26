# ADR 0005: economia (DP, nível, pacotes e anti-farm)

- **Data:** 07/11/2026
- **Situação:** aceita (GXP-8; nível, chances e missões no GXP-22). O código entra na F4; os valores do jogo vêm do GXP-6.

## Contexto

O escopo (3.4 e 3.5) define a economia: o jogador ganha DP no fim de cada duelo pela soma
dos bônus do Anexo A, sobe de nível, cumpre desafios e gasta DP em pacotes. Os módulos e as
tabelas estão no escopo (5.2 e 5.7): `Economy::Ledger`, `BonusCalculator`, `Level`,
`Challenges`, `AntiFarm`, `Shop::Purchase`, `Shop::Draw`, `Shop::Converter`,
`dp_transactions` e `pack_openings`.

O que pode dar errado: pagar o mesmo duelo duas vezes (requisição repetida, clique duplo),
saldo negativo com duas compras ao mesmo tempo, sorteio que dá para prever ou manipular, e
farm de DP entre contas combinadas.

## Decisão

1. **Razão de DP imutável.** Toda mudança é uma linha nova em `dp_transactions`: jogador,
   motivo (`reason`), valor (`amount`, inteiro: positivo é crédito, negativo é débito),
   saldo depois do lançamento (`balance_after`), `ref` polimórfica (partida, abertura de
   pacote, ajuste do admin), chave de idempotência (`key`) e, no ajuste do admin, uma nota
   (`note`). Nada de `UPDATE` ou `DELETE`; o model é só leitura depois
   de criado. O saldo é o `balance_after` da última linha do jogador. A exclusão da conta
   (LGPD) apaga as linhas junto com o jogador.
2. **Lançamento atômico.** `Economy::Ledger` trava a linha do jogador (`SELECT … FOR
   UPDATE`), lê o último saldo, recusa débito que deixaria o saldo negativo
   (`Economy::Ledger::InsufficientBalance`) e grava a linha. Quem chama (compra, fim de duelo) faz o
   resto na mesma transação: tudo entra junto ou nada entra.
3. **Idempotência pela chave.** Índice único em (jogador, `key`). Repetir a chave devolve
   o lançamento que já existe, sem cobrar nem pagar de novo. Fim de duelo: `partida:{id}`.
   Compra e conversão: o front manda uma chave (UUID) no corpo do pedido. Desde o GXP-162, a
   mesma chave vale até a resposta chegar: se a rede cai no meio (o servidor pode ter feito a
   compra), "tentar de novo" e o segundo toque mandam a mesma chave e recebem a mesma compra.
   A chave só muda depois de uma resposta do servidor ou se o pedido mudar (outro pacote, outra
   escolha de repetidas).
4. **Bônus por função pura.** `BonusCalculator` recebe as estatísticas do duelo e a tabela
   do Anexo A (seed YAML) e devolve as linhas (bônus, vezes, DP) e o total. Não lê banco
   nem relógio. A tela de resultado mostra as linhas; o total vira um lançamento só.
5. **Anti-farm também puro**, aplicado depois do bônus e antes do crédito, com os valores
   do admin (padrões do escopo, 3.5):
   - duelo com menos de 3 turnos ou menos de 1 minuto paga só 10 DP, a não ser que conclua
     um desafio novo (cada desafio só conta uma vez, então não dá para farmar);
   - teto diário para o DP vindo de duelos (50.000).
   O "dia" é o de São Paulo (`America/Sao_Paulo`). O resultado traz o motivo de cada corte,
   e a tela mostra. Até 20/11/2026 havia também o corte contra o mesmo oponente no dia
   (100%, 50%, 25% e depois 0) e a metade do teto (então 3.000) nas contas com menos de 7
   dias; saíram porque o projeto é para jogar com a família e os amigos, sempre os mesmos.
6. **Nível:** a fonte não traz a regra do jogo, e o Pedro pediu uma inspirada nele (Anexo
   C, 07/11/2026). `Economy::Level` sobe 1 nível a cada 1.200 DP ganhos em duelos, do 1 ao 99
   (era 1.000 até 20/11/2026, quando o Pedro pediu tudo bem mais fácil, e 300 até 06/12/2026,
   quando ele chegou ao 99 rápido demais: o nível 50 chega em uns 100 duelos). Os 1.200 DP
   contam a partir do nível atual: `users.level_started_dp` guarda o `dp_earned` de quando o
   nível começou, e `Economy::Level.gained` sobe 1 nível a cada 1.200 DP acima dele (GXP-218,
   12/12/2026), com a linha do jogador travada (`with_lock`, GXP-221). Antes, o nível saía do DP total contado do zero, e quem tinha subido na regra de
   300 ficava parado (no nível 26, faltavam uns 20.000 DP para o 27). Uma migração de 13/12/2026
   refez a conta de todos (o código dela já saiu, GXP-410): nível da regra de
   300 com o DP ganho até o merge do #283 (06/12, 16h42 UTC), mais 1 nível a cada 1.200 DP ganhos
   depois, pagando os 100 DP de cada nível; ninguém desceu. `dp_earned` soma os créditos, menos
   o do próprio nível, na mesma transação do lançamento; cada subida paga 100 DP (eram 400).
7. **Sorteio só no servidor, com semente gravada.** `Shop::Purchase` gera a semente com
   `SecureRandom`, o `Shop::Draw` sorteia com `Random.new(semente)`, e a semente e as cartas
   ficam em `pack_openings`. A mesma semente dá as mesmas cartas, o que permite testar e auditar. A
   fonte não traz as chances do jogo, então cada carta do pacote sorteia primeiro a
   raridade, com os pesos comum 75, rara 18, super rara 5 e ultra rara 2 (padrão, no
   admin), só entre as raridades que o pacote tem, e depois uma carta dessa raridade.
   A última carta de cada pacote é a de raridade aumentada, como no jogo: sorteia só entre
   rara, super rara e ultra rara (18, 5 e 2), quando o pacote tem alguma, e vem marcada
   (`rare_slot`) para a abertura avisar (pedido do Pedro em 21/11/2026; GXP-108).
   Comprar 1 ou 10 pacotes é uma transação só, com uma chave.
8. **Conversor** (`Shop::Converter`): uma transação, com o sorteio do mesmo jeito (semente
   gravada). Nunca consome a cópia que um deck usa sem cópia sobrando (escopo, 3.4).
9. **Missões** (`backend/db/seeds/missoes.yml`, Anexo C): liberam os 8 pacotes que no
   jogo dependiam de minigame, torneio ou história e as 18 cartas que só saíam por
   download ou minigame. Cada missão é avaliada no fim do duelo, como os desafios, e os
   números ficam no admin.
10. **Nenhum valor inventado.** Preços, bônus e grupos do conversor vêm dos dados do GXP-6,
    com fonte. O que é decisão do projeto (chances, regra de nível, missões) está marcado
    como tal e fica no admin.

## Como ficou na F4 (GXP-85, 15/11/2026)

- **Razão:** `dp_transactions` (`Economy::Ledger`), com o jogador travado em cada lançamento,
  chave única por jogador (`partida:ID`, `nivel:N`) e débito que deixaria o saldo negativo
  recusado. O saldo é o `balance_after` da última linha; `users.dp_earned` soma só os créditos.
- **Bônus do fim do duelo** (`Economy::BonusCalculator`, sem banco nem relógio): nível (2 ×
  nível), derrota (10), empate (50), turnos (2 por turno na vitória, 1 nos outros casos),
  vitória em rede (50), duelista (90 × faixa do oponente, 1 a 10, só na vitória, como no jogo)
  e as formas de vencer que saem da mesa no fim: oponente sem cartas (20), até 5 turnos (10),
  no turno do oponente (20), PV abaixo de 1.000 (20) e de 100 (100), acima de 20.000 (100),
  exatamente 5.730 (573), deck com menos de 10 (20) e vazio (100), Exodia (50), Contagem Final
  (50), Quadro do Destino (100) e Último Turno (50). As formas de vencer só contam quando o
  duelo acabou na engine: desistência e tempo não valem. Os que precisam das estatísticas do
  duelo inteiro (dano, destruições, invocações...) estão no item das estatísticas, abaixo.
- **Estatísticas do duelo** (GXP-87, `Duel::Stats`): a cada jogada, as mensagens da engine
  viram contas por time em `matches.stats` (dano de batalha, de efeito, direto e refletido;
  invocações Normal, Virada, Especial, de Tributo, de Fusão e de Ritual; magias e armadilhas
  ativadas; cartas destruídas, removidas, descartadas e devolvidas; corrente; marcadores de
  magia; União; moeda; maior ATK). O robô de duelos confere, no fim de cada duelo, que o PV
  contado bate com o da engine. Com elas entram os bônus 14, 19 e 24 a 50 do Anexo A, o golpe
  final de Skull Servant (57) e os de invocar ou usar certas cartas (58 a 82, pelo nome no
  catálogo). O uso de cartas (24 a 31) vale em qualquer vitória; os feitos (32 a 36 e 40 a 50),
  ganhando ou não.
  - **Quem fez:** a engine não diz de quem é o efeito que destruiu, removeu ou descartou uma
    carta. Vale o dono do elo da corrente que está resolvendo; fora de corrente, o oponente do
    dono da carta. Só contam cartas do oponente.
  - **Magia ou armadilha ativada** é a carta que acabou de ser virada para cima (da mão ou
    baixada) e entrou na corrente; o efeito de uma carta que já estava aberta não conta.
  - **Moeda:** acerto é cair o lado que o jogador disse; na carta que não pergunta, cara. O
    dado não entra (a fonte não diz o que é ganhar no dado).
  - **Fora, por falta de regra na fonte:** "nenhuma zona de monstro livre para o oponente"
    (51), "carta-chave do oponente" (52) e o "New Bonus" (83). Os de Tag e Match (07, 09 e 16)
    saíram com o duelo em dupla (20/11/2026) e a melhor de 3 (22/11/2026).
- **Prêmios do Duel Project** (20/11/2026, `BonusCalculator::DUEL_PRIZE` e `WIN_PRIZE`): 300 DP
  para todo duelo que não é curto e mais 200 para quem vence, nas primeiras linhas do
  resultado. Antes, a derrota pagava uns 20 a 30 DP, menos que o pacote mais barato; agora
  quem perde leva uns 400 (uns quatro pacotes) e quem vence, uns 900. Os valores do jogo de
  referência continuam iguais, nas linhas seguintes.
- **Anti-farm** (`Economy::AntiFarm`): duelo com menos de 3 turnos ou de 1 minuto paga só 10
  DP; teto de 50.000 DP por dia em duelos (fuso de São Paulo). Os valores mudam no admin
  (GXP-169). Em 06/12/2026 (GXP-208) o teto subiu de 15.000 para 50.000, o duelo curto caiu
  de 2 para 1 minuto (a jogada do computador ficou mais lenta: 1 s por passo) e o duelo curto
  que conclui um desafio novo deixou de ser cortado. Uma migração levou para os padrões novos
  só o que ainda estava nos antigos.
- **Nível:** a cada 1.200 DP ganhos em duelos a partir do nível atual (300 até 06/12/2026; desde
  12/12/2026 contados de `level_started_dp`, não do zero); cada nível novo paga 100 DP, que não
  contam para o próximo nível (senão um nível puxaria o outro).
- **Desafios** (GXP-88, `Economy::Challenges`): os 104 do jogo, com o texto em português e a
  condição de cada um, conferidos no fim do duelo com as estatísticas e com o deck usado
  (`user_challenges` guarda os concluídos; cada um conta uma vez). Cada desafio concluído paga
  2 DP em todo duelo (bônus 03). Decisões: "vencer" é vencer na engine (desistência e tempo não
  concluem desafio, senão dois amigos trocariam desistências); os de contagem (1 a 24 e a
  moeda) valem ganhando ou não; "deck" é o Deck Principal, a não ser quando o desafio fala do
  Extra; "só com monstros de..." pede pelo menos um monstro; a série XYZ são as sete cartas (X,
  Y, Z e as quatro fusões); o deck de 80 cartas do original virou o de 60, o máximo aqui. Três
  ficam sem condição: os dois de Match (25 e 38), que saíram da página com a melhor de 3
  (22/11/2026, GXP-125; os outros mantêm o número), e o da trava de Yata-Garasu, que aparece
  como "Em breve" (a fonte não diz como o jogo reconhece). Os pacotes que pedem "todos os
  desafios" pedem os 101 que dá para concluir. A página `/desafios` mostra o progresso.
  Desde o GXP-210 (13/12/2026), as contagens cabem num duelo com deck de 40 cartas e 8.000 PV
  (o oponente costuma ter uns 20 monstros e a mão tem 5 cartas): dano de batalha devolvido
  2.000, ataques diretos 10.000, dano 20.000, destruídos em batalha e por efeito 10, removidos
  5, Invocações-Normal 7, Virada 5, Fusão 3, Ritual 2 e Especiais 10, fichas 8, União 3,
  magias 12, rápidas no turno do oponente 3, armadilhas 6, negações e controle tomado 3,
  corrente de 4 elos, marcadores 6, descartes 6, PV recuperados 8.000 e a moeda 5 vezes
  seguidas; os números de cada desafio e quem já concluiu não mudaram. O texto de cada desafio
  sai do número da constante (`COUNTS`, `BIG_DAMAGE`, `FAST_WINS`, `COIN_STREAK` e os
  ajudantes de nível e de ATK): nenhum número fica escrito em dois lugares.
- **Loja** (GXP-86): `GET /api/shop` traz o saldo, o nível e cada pacote com a dica de como
  liberar (`Shop::Availability`, pelo `disponibilidade.yml`; a dica nunca mostra o código, e
  o catálogo público não traz as regras) e, desde o GXP-133, o `progress`: quanto do caminho
  o jogador já fez, de 0 a 99, para a barra da prateleira (nível, porcentagem da coleção ou
  desafios; com várias regras, a mais adiantada; missão e código não têm barra). A capa do
  pacote vem do catálogo (`cover` em `/api/packs`): a carta mais rara dele que tem imagem,
  sem repetir a capa de um pacote anterior (GXP-140). `POST /api/shop/purchases` (1 ou 10
  pacotes, com a chave da compra) roda numa transação: jogador travado, pacote liberado,
  débito no razão (`compra:CHAVE`), sorteio (`Shop::Draw`: pesos 75, 18, 5 e 2 entre as
  raridades que o pacote tem) com a semente gravada em `pack_openings` e as cartas na coleção.
  A mesma chave devolve a mesma compra, sem cobrar de novo. A carta "nova" é a que o jogador
  ainda não tinha (só a primeira cópia dela na compra). O pacote liberado que o jogador ainda
  não viu na prateleira aparece com o selo "Novo" (`users.seen_pack_ids`); abrir a loja
  manda `POST /api/shop/seen`, e o selo some na visita seguinte.
- **Missões** (GXP-89, `Economy::Missions`, `db/seeds/missoes.yml`): contam as vitórias de
  duelo que não é curto (`match_players.mission_win`). Desde o GXP-228 (13/12/2026), as
  vitórias e a sequência ficam em `player_records.mission_wins` e `mission_streak`, somadas a
  cada duelo: o duelo sai do banco 7 dias depois de acabar, e antes disso "Vencer 60 duelos"
  virava "vencer 60 em 7 dias" (e a barra de quem já tinha concluído caía). A migração
  preencheu com o histórico (as vitórias do `player_records`, no mínimo o alvo do torneio já
  concluído; o código dela já saiu, GXP-410) e concluiu o torneio de quem já tinha passado do alvo.
  Só "na semana" e "no mesmo domingo" ainda contam pelos duelos guardados, que cobrem esse
  prazo. Missão concluída mostra sempre a barra cheia. Até 20/11/2026 contava só até a 3ª
  vitória do dia contra o mesmo oponente; saiu junto com o corte do DP. As de torneio liberam pacotes; a "carta da semana" dá a carta da vez, na ordem da
  lista, uma por semana ISO; a de 10 vitórias seguidas sorteia uma carta da lista e repete
  sempre (vitória que não conta não quebra nem soma a sequência). `mission_completions`
  guarda cada uma com o período (`once`, a semana ou a partida), com índice único: a mesma
  missão nunca paga duas vezes no mesmo período. A página `/desafios` mostra o progresso, e o
  resultado do duelo mostra a missão concluída.
- **Missões de hoje** (GXP-219, `Economy::DailyMissions`, `db/seeds/missoes_diarias.yml`):
  12 missões de DP, 4 por dificuldade (fácil 100, média 250, difícil 500). `of_day` sorteia 2
  de cada com `Random.new(dia.jd)`: o mesmo dia dá as mesmas 6 para todo mundo, sem tabela
  nova. O progresso sai dos duelos do dia (fuso de Brasília) que não são curtos
  (`AntiFarm.short?`, a mesma regra do corte): duelos, vitórias, vitórias contra personagem e
  a soma dos contadores de `Duel::Stats`. O pagamento é uma linha `daily_mission` no razão com
  a chave `missao_do_dia:<dia>:<id>`, que impede pagar duas vezes; o DP conta para o nível
  (sai antes da subida) e fica fora do teto diário, que é só de duelos. O resultado do duelo
  mostra a linha "Missão de hoje" e `/desafios` mostra as 6 com o progresso. O nome tem `%s`
  no lugar do número, que sai do objetivo (nenhum número escrito em dois lugares).
  Em 13/12/2026 (GXP-228) os objetivos foram medidos em 90 duelos do computador (por duelo:
  4 magias, 1,3 armadilha, 3,8 Invocações-Normal, 1,9 Especiais, 7.700 de dano de batalha,
  6.300 direto e 1,5 monstro destruído em batalha) para cada dificuldade caber na sua faixa:
  fácil 1 a 2 duelos, média 2 a 3, difícil 3 ou mais. Subiram dano de batalha (16.000),
  dano direto (20.000) e dano (24.000); desceram destruir em batalha (4) e armadilhas (3). O
  id não muda com o objetivo: ele é a chave do DP já pago no dia.
- **Código secreto** (GXP-89, `Shop::Code`): os botões ↑ ↓ ← → × ○ da loja montam o código, e
  `POST /api/shop/codes` grava o código digitado em `code_unlocks` para quem acertou. Errar
  devolve 422 sem dizer nada do código; o Rack::Attack deixa 10 tentativas por minuto por IP.
  Os códigos ficam em `db/seeds/codigos.yml` (GXP-233), como as missões: cada um tem um id, a
  sequência, os pacotes que libera e um prêmio opcional, e a regra do pacote cita o id
  (`{ regra: codigo, codigo: <id> }`). O prêmio sai só na primeira vez, na mesma transação
  que grava o código: DP com o motivo `secret_code` e a chave `codigo:<id>`, e uma cópia de
  cada carta. Esse DP fica fora do nível (`Ledger::UNEARNED`), porque o nível segue o DP
  ganho jogando: os 10.000 de um disco dariam 8 níveis de uma vez. A resposta diz os
  pacotes, o DP, as cartas e se o código já tinha sido usado; a tela mostra tudo isso.
- **Conversor** (GXP-90, `Shop::Converter`, página `/loja/conversor`): de 10 a 99 cópias
  repetidas viram 1 carta sorteada do grupo da quantidade (`conversor.yml`). Decisão: só
  entram cópias repetidas, então o jogador sempre fica com uma cópia de cada carta e com as
  cópias que o deck que mais usa a carta precisa (somando Principal e Extra daquele
  deck). Uma transação com o jogador travado; a semente e o que foi gasto ficam em
  `card_conversions`, e a mesma chave devolve a mesma conversão. A página mostra só o que dá
  para trocar e a lista das cartas que podem sair antes de confirmar.
- **Resultado:** o resumo (linhas, cortes, subida de nível, total, nível e saldo) fica em
  `match_players.rewards`, com os textos prontos, e a mesa devolve o de quem consulta. O saldo
  e o nível também vão no usuário da sessão (topo da página no computador e a página da conta).

## Consequências

- Testes primeiro (F4): um por bônus do Anexo A, o anti-farm em tabela de casos, o sorteio
  pela semente e o razão com duas threads debitando ao mesmo tempo (esse teste roda fora da
  transação de teste, com banco de verdade).
- O saldo sai de uma consulta indexada (jogador, id), sem coluna de saldo para manter em
  dia.
- A trava é por jogador: compras do mesmo jogador entram em fila; jogadores diferentes não
  se esperam.
- O razão gasta pouco banco: uma linha por jogador por duelo e uma por compra.

## Alternativas descartadas

- **Coluna de saldo em `users`:** seria uma segunda fonte da verdade, e o escopo proíbe
  editar o saldo direto.
- **Trava otimista (coluna de versão):** exige repetir a operação em caso de conflito. Com
  o volume do jogo, a trava da linha é mais simples.
- **Sorteio no navegador ou semente previsível (hora, id):** dá para manipular ou prever.
