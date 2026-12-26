# ADR 0013: duelos contra personagens

- **Data:** 21/11/2026
- **Situação:** aceita (GXP-100). O computador, a API e a tela entram em GXP-101 a GXP-103.
  Ampliada em 13/12/2026 (GXP-226): de 14 para 30 personagens (item 12), com o bônus do
  item 6 refeito no GXP-227.

## Contexto

Em 20/11/2026 o Pedro tirou o duelo em dupla (o projeto é pequeno, não haveria gente para
formar duplas) e pediu, no lugar, duelos contra personagens do anime: com desafio, divertidos,
com o deck deles sempre embaralhado e uma ordem para liberar. "O Yugi não perderia no anime,
aqui deve ser possível vencer."

## Decisão

1. **30 personagens, nesta ordem, em seis grupos:** alunos da Academia (Chumley, Syrus,
   Hassleberry, Blair, Alexis, Chazz, Bastion, Atticus), Cavaleiros das Sombras (Titan, Abidos,
   Don Zaloog, Camula, Tania, Kagemaru), rivais e vilões (Adrian, Professor Viper, Yubel, Axel,
   Sartorius), professores (Bonaparte, Professor Banner), chefes (Zane, Crowler, Jesse, Aster,
   Jaden) e lendas de Duel Monsters (Dark Magician Girl, Joey, Kaiba e o Yugi por último). Vencer
   um libera o próximo. O grupo diz como o computador joga: 1 nos alunos (erra de propósito às
   vezes), 2 nos Cavaleiros, nos rivais, nos professores e nos chefes, e 3 nas lendas. Até
   13/12/2026 eram 14: os alunos sem Hassleberry e Atticus, os chefes e as lendas sem a Dark
   Magician Girl.
2. **O deck de cada um é o do jogo de referência.** As páginas de personagem da Yugipedia têm a
   lista completa de cada deck que ele usa no jogo, com um nível de 1 a 10. Foram lidas pela API
   em 21/11/2026 e cada nome de carta passou pelos redirecionamentos da Yugipedia até o nome
   atual, que é o do `cartas.yml`. Para cada personagem ficou um deck com o tema dele no anime
   (coalas do Chumley, Armed Dragon do Chazz, Ancient Gear do Crowler, Neos do Jaden...).
3. **Yugi, Kaiba e Joey não estão no jogo de referência.** Usam o deck deles em outro jogo da
   série. O do Joey cabe inteiro no pool; nos outros dois, 5 cartas não existem aqui e foram
   trocadas por cartas que eles usam no anime: no Kaiba, 2 The Melody of Awakening Dragon por
   Trade-In; no Yugi, Black Illusion por Dark Magic Attack e 2 Dark Renewal por Magical Hats e
   Spellbinding Circle. A Dark Magician Girl (do jogo de referência) tem as mesmas 2 trocas do
   Dark Renewal. As trocas ficam escritas no YAML. Obelisk the Tormentor (Kaiba) e Slifer the
   Sky Dragon (Yugi) também tinham sido trocados, por Vorse Raider e Dark Magician Girl, e
   voltaram ao deck quando os deuses entraram no pool pelos códigos dos discos (GXP-233).
4. **`db/seeds/jogo/personagens.yml`, escrito à mão** a partir dessas listas, com a revisão de
   cada página como fonte (sem o título, que tem o nome do jogo; ADR 0003). Um teste confere
   cada deck contra o pool: carta com código na engine, de 40 a 60 no Main, até 15 no Extra
   (só Fusão e Sincro), até 3 cópias e a carta-símbolo dentro do deck.
5. **Sem banlist nos dois lados.** Os decks dos personagens no jogo de referência também não
   seguem a banlist dele (o Chumley tem Monster Reborn e Heavy Storm). O deck do jogador só
   precisa valer sem banlist.
6. **Prêmio:** o DP do duelo como contra um amigo, sem o bônus "vitória em rede", mais um
   bônus na vitória que cresce com a ordem, e cresce cada vez mais: a posição vezes um
   multiplicador que começa em 40 e sobe 1 a cada personagem (`posição × (39 + posição)`).
   Com 30 personagens: Chumley 40, Syrus 82, Kagemaru 742, Zane 1.342 e Yugi 2.070; cada
   degrau paga 2 DP a mais que o anterior. Até 13/12/2026 eram 60 vezes a posição (840 no
   Yugi, então o 14º). Na
   primeira vitória contra cada personagem, a carta-símbolo dele vai para a coleção, uma vez
   só. **Desistir ou deixar o tempo passar contra o computador paga como duelo curto**: sem
   isso, bastaria começar um duelo e desistir depois de 3 turnos para levar o prêmio de 300.
