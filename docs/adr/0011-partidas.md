# ADR 0011: partidas

- **Data:** 14/11/2026
- **Situação:** aceita (GXP-48). Cresce com a visão do duelo e a ação (GXP-49 e GXP-50).

## Contexto

Quando todos da sala estão prontos, o duelo começa (escopo 3.7 e 5.4). O estado do duelo é a
semente, os decks e a lista de respostas: a engine refaz o resto (ADR 0001).

## Decisão

1. **Três tabelas** (escopo 5.7): `matches` (sala, modo, opções copiadas da sala, semente,
   situação, time vencedor, começo e fim), `match_players` (time, lugar na sala, jogador e o
   deck do jeito que entrou no duelo) e `match_responses` (ordem, time que respondeu e os
   bytes da resposta).
2. **O último a ficar pronto começa o duelo** (`Matches::Start`), com a sala travada (`lock!`):
   dois "pronto" ao mesmo tempo não criam duas partidas. Os dois jogadores recebem
   `match.started`, e a sala em duelo diz qual é a partida (`match_id`).
3. **O deck guardado já vem embaralhado** (`SecureRandom`): a engine não embaralha no começo,
   e o replay precisa da mesma ordem. A semente são quatro números de 63 bits (a engine pede
   quatro de 64; 63 cabem no `bigint` do Postgres).
4. **Quem começa sai no pedra, papel e tesoura da sala** (ADR 0010 item 9): quem ganha
   escolhe, e `Matches::Start` põe esse jogador no time 0. Sem escolha (testes e o robô de
   duelos), sorteio.
5. **A partida fica quando a sala some** (o banco tira a sala dela) e quando alguém apaga a
   conta (o jogador some da partida): o replay é do outro jogador também.
6. **A engine roda já no começo** (`Matches::Game#start!`), até a primeira pergunta de verdade.
   A partida guarda o que a engine não guarda e a tela precisa: o turno, de quem é a vez, a
   fase e a pergunta da vez (com o time que responde), lidos das mensagens.
7. **Cadeia sem opção o servidor responde sozinho** ("não encadear") e grava a resposta: o
   jogador só é consultado se tiver o que fazer (escopo 3.7).
8. **A mesa de cada jogador sai das consultas à engine** (`Duel::View`), não de remontar o
   estado pelas mensagens. Cada um vê a própria mão e o próprio Extra; do outro, só a
   quantidade. Carta virada para baixo do outro mostra só a posição. As perguntas não levam o
   código de carta escondida do outro (na mão, no deck, no Extra ou virada no campo).

9. **A resposta do jogador** (`POST /api/matches/:id/responses`) leva a escolha em JSON
   (comando e índice, sim ou não, índices das cartas...), que o `Duel::ResponseEncoder` vira
   os bytes que a engine espera. Ele só confere a forma; a engine diz se a jogada vale (se
   não vale, 422 e nada muda). A partida fica travada durante a resposta, e o `seq` (quantas
   respostas o jogador viu) evita jogar sobre uma mesa velha (409).
10. **Depois da resposta, cada outro jogador recebe a mesa inteira dele** (`duel.updated`),
    não só o que mudou: a tela troca a mesa toda, e o que veio fora de ordem se resolve
    sozinho. Quem respondeu recebe a mesa nova na própria resposta HTTP.
11. **O texto das perguntas vem do servidor:** cada descrição (efeito, opção, cadeia, sim ou
    não) é (código da carta << 20) | número do texto, e o servidor põe ao lado o texto
    `strN` da carta no BabelCDB, traduzido (ADR 0014). O Saque do Destino tem o próprio
    texto. As perguntas do próprio jogo (sem carta) a tela descreve. A dica do
    que escolher, que a engine manda antes da pergunta (ex.: 502, a carta para destruir), vai
    junto dela (`hint`, e `hint_text` quando é de uma carta).
12. **A zona da carta que vai para o campo o servidor escolhe sozinho** (`Matches::AutoPlace`),
    do centro para as pontas, a mesma ordem que a engine usa quando joga sozinha. Assim a
    invocação não para numa pergunta a mais e o duelo anda rápido. No MR1 a zona quase nunca
    muda o jogo; a zona que um efeito manda escolher para desativar (`select_disfield`)
    continua com o jogador.
