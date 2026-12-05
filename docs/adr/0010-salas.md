# ADR 0010: salas de duelo

- **Data:** 14/11/2026
- **Situação:** aceita (GXP-46)

## Contexto

A F3 é o duelo 1x1 em sala (escopo 3.6 e 8): sala pública ou privada, com código de 6
caracteres, opções (banlist, Destiny Draw), "pronto" e expulsar antes de começar. O modelo
de dados do escopo (5.7) cita `rooms` com as opções em jsonb, mas não diz onde ficam os
jogadores enquanto a partida não começa.

## Decisão

1. **Duas tabelas:** `rooms` (código, dono, pública, modo, banlist, Destiny
   Draw, tempo de resposta e do duelo, situação) e `room_players` (lugar, jogador, deck
   escolhido, pronto). Os tempos e o que vale em cada um estão na ADR 0011, item 18. As opções são
   colunas, não jsonb: cada uma tem tipo e valor padrão, e o banco recusa o que não existe.
   A coluna `best_of` (1 ou 3, para a melhor de 3) saiu em 22/11/2026, com a melhor de 3: primeiro
   o modelo passou a ignorá-la (GXP-125) e, no deploy seguinte, uma migração a apagou (GXP-129),
   para o código antigo não quebrar durante a troca.
2. **Código sem 0, O, 1 e I** (32 caracteres, uns 1 bilhão de códigos): é lido em voz alta
   ou copiado à mão.
3. **Um jogador fica numa sala só** (índice único em `room_players.user_id`), como no Master
   Duel. Criar sala, entrar em outra ou duelar contra personagem com uma aberta volta 409 com o
   código dela; a tela pergunta e, com `replace: true`, o dono apaga a anterior (quem estava
   nela recebe `room.closed`) ou o membro sai dela, tudo numa transação com trava no usuário
   (`Rooms::Departure`, GXP-155). O aviso sai depois que a transação grava. Durante o duelo,
   não dá: primeiro termina ou desiste. Dois pegando o último lugar ao mesmo tempo: o índice
   único de (sala, lugar) deixa um só.
4. **Se o dono sai, a sala fecha** (é apagada) e quem ficou recebe `room.closed`. Sala não
   guarda histórico; a partida (GXP-48) é que guarda o duelo.
5. **A lista mostra as salas públicas que esperam gente e mexeram na última hora**
   (`Room::LISTED_FOR`): entrar, sair ou ficar pronto atualiza a sala (`touch`). A sala de quem
   pede a lista vem à parte (`mine`), mesmo privada, e sai das abertas. A sessão diz em que sala
   o jogador está (`room`: código, se é o dono e a situação), para o aviso de qualquer tela.
6. **O deck escolhido só aparece para o dono dele.** Os outros veem se já escolheu e se está
   pronto. Para ficar pronto, o deck precisa valer com as regras da sala: a banlist do jogo
   ou nenhuma (`Decks::Validator.for(deck, banlist:)`), além da coleção do jogador.
7. **Só o dono tira alguém da sala**, antes de o duelo começar; quem saiu recebe
   `room.kicked`. Sem tempo real, a tela percebe na consulta seguinte que o jogador não está
   mais na sala e volta para a lista com o mesmo aviso (GXP-163).
8. **Tempo real:** cada mudança manda `room.updated` para cada jogador, com a sala vista por
   ele. Se o Ably falhar, o pedido segue: o front também consulta `GET /api/rooms/:code`.
9. **Quem começa sai no pedra, papel e tesoura** (escopo 3.7, GXP-81). Com a sala cheia e
   todos prontos, cada um escolhe a mão (`POST /api/rooms/:code/hand`); a sala guarda a mão
   de cada lugar (`hands`) e só mostra a do outro quando todos escolheram (`last_hands`).
   Empate repete; quem ganha (`chooser_seat`) escolhe começar ou deixar o outro começar
   (`POST /api/rooms/:code/first`), e aí a partida começa com esse lugar no time 0 (a engine
   começa por ele). Deixar de estar pronto, sair ou ser tirado recomeça a escolha. A sala é
   travada a cada escolha, para duas mãos ao mesmo tempo não se apagarem. Não há prazo: na
   sala de espera, quem cansou de esperar sai (ou o dono tira quem sumiu).
10. **Sala parada por 24 horas fecha** (`Room::IDLE_FOR`, como no Master Duel): esperando e sem
    mudança nesse tempo, ela dá 404, sai da lista e da sessão e não prende ninguém (criar, entrar
    ou duelar a apaga sem perguntar). A limpeza (`Rooms::Cleanup`, de 20 em 20) roda quando um
    duelo começa, junto com a dos replays, sem processo agendado. A sala mostra quando fecha.

## Consequências

- Sala esquecida some da lista depois de 1 hora e fecha depois de 24 (item 10). Entre um duelo
  e outro, ela pode ficar no banco, mas não aparece nem prende ninguém.
- Cada aviso é um POST no Ably, um por jogador. Com 2 jogadores dá conta; a publicação em
  lote, com a conexão reaproveitada, vem com a ação do duelo (GXP-50), que publica muito mais.