7. **O computador não trapaceia.** Ele responde às mesmas perguntas da engine, pela mesma
   validação do jogador, olhando só a mesa que um jogador veria do lado dele (`Duel::View`).
   Joga por regras simples (invocar o mais forte, atacar o que vence, ativar a armadilha no
   ataque ou na invocação do oponente) e, quando a regra não sabe o que fazer, escolhe ao acaso
   entre as opções válidas, como o robô dos testes (`Bots::RandomPlayer`, que saiu de
   `test/support` para `app/`). Nos alunos, 20% das escolhas são ao acaso de propósito e só 60%
   das armadilhas saem na hora; nos chefes, 7% e 90%; nas lendas, nenhuma e todas.
   As regras, em detalhe (`Bots::Player`; GXP-188):
   - **Fase principal:** uma ação por pergunta, com um limite por turno, para um efeito que dá
     para ativar sem fim não prender o turno. Invoca o monstro mais forte; com Tributo, só se
     ficar mais forte que o melhor que já está no campo; mais fraco que o mais forte do
     oponente, só se não der para baixar um monstro no lugar. Baixa o de mais DEF entre os que
     não pedem Tributo, e baixa armadilha e Magia Rápida (as outras magias ficam na mão).
   - **Cartas para a hora certa:** Dark Hole só atrás em monstros; Heavy Storm e Giant Trunade
     só atrás em magias e armadilhas; Mystical Space Typhoon, Twister e Dust Tornado só com
     magia ou armadilha do oponente no campo. Armadilha fica para o turno do oponente.
   - **Batalha:** ataca quando destrói algo sem perder o monstro (ou direto) e lembra o alvo
     para a pergunta seguinte; carta virada para baixo, só um atacante forte arrisca. Antes da
     batalha, vira para o ataque quem vence o mais forte do oponente; depois, vira para a
     defesa quem perderia. Fica em ataque quando vence o mais forte do oponente ou quando o ATK
     passa a DEF.
   - **Escolhas de carta:** a nota é o ATK do monstro à vista (o resto vale um valor médio), a
     favor de quem a escolha é boa pela dica da engine (pôr na mão, invocar, equipar, pôr no
     campo e o alvo do ataque são bons para o dono; destruir, banir, descartar e tributar são
     ruins). Tributa os mais fracos. Carta escondida ou desconhecida, e ATK ou DEF "?", valem 0.
   - **Corrente:** o gatilho do próprio computador quase sempre vale; armadilha e Magia Rápida
     quando o oponente ataca ou invoca; Contra-Armadilha quando ele ativa algo.
8. **No `Matches::Game`:** o lugar do computador é um `match_players` sem conta e com o
   `character` preenchido. Depois de cada resposta, o jogo responde sozinho tudo o que é do
   computador até a pergunta voltar para o jogador. Se a engine recusar a jogada dele, ele
   tenta ao acaso (até 50 vezes); se nada valer, desiste e o jogador vence (não deveria
   acontecer; fica no log). O mesmo vale se ele der 500 respostas num pedido só (GXP-341; o
   máximo visto nos robôs foi 28), para uma jogada repetida nunca prender o servidor. Cada
   monstro dele tenta atacar até 5 vezes por turno: o ataque com custo recusado volta a ser
   oferecido, e ele repetia para sempre.
9. **Começar o duelo** (`POST /api/characters/:id/duels`, com um deck do jogador): só com o
   personagem liberado, sem outro duelo em andamento e fora de sala (quem duela contra
   personagem também não entra em sala). Quem começa é sorteado. **Sem relógio**: contra o
   computador dá para pensar com calma, e o duelo largado fica esperando a volta do jogador (o
   aviso "Voltar para a mesa" aparece em todas as telas). As vitórias ficam em
   `character_wins` (uma linha por jogador e personagem), que também entram no arquivo da LGPD.