13. **O log e a corrente da mesa vêm dos eventos** (`Duel::Events`): cada ação lê das
    mensagens da engine a compra, a invocação, a carta baixada, a carta que muda de lugar ou
    de posição, a corrente (ativação, negação, resolução), o ataque, os PV, os sorteios e o
    fim. A partida guarda os últimos 50 eventos, numerados (o que cada lado ainda não viu
    sai pelo número, também nas consultas sem tempo real), e os elos da corrente aberta. Os
    eventos ficam com os códigos no banco; cada lado recebe só o que vê, com as regras da
    mesa: a compra do outro sem as cartas, a carta baixada sem código e a carta que muda de
    lugar só aparece se estava ou fica à vista. O ataque leva o código das cartas com a face
    para cima, lido da mesa logo depois da declaração (antes da batalha). O alvo e as cartas
    que o efeito escolheu (`MSG_BECOME_TARGET` e `MSG_CARD_SELECTED`; GXP-149) chegam só com o
    lugar: o código vem do movimento que tirou a carta de lá na mesma jogada ou, se ela
    ficou, da mesa; o outro lado só vê qual é quando ela estava à vista. Os alvos ficam no
    último elo da corrente, só com o lugar, e a mesa marca essas cartas.
14. **O tempo** (`Matches::Clock`, escopo 3.7): cada pergunta tem 90 s; o jogador da vez tem
    ainda um banco de 5 min para o turno inteiro, que só gasta enquanto a pergunta é dele e
    volta inteiro no turno seguinte; o duelo inteiro tem 60 min, e no fim ganha quem tem mais
    PV (iguais, empate). Quem deixa o prazo passar perde, e isso cobre também quem cai e não
    volta ("desconexão vira derrota depois do prazo"). Não há processo esperando o relógio:
    a partida vencida se encerra na próxima consulta ou resposta (a tela de quem espera
    consulta quando o tempo zera). Esses números são o padrão; o dono da sala pode mudar
    (item 18).
15. **Desistir** (`POST /api/matches/:id/surrender`) encerra a partida com a vitória do
    outro. Sair da sala no meio do duelo não vale: primeiro se desiste. Em qualquer fim, a
    sala volta a esperar, com todos "não pronto": a revanche é ficar pronto de novo.
    Apagar a conta ou ser banido no meio do duelo também é desistir (`Matches::Forfeit`), e
    quem ficou recebe `duel.ended`.
16. **Reconexão:** a mesa inteira vem em todo GET, então voltar é só abrir a partida. O
    `GET /api/session` diz o duelo em andamento (`duel: { match_id, room_code }`), e todas as
    páginas mostram o aviso com o link para a mesa. Quem some deixa o prazo vencer e perde por
    tempo; se os dois somem, a partida acaba na próxima consulta, inclusive quando um deles
    tenta criar ou entrar noutra sala (ninguém fica preso em "Você está num duelo").
17. **Animações** (escopo 3.7): só o que chegou depois que a mesa abriu anima. A carta que
    entra na mão ou no campo e o elo novo crescem até o lugar (CSS, `@starting-style`); o PV
    que muda sobe e some; o ataque e a pilha do cemitério usam o Web Animations API. A
    velocidade (normais, rápidas, desligadas) fica no navegador; com "reduzir movimento" no
    aparelho, nada se desloca.
18. **O dono da sala escolhe os tempos** (GXP-80): resposta de 30 s, 1 min, 1 min 30 s
    (padrão), 3 min ou sem limite, e duelo de 20, 40, 60 (padrão), 90 min ou sem limite. A
    partida copia a escolha da sala ao começar (`decision_seconds` e `duel_minutes`; nulo é
    sem limite). O banco do turno acompanha a resposta, perto de 3 a 4 decisões: 2, 4, 5 e
    10 min. Sem limite de resposta não há prazo nem banco; sem limite de duelo, ninguém ganha
    pelo relógio. As opções ficam em `Matches::Clock` (o front repete a lista em
    `rooms/times.ts`), e o modelo recusa outro valor (422 na API).
19. **Emotes** (escopo 3.7: sem chat livre; GXP-83): seis frases fixas (`MatchPlayer::EMOTES`,
    o texto fica no front). `POST /api/matches/:id/emotes` guarda a última frase de cada
    jogador e manda `duel.emote` para o outro; a mesa traz a frase dos últimos 8 s, então quem
    está sem tempo real também vê. Uma frase a cada 3 s (429). Vale também depois do fim, para
    o "bom duelo".
20. **Modo da corrente** (escopo 3.7; GXP-84, GXP-143, GXP-145 e GXP-148), como no Master Duel:
    "auto" (o padrão) passa sozinho a janela em que nenhuma carta do jogador tem motivo para
    responder (o `spe_count` da engine é zero); "always" pergunta em toda janela, até sem o que
    encadear, e o oponente não descobre nada pelo passe automático; "never" só pergunta a
    ativação obrigatória. A escolha fica no navegador (como as animações) e vai para cada duelo
    (`POST /api/matches/:id/settings`, guardada em `match_players.chain_mode`). Na barra do
    duelo, um botão troca o modo no toque; segurado, vale "always" enquanto está apertado (o
    front manda o modo ao apertar e ao soltar). No "auto", o servidor também passa a janela em
    que o último elo da corrente é do próprio jogador, como o Self Chain do Master Duel, a
    menos que ele peça para encadear nos próprios efeitos (`match_players.self_chain`;
    GXP-146). Quando vários efeitos ativam juntos, o servidor responde a ordem da corrente
    (`sort_chain`) com a ordem em que a engine mandou, a menos que o jogador peça para escolher
    (`match_players.choose_order`; GXP-148). O passe e a ordem que o servidor dá entram nas
    respostas como qualquer outra, então o replay não muda.
21. **Mesa sem rolar, com modais** (pedido do Pedro em 20/11/2026; GXP-99): a página do duelo
    ocupa a tela que sobra embaixo da barra do topo, sem a faixa de confirmar e-mail e sem o
    rodapé. A zona da mesa cabe na largura e na altura (`--zone` com `cqi` e `cqh`, a parte fixa
    medida em telas de 360×640 a 1920×1080; em tela baixa, some a linha do turno). A carta que
    dá para usar brilha (`actionable.ts`); tocar nela abre as ações dela num modal
    (`commands.ts`, `CardActionsDialog`), com o texto da carta. Ir para a Batalha, Principal 2,
    encerrar o turno e "Todas as ações" ficam na faixa das fases. As outras perguntas abrem num
    modal (`PromptDialog`) com a corrente aberta à vista; "Ver a mesa" e o Esc minimizam, e a
    faixa mostra "Responder" para voltar. A corrente aparece compacta no lugar das fases, na
    mesma altura (a mesa não pula). O resultado abre num modal. No celular, histórico e opções
    ficam no "Mais" da barra; no computador, na coluna da direita, com a barra em cima dela.
22. **O que está em vigor aparece na mesa** (GXP-342). O nível ou a classe que mudou vem da
    consulta à engine e vira um selo na carta. O efeito que continua valendo depois de
    resolver ("não pode Invocar por Invocação-Especial nesta rodada") a engine avisa por
    `MSG_PLAYER_HINT` e `MSG_CARD_HINT`: a partida guarda cada aviso até a engine tirar, o do
    monstro anda com ele de zona em zona, e o texto sai do servidor em português
    (`Duel::LastingEffects` para as frases do sistema). O aviso do jogador é um número sobre o
    retrato, que abre a lista; o da carta fica no detalhe dela, com as matérias. O PV que um
    efeito fixa ("ficou com 4.000 PV") também entra no histórico. As regras de corrente,
    momento e ordem têm teste contra a engine em `official_rules_test.rb`, escrito a partir das
    regras oficiais.

## Consequências

- Partidas e respostas crescem com cada duelo. O replay vale 7 dias (escopo 3.7; eram 30 até o
  GXP-172); a limpeza roda no começo de cada duelo (GXP-56). Ao sair, a partida leva os
  jogadores e as respostas; o extrato de DP, os desafios, as missões, as vitórias contra
  personagem, os contadores do perfil, os reports e a auditoria ficam (sem a ligação). Partida
  em andamento nunca sai: a abandonada acaba por tempo quando alguém abre a mesa.
- **Lista dos duelos (GXP-172):** `GET /api/matches` traz só as partidas acabadas da conta, do
  mais novo para o mais velho, 20 por vez (`meta.next`), com filtro contra jogadores ou contra
  personagens: o adversário (apelido, "Duelista" para conta apagada, ou o personagem com a
  carta-símbolo), o resultado, como acabou, a duração, o deck (o nome passou a ir na cópia do
  deck guardada na partida; as antigas vêm sem) e o DP ganho. `meta.keep_days` diz o prazo.
  A tela `/replays` (GXP-179) mostra essa lista com o filtro no endereço (`?contra=`) e chega
  pelo Jogar, pelo perfil e pelo resultado do duelo. Replay que já saiu responde 404: a tela
  explica o prazo e leva para a lista.