10. **Receita** (`POST /api/characters/:id/recipe`; GXP-154), como no Link Evolution: depois de
    vencer o personagem, o deck dele vira um deck do jogador (`Decks::Recipe`), só com as
    cópias que ele tem, e pode ficar incompleto, como rascunho. A resposta traz o que falta,
    com os pacotes onde cada carta sai. Conta no limite de decks da conta. Desde o GXP-234 a
    tela confere antes de criar: `GET /api/characters/:id/recipe` devolve quantas cópias do
    deck existem, quantas o jogador tem e o que falta, sem gravar nada, e também só vale para
    quem já venceu o personagem (senão a conferência mostraria o deck dele antes do duelo).
    As duas rotas ficam no `Api::Characters::RecipesController`. A cópia aparece na tela dos
    personagens ("Usar como receita") e na lista de decks ("Copiar deck de personagem", com
    os personagens vencidos por época). A lista mostra quanto falta de cada deck já na escolha
    (`GET /api/characters/recipes`, só com os vencidos; `Decks::RecipeStock`) e usa a mesma
    janela e os mesmos cartões da escolha de deck do duelo e da sala: `PickerDialog` e
    `OptionCard` (GXP-354, GXP-357).
11. **A jogada do computador aparece um passo por vez** (GXP-156). O `settle` guarda, depois de
    cada resposta dele que mudou a mesa (mais que fase e turno), a mesa vista pelo jogador com
    os eventos do passo (`Matches::Frames`, o mesmo quadro do replay) em `matches.frames`. A
    lista troca a cada resposta do jogador e tem no máximo 60 quadros: passado isso, os passos
    entram no último. A mesa e a resposta da jogada trazem os quadros; o front toca um por vez
    (700 ms nas animações normais, 350 ms nas rápidas, tudo de uma vez com elas desligadas),
    com "Pular", e a pergunta do jogador só abre no fim. O navegador guarda o último passo visto
    na aba (`sessionStorage`): recarregar mostra o fim, sem repetir. Medido em três duelos
    contra personagens: 4,2 quadros por jogada em média (12 no máximo), uns 2 KB por quadro e
    31 KB na maior jogada, gravados na mesma escrita da partida. Contra o computador a mesa não
    consulta o servidor sozinha: nada muda sem uma jogada do jogador.

12. **Os 16 personagens de 13/12/2026 (GXP-226).** Das 282 páginas de personagem lidas na
    Yugipedia, 121 têm decks no jogo de referência (446 decks; 428 cabem inteiros no pool) e 43
    são do anime. O Pedro escolheu os 16 mais conhecidos que faltavam. Para cada um ficou o deck
    mais forte que cabe inteiro no pool **sem mexer na banlist do jogador** (o importador libera
    as cópias que um personagem usa, e vários decks de nível 8 a 10 trariam Graceful Charity,
    Cyber Jar ou Painful Choice) e, entre esses, o do tema dele no anime (Volcanic Doomfire no
    Axel, Terrorking Archfiend no Titan, Amazonas puras na Tania). Ficaram de fora:
    o Jim (os fósseis dele não têm script), as lendas novas (o outro jogo não tem deck delas que
    caiba no pool) e os 76 alunos criados para o jogo.
    - **Ninguém perde o que já tinha liberado.** Encaixar personagens no meio da fila trancaria
      quem estava liberado por ter vencido o anterior antigo. A migração que muda a ordem grava em
      `character_unlocks` o que cada jogador tinha liberado na antiga e a nova trancaria, e o `Progress`
      considera esses registros. Também ficou liberado, sempre, quem o jogador já venceu: dá
      para enfrentar de novo mesmo com um personagem novo antes dele na ordem.
    - Os registros entram no arquivo da LGPD (`kept_unlocks`) e saem com a conta.

## Consequências

- Mudar um deck é editar o YAML; o teste diz se a lista nova vale.
- O computador joga no mesmo pedido da jogada do jogador, e a mesa mostra o turno dele aos
  poucos (item 11). Com as animações desligadas, ele chega de uma vez e o corte do duelo curto
  (2 minutos) pode valer, como antes.
- O computador não vai jogar como uma pessoa. A dificuldade vem mais do deck (os das lendas e
  dos chefes são os mais fortes de cada um no jogo) do que da esperteza das escolhas.
