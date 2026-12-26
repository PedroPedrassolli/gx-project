# ADR 0028: deck automático a partir de uma carta

- **Data:** 23/12/2026
- **Situação:** aceita (GXP-352). A escolha das cartas mudou duas vezes em 24/12/2026: de dia, pela
  força (GXP-361 e GXP-363), e à noite, para seguir o arquétipo (GXP-368). Em 25/12/2026 mudou para cada
  carta ter função no deck (GXP-370), para o deck de Pêndulo ter um plano próprio (GXP-373) e para corrigir a
  força das cartas (GXP-374). Em 26/12/2026 a força foi aprendida de novo, com coleções de todo tamanho, e a
  quantidade de cada tipo de carta passou a sair da coleção (GXP-385); no mesmo dia, a escolhida passou a levar o que
  precisa, e o arquétipo, as cartas centrais dele (GXP-390), e uma carta perdida deixou de mandar no deck começado
  (GXP-393). A seção "Decisão" já é essa última versão.

## Contexto

O Pedro pediu um botão que monta um deck em volta de uma carta que o jogador tem, como no Duel
Links, e que os decks saiam bons de verdade. Antes de escrever, pesquisamos como outros jogos fazem.

| Jogo ou estudo | Como monta | O que aproveitamos |
| --- | --- | --- |
| Duel Links ([guia de 2019](https://duellinks.doorblog.jp/archives/32738962.html), [pergunta de jogador](https://duellinks.gamea.co/qa/ltxpz5)) | A carta entra no deck e o jogo escolhe o resto pela combinação. Jogadores reclamam quando entram cartas que eles não têm | Começar por uma carta e completar deck começado; só cartas da coleção |
| Master Duel ([reportagem](https://www.famitsu.com/article/202411/23591)) | Completa pelos decks que os jogadores usam no servidor | Decks prontos dizem quais cartas andam juntas |
| Hearthstone ([artigo da Blizzard](https://hearthstone.blizzard.com/en-us/news/22938500)) | Acha o arquétipo entre milhões de decks, completa com o que a pessoa tem e preenche pela força da carta e pela curva de custo | As duas camadas: primeiro o tema, depois as cartas boas de sempre, com limite por tipo |
| Q-DeckRec ([artigo](https://arxiv.org/pdf/1806.09771)) e outros estudos | Medem o deck pelas vitórias em partidas simuladas. Procurar o melhor deck assim leva horas de processador | A medida, mas só fora do jogo |
| Forge (código aberto, Magic) | Conta em quantos decks duas cartas aparecem juntas | A conta de proximidade |

Não achamos texto oficial da Konami explicando a montagem do Duel Links. O que está acima vem de
sites de jogadores.

## Decisão

1. **Só cartas da coleção**, dentro da banlist, sempre 40 no Main. O mesmo pedido dá sempre o mesmo
   deck. Nada é salvo antes de o jogador ver e tocar em "Criar este deck".
2. **O plano sai do que o jogador escolheu** (`Decks::Theme`), e não da coleção. A própria escolhida é a que
   mais segue o plano, e entra com todas as cópias que o jogador tem, até três. Depois vêm, do mais
   perto para o mais longe: a carta que cita a escolhida pelo nome, ou é citada por ela; a da mesma família
   na engine, ou a que vai com ela na mesma Fusão, como os Neo-Spacians com o Neos; a da família parente (os
   Evil HERO para um Elemental HERO); a que ajuda o tipo dela; a do mesmo tipo. A família sai do código que a
   engine usa (`Decks::FamilyCodes`), e não de um pedaço do nome: Scrap-Iron Scarecrow não é "Scrap", e Dark Hole
   não é a armadilha "Hole" que os Traptrix pedem.
   - **Deck começado:** cada carta que já está nele conta pelo número de cópias. A que serve em qualquer deck, como
     Dark Hole, Swords of Revealing Light e Polymerization, não diz o plano. A família conta quando tem um quarto
     das cartas, e o tipo, quando nenhuma família tem isso e a maioria dos monstros é dele. O que é
     menos de um oitavo das cartas não diz o plano.
   - **Carta sem família que cita um monstro** pelo nome, como a Spark Blaster, segue a família dele.
   - **O que a carta pede pelo tipo, atributo ou nível** (Trade-In pede nível 8) puxa até uns 12 monstros desses, e
     não o deck inteiro.
   - **Cartas centrais** (`Decks::Archetypes`, `arquetipos.yml`): para 200 arquétipos, as que as listas da época mais
     repetiam. A central é do plano mesmo sem levar o nome da família, como Stygian Street Patrol nos Infernity.
   - **Carta com poucas ligações** (menos de 15 monstros): a montagem experimenta até 4 grupos
     (`Decks::Groups`), que são os decks prontos com mais cartas em comum e os monstros do mesmo tipo, faz
     um deck com cada um e fica com o de maior total.
3. **Decks prontos** (`Decks::ReadyDecks`): os dos personagens e 91 que a Konami vendeu
   (`decks_prontos.yml`).
4. **A força de cada carta** (`Decks::Strength`, `forca_das_cartas.yml`) é aprendida em duelos com coleções de todo
   tamanho, cartas escolhidas de todo tipo e decks já começados. Magia e armadilha que servem em qualquer deck nunca
   ficam abaixo da metade do caminho entre a medida e os pontos escritos à mão (`cartas_coringa.yml`), porque o
   computador joga mal as que dependem do momento, como Solemn Judgment, e uma pessoa não. Carta nova, sem medida,
   usa a nota pelo texto (`Decks::Quality`).
5. **A nota é do deck inteiro** (`Decks::Combination`), e não de cada carta:
   - a carta vale a força dela (`Decks::Points`). A que cita a escolhida pelo nome ganha 2 pontos; a central
     do arquétipo, 0,7; a do mesmo grupo ou do mesmo tipo, menos de 1;
   - o deck perde pontos quando foge da forma ideal (`Decks::Shape`): 22 monstros e 8 magias e armadilhas do
     arquétipo, de 20 a 25 monstros ao todo, poucas armadilhas e poucos monstros que pedem tributo. Cada carta que
     se afasta custa mais do que a anterior. Assim, a primeira carta do arquétipo vale muito, a vigésima vale
     pouco, e com magia fraca na coleção entram mais monstros;
   - o texto da carta diz o que ela pede (`Decks::Purpose`): o que vale para a carta toda, como "só ative com
     Elemental HERO Bubbleman no campo", e o que cada efeito dela pede. Cada pedido (`Decks::Request`) tem nome
     ou família, tipo, nível, raça, atributo, ataque e quantidade, e o deck precisa ter tudo, não uma parte;
   - a carta perde pontos conforme a chance de não achar em 8 cartas tudo o que pede o melhor efeito dela
     (`Decks::Wish`). Assim, quem atende às que já estão no deck vale mais do que uma carta forte sozinha;
   - o Extra Deck puxa o Main (`Decks::ExtraPlan`): as invocações mais fortes que a coleção permite, e todas as
     do plano, dão pontos ao deck que consegue os materiais delas. As do plano valem bem mais, e Fusão que
     precisa de magia só puxa quando é do plano.
6. **A montagem** (`Decks::Composition`) põe primeiro o que a escolhida precisa para funcionar
   (`Decks::Partners`): materiais e magia da Fusão, par do Ritual, Regulador e níveis do Sincro, monstros
   do Xyz, a outra escala, as partes da Exodia, a única carta que a invoca, como Transcendent Wings para
   Winged Kuriboh LV10, e o que o texto dela exige: o Armed Dragon LV7 para o LV10, uma magia de Campo para os
   Earthbound Immortal, um Neos de Fusão que dê para fazer para a Reverse of Neos. Depois completa sempre com a carta que mais aumenta o total, uma cópia de cada vez: o
   material fraco de uma Fusão entra só com as cópias de que ela precisa. No fim, tira cada carta e põe de volta
   a que mais ajuda as outras, até parar de melhorar.
   - A quantidade de cada tipo sai da conta acima. Os limites só evitam exagero: 28 monstros, 20 magias e
     armadilhas, 12 armadilhas, 2 cópias de magia de Campo, porque só uma fica em campo, e 8 monstros que pedem
     tributo (10 quando o deck os invoca sem tributo).
   - Fica de fora a carta que impede a escolhida de entrar em campo, como Numeral Hunter num deck de Number
     39: Utopia, e a que só responde a uma carta certa do rival, como White Hole. O Extra Deck só leva o que o
     Main invoca com frequência (`Decks::ExtraPicks`), com a quantidade, os níveis e a magia certos.
   - Carta sem função sai, e o lugar dela é completado de novo: a magia, a armadilha ou o monstro que não tem o
     que pede em pelo menos 30% das mãos, e o monstro cujo efeito nunca funciona neste deck. O monstro fica se
     outra carta do deck o pede pelo nome, se é material de uma invocação do Extra Deck ou, quando o efeito dele
     só funciona às vezes, se ataca bem sozinho. A que o jogador escolheu nunca sai.
   - Também sai o monstro que se destrói ao lado de quem não é da família dele, como os Malebranche, quando a maioria
     dos monstros do deck não é.
   - Também sai a magia ou armadilha que cita pelo nome uma carta de fora do deck, mesmo que faça alguma coisa
     sozinha, como Dark Sanctuary sem Destiny Board: para quem joga, ela está no deck errado.
7. **O deck de Pêndulo tem um plano próprio** (`Decks::PendulumPlan`), quando a carta escolhida, ou metade das que
   já estão no deck, é de uma família que tem escala bastante: seis cópias de cada ponta e dez monstros que caibam
   entre elas.
   - `Decks::Scale` lê no texto o que muda a escala: a que só vale com uma carta da família na outra ponta
     (Performapal Monkeyboard, 1 ou 4), a que sobe por um turno (Performapal Parrotrio, 2 ou 7) e a que só deixa
     invocar uma família (Performapal Skullcrobat Joker).
   - Os pontos vêm da chance de ver em 8 cartas uma escala baixa, uma alta, dois monstros que caibam entre as duas e
     cinco peças do plano. A carta que busca uma escala conta como a escala que ela acha. O deck começa com as sete
     melhores cópias de cada ponta.
   - Entram até 30 monstros, porque a escala ocupa o lugar da magia, e até 8 armadilhas. O monstro da família ganha 4
     pontos, a magia dela, meio, para não tirar o lugar de uma coringa, e o monstro de fora perde 1,5.
   - Cartas de duas famílias no pedido fazem um deck das duas (`Decks::FamilyPlan`): o total cresce com a chance de ver
     duas cartas de cada uma.
   - A força das cartas é outra (`forca_no_pendulo.yml`), medida só em decks de Pêndulo. Quem busca carta do plano
     ganha 3 pontos por cima, porque o computador aproveita mal a busca e uma pessoa não. Busca de armadilha, ou que
     espera uma batalha, chega tarde e não ganha.
   - Escala sem família, como Guiding Ariadne, só vira esse plano quando a coleção repete as escalas boas. Com uma
     cópia de cada, o deck sai melhor montado do jeito comum.
8. **Época:** a carta mais nova que a escolhida entra como qualquer outra. Até 24/12/2026 ela só entrava com
   ligação direta; o Pedro pediu que a montagem pudesse usar todas.
9. **Sem fingir** (`Decks::BuildReport`): a resposta diz quantas cartas combinam, quais faltam para a
   escolhida funcionar e se o deck saiu fraco. Fraco é a nota média das cartas abaixo de -0,5: em mais
   de 19 mil duelos de teste, decks abaixo disso venceram 25%, e os outros, 57%.

## Medições (23/12/2026)

O mesmo computador joga dos dois lados contra os decks dos personagens da época da carta. As cartas
escolhidas foram sorteadas de novo a cada rodada, para não ajustar a conta às mesmas cartas.

| Coleção | Deck automático | Deck sorteado em volta da mesma carta |
| --- | --- | --- |
| Todas as cartas, 3 de cada | 330 de 524 (63%) | 27 de 192 (14%) |
| Três coleções do tamanho das de hoje (85, 183 e 494 cartas) | 448 de 899 (50%) | 70 de 288 (24%) |
| Deck inicial e mais 40 cartas quaisquer | 113 de 240 (47%) | 41 de 120 (34%) |
| Deck inicial e mais 900 cartas quaisquer de todas as épocas | 93 de 240 (39%) | 22 de 120 (18%) |
| **Total** | **984 de 1.903 (52%)** | **160 de 720 (22%)** |

Para comparar, os decks dos personagens, feitos à mão, venceram 98 de 186 entre si (53%), e o deck
inicial venceu 57 de 120 (48%). Com o computador que ensaia (ADR 0027) dos dois lados, o deck
automático venceu 29 de 48 (60%). Todos saíram válidos, com 40 cartas.

Os pesos das cartas vieram desses duelos: o que mais ajudou foi comprar e buscar cartas, ter
monstros suficientes e ataque alto. O que mais atrapalhou foi carta que cita outra ausente.

## Mudança de 24/12/2026, de dia

O Pedro pediu para conferir se a montagem funciona em todas as épocas e para melhorar as cartas que ela
põe no deck. O alvo dele: 80% de vitórias, e 90% quando a carta escolhida é forte.

**O que estava errado.** A montagem funcionava em todas as épocas, mas dava ao tema o peso que era da
força: cartas fracas entravam só por serem da mesma família. Também dava nota alta a monstro que ataca
forte e se destrói depois, a quem só entra em campo com uma condição rara e a magia que buscava carta
ausente.

**O teto.** Escrevemos 22 decks fortes à mão, com todas as cartas. Eles venceram 74% dos 528 duelos, e o
melhor, 96%. Com cerca de 430 cartas de uma época só, uma busca de 5 mil duelos não passou de 45% em GX,
44% em 5D's, 37% em ZEXAL e 29% em Arc-V: com poucas cartas o limite é a coleção.

**Resultado com todas as cartas**, com cartas escolhidas sorteadas e a banlist de 2017:

| Época da carta | Antes (825 duelos) | Agora (1.664 duelos) |
| --- | --- | --- |
| GX | 55% | 78% |
| 5D's | 63% | 81% |
| ZEXAL | 60% | 79% |
| Arc-V | 53% | 70% |
| **Total** | **58%** | **77%** |

Quando a escolhida é um monstro forte, o deck vence 86% de 360 duelos (93% em GX), e 11 das 40 cartas
testadas passam de 90%. Com 3.000 cartas a montagem vence cerca de 70%, e com 1.300, cerca de 60%; antes,
46% e 43%. O Arc-V fica atrás porque o computador joga mal o Pêndulo: decks em volta de
um monstro Pêndulo venceram 40%.

**O conjunto, e não cada carta (GXP-363).** O Pedro lembrou que forte é o grupo de cartas, não a carta.
Os duelos confirmam: um deck só de Machina ou só de Ancient Gear vence bem mais do que a soma das cartas
dele faria esperar. Comparamos então, com a mesma carta escolhida e a mesma coleção, o deck da família
inteira com o do núcleo dela (de 6 a 12 cartas) mais as cartas mais fortes:

| Coleção | Família inteira | Núcleo e as mais fortes |
| --- | --- | --- |
| Todas as cartas, 28 famílias | 78% de 504 | 83% de 504 |
| 3.000 cartas, 188 cartas escolhidas | 64% de 940 | 71% de 940 |
| Das duas, só quando a família perde até 1 ponto de força média | 68% de 210 | 66% de 210 |

A última linha virou a regra: a família inteira fica quando não custa vitória, e assim o deck gira mais em
torno da carta escolhida. Testamos aceitar uma perda de até 2,5 pontos e custou caro: nos 31 decks que
mudaram, as vitórias foram de 73% para 54%. A lista de temas fortes, que era escrita à mão, saiu: nas 15
cartas em que ela mandava a família inteira e a conta escolheu o núcleo, foi de 62% para 79%. Para carta
sem família, juntar um grupo forte da mesma raça venceu 78%, e as mais fortes soltas, 83%: ficou como
estava. No fim, nas 28 cartas escolhidas em que o deck mudou, as vitórias foram de 73% para 77%.

O peso da família no núcleo também foi medido: com 0,18 em vez de 0,3 o deck vence 3 pontos a mais (80%
contra 76%) com todas as cartas e nada a mais com coleções de 3.000, e fica só com umas 7 cartas da
família, em vez de 11. Ficou 0,3, para o deck ainda ser da carta escolhida.

**Procuramos algo pronto** antes de seguir com a nossa conta:

| Projeto | O que faz | Por que não serve |
| --- | --- | --- |
| ygopro-core (a nossa engine) | Joga o duelo | Não tem nada de montagem |
| WindBot-Ignite | Joga com 33 listas fixas | Não monta deck |
| ygo-random-deck-generator | Tema, apoio, cartas de sempre e conferência final, como a nossa | Não olha a coleção nem mede a força, e não tem licença |
| yugioh-assistant | Preenche o modelo de um tema do formato atual | Os temas são de depois do Arc-V |
| yugioh-deck-archive (MIT) | 599 decks de jogos e do anime | 180 deles, com os mesmos bots, venceram 36% |

## Mudança de 24/12/2026, à noite (GXP-368)

O Pedro notou que a montagem juntava "as cartas mais fortes que você tem" sem olhar se elas combinavam, e
pediu o contrário: a combinação mais forte da coleção com a carta escolhida, ou com o que já está no deck,
seguindo o arquétipo e a intenção do jogador. Ele estava certo. A nota era de cada carta, somada sozinha, e o
deck levava umas 7 cartas da família; o resto eram quase sempre Cyber Dragon, Thunder King Rai-Oh e Breaker.

**O que mudou** está na seção "Decisão": o plano sai da escolhida, a nota é do deck inteiro e a força de cada
carta vem de 169 mil duelos com decks sorteados dentro do arquétipo dela. A regressão prevê duelos que ela não
viu melhor do que a nota pelo texto (correlação de 0,40 contra 0,35).

**Antes e depois**, com cartas sorteadas que nenhuma versão tinha visto, as mesmas mãos e os mesmos adversários:

| Coleção e carta escolhida | Duelos por versão | Antes | Agora | Cartas da família no Main |
| --- | --- | --- | --- | --- |
| Todas as cartas, carta sorteada | 320 | 79% | 81% | 8 → 21 |
| 3.000 cartas, carta sorteada | 512 | 72% | 73% | 7 → 14 |
| 1.300 cartas, carta sorteada | 512 | 54% | 55% | 3 → 5 |
| Cartas de uma época só, carta sorteada | 383 | 56% | 53% | 7 → 14 |
| **Total a partir de uma carta** | **1.727** | **64%** | **65%** | |
| Todas as cartas, dois monstros de cada família | 2.070 | 80% | 76% | 7 → 19 |
| Deck já começado, com 14 cartas de um personagem | 496 | 77% | 72% | 8 → 16 |

A margem é de 3 a 7 pontos em cada linha. A coluna da família só conta quando a escolhida tem uma.

Seguir o arquétipo quase não custou vitória, porque a força passou a ser medida dentro dele. A primeira versão,
com pesos mais altos para a família e sem as magias coringa medidas, perdia 9 pontos. Os pesos saíram destas
comparações (1.340 duelos por linha, contra 71% da versão anterior):

| Mudança a partir da primeira versão | Diferença |
| --- | --- |
| Nenhuma | -9,6 |
| Magia e armadilha do plano com 1/4 do peso | -8,6 |
| Monstro coringa sem perder pontos | -8,4 |
| Magia coringa só com a força medida | -5,5 |
| Magia coringa na média entre a medida e os pontos à mão | -4,0 |
| A média, mais a carta de fora perdendo 1,5 em vez de 3 e a magia do plano com metade do peso | -2,6 |

Com margem de 3 pontos por linha. Depois disso, o peso do grupo e da raça caiu pela metade, porque carta sem
família vencia menos com um grupo forçado. Dar 2 pontos à magia do plano, em vez de 1,5, traria mais magias da
família, mas custou 2 pontos a mais em 813 duelos.

**Um exemplo**, com o Dark Magician e todas as cartas:

| | Antes | Agora |
| --- | --- | --- |
| Monstros | Skilled Dark Magician, Magician's Rod, Breaker, Cyber Dragon, Thunder King Rai-Oh, Performapal Skullcrobat Joker, Black Luster Soldier, Sangan | Skilled Dark Magician, Magician's Rod, Magician's Robe, Dark Magician Girl, Chocolate Magician Girl, Harmonizing Magician |
| Magias e armadilhas | Só as que servem em qualquer deck | Dark Magic Curtain, Thousand Knives, Dark Magical Circle, Eternal Soul, Magician Navigation e as que servem em qualquer deck |

**O que ainda custa.** Quando a escolhida é de uma família, o deck perde uns 4 pontos, e no deck já começado,
uns 5: é o preço de seguir uma família fraca, como Fortune Lady e Reptilianne, em vez de trocá-la pelas cartas
mais fortes. O Pedro preferiu assim: o arquétipo vem antes. Os computadores não montam jogada longa: com eles,
uma carta que busca ou invoca outra rende só de 0 a 2 pontos. Com uma pessoa jogando, seguir o arquétipo deve
render mais do que esta medida mostra.

**Carta parada na mão.** Conferimos 623 decks à procura de magia de Ritual sem monstro de Ritual, Ritual sem
magia, magia de Fusão sem Fusão e monstro que só entra por uma carta ausente: nenhum saiu assim. Na versão
anterior eram 9 de 641.

## Mudança de 25/12/2026 (GXP-370)

O Pedro pediu para completar um deck do Elemental HERO Neos. Não entrou nenhum Neos a mais, e entraram três
Bubble Shuffle, que só funcionam com o Elemental HERO Bubbleman, sem nenhum Bubbleman no deck. Ele pediu que
nenhuma carta entre sem propósito, que Xyz, Fusão e Pêndulo sejam bem pensados e que a montagem possa usar
cartas de qualquer época.

**O que estava errado**

- Quem cita outra carta era atendido por qualquer nome do texto. Bubble Shuffle cita Bubbleman e também
  "Elemental HERO", e qualquer Elemental HERO contava como se fosse o Bubbleman.
- A escolhida não seguia o próprio plano. As cópias dela perdiam para as outras cartas da família.
- O Extra Deck só era olhado no fim, com o Main já pronto, sem conferir quantidade, monstro Gemini ou Normal
  nem "incluindo pelo menos". O deck do Neos saía sem nenhuma Fusão de contato.
- A trava de época tirava cartas que ajudavam.

**O que mudou** está na seção "Decisão", itens 2, 5, 6 e 7.

**A conferência.** Um programa à parte lê cada deck pronto, carta por carta, e aponta quem não tem para que
servir. Os decks saem de cartas sorteadas de cada família, de cada tipo de Extra Deck e de Pêndulo, com a
coleção do Pedro e com todas as cartas, mais decks começados com cartas dos personagens.

| | Antes | Agora |
| --- | --- | --- |
| Decks com alguma carta sem função | 750 de 1.864 (40%) | 19 de 922 (2%) |
| Decks de Pêndulo com as duas escalas, com todas as cartas | 62 de 100 | 47 de 50 |

Os 19 foram lidos um por um. Cerca de metade é alarme falso: a carta tem outro efeito que funciona, ou é
material de uma invocação do deck. Sobram casos raros, como o monstro que pede uma invocação difícil (Red Nova) e
a Fusão que pede atributos ou nomes diferentes entre os materiais.

**Vitórias.** Com cartas sorteadas que nenhuma versão tinha visto, as mesmas mãos e os mesmos adversários:

| Carta escolhida | Duelos por versão | Antes | Agora |
| --- | --- | --- | --- |
| Sorteada, com todas as cartas, com 3.000 e com a coleção do Pedro | 704 | 80% | 83% |
| Um monstro de cada família | 444 | 78% | 80% |
| Deck já começado, com 14 cartas de um personagem | 248 | 73% | 73% |
| Elemental HERO Neos | 240 | 74% | 72% |

A margem é de 4 a 7 pontos em cada linha: a força ficou igual, e o deck passou a fazer sentido.

**O deck do Neos**, com a coleção do Pedro:

| | Antes | Agora |
| --- | --- | --- |
| Monstros | 1 Neos, 3 Neos Alius, 3 Heat, 3 Lady Heat, 3 Sparkman, 3 Voltic, 2 Stratos, 1 Wildheart, 3 Neo Space Pathfinder | 3 Neos, 3 Neos Alius, 3 Heat, 2 Stratos, 1 Wildheart, 1 Prisma, 3 Flare Scarab, 2 Dark Panther, 2 Grand Mole, 1 Aqua Dolphin, 1 Glow Moss |
| Magias do plano | 3 Bubble Shuffle, 2 Polymerization | 2 Instant Neo Space, 1 Miracle Fusion |
| Extra Deck | 3 Fusões, nenhuma de contato | 6 Fusões de contato do Neos, Divine Neos e 6 Xyz |

**O que testamos e não ficou.** Magia do plano com peso 2 ou 2,5, em vez de 1,5, venceu 78% e 77%, contra 81%.
Tratar o material da mesma Fusão como carta que cita a escolhida, e pôr sempre três cópias de cada vez, enchia o
deck do Neos com 16 Neo-Spacians fracos: ele vencia 51%.

## Mudança de 25/12/2026, decks de Pêndulo (GXP-373)

O Pedro perguntou se um deck automático de Camarartista (Performapal) com Camaramágico (Performage), com todas as
cartas, ficaria bom. Não ficava, e ele pediu para melhorar os decks de Pêndulo. No mesmo dia ele deu o alvo da
montagem: as vitórias devem subir de época em época, seguindo o arquétipo.

**O que estava errado**, com todas as cartas:

- A montagem olhava uma família só. A partir de Performapal não entrava Performage, e o contrário também.
- Saíam sempre 22 monstros e 18 magias e armadilhas. As 20 listas de torneio de 2015 a 2017 que lemos levam de 18 a
  34 monstros, 30 na mediana, com 20 Pêndulos.
- A escala entrava como um monstro qualquer, sem olhar o texto. Faltava a Monkeyboard, que busca a outra escala.
- Magia fraca da família, como Trick Box e Empowerment, tirava o lugar das coringas.

**Medidas.** Com todas as cartas, a versão no ar e a nova jogaram os mesmos duelos, contra os mesmos decks. Os 96
Pêndulos da primeira linha ficaram de fora enquanto acertávamos os números da montagem.

| Carta escolhida | Bots | Duelos por versão | Antes | Agora |
| --- | --- | --- | --- | --- |
| 96 Pêndulos, um de cada vez | Simples | 1.152 | 71% | 76% |
| 16 decks já começados, com uma ou duas famílias | Simples | 384 | 69% | 72% |
| Os 112 das duas linhas acima | Os que os jogadores enfrentam | 228 | 62% | 71% |
| Camarartista com Camaramágico, nas duas misturas testadas | Simples | 48 | 67% | 85% |
| Coleção do Pedro, 20 Pêndulos | Simples | 400 | 72% | 73% |

- Invocações-Pêndulo por duelo: de 1,4 para 2,4.
- Decks com carta sem função: de 7 em 112 para nenhum.
- **Decks sem Pêndulo:** 275 de 292 saíram idênticos. Os 17 que mudaram são de famílias que têm escala ou de cartas
  que citam uma delas, e foram de 64% para 67% (510 duelos por versão).
- **O alvo por época ainda não foi alcançado.** Contra esses mesmos decks do Arc-V, a montagem vence 79% com cartas do
  GX, 80% com as do 5D's, 73% com as do ZEXAL e 76% com as do Arc-V, com ou sem Pêndulo.

**O que experimentamos e não ficou:** 24, 26 ou 28 monstros venceram o mesmo que 30, então valeu a forma das listas de
torneio. Com pontos de busca também para as armadilhas, os decks de D/D e de Abyss Actor caíam de 67% para 52%.

## Mudança de 25/12/2026, força das cartas (GXP-374)

A força vinha de decks sorteados, que são mais fracos do que os que a montagem faz. Num deck já bom, algumas cartas
rendem mais do que a medida dizia, e outras, menos.

**O que fizemos.** Partimos dos decks da própria montagem, trocamos de 2 a 7 cartas de cada um por outras candidatas e
jogamos 104.609 duelos, em duas rodadas. A segunda partiu dos decks já corrigidos pela primeira. Uma regressão disse
quanto cada carta rende a mais ou a menos do que a força dela previa, e essa diferença entrou em
`forca_das_cartas.yml`: mudaram 1.941 das 8.408 cartas. A montagem não mudou.

- A correção vai no máximo a 2 pontos por carta. Sem esse limite, Fire King High Avatar Garunix subia de 2,5 para 7,2
  e entrava em 96 de 177 decks, quase todos de outras famílias.
- Magia e armadilha de `cartas_coringa.yml` recebem metade da correção, pelo mesmo motivo de sempre: o computador joga
  mal as que dependem do momento.
- Manticore of Darkness não sobe, porque quase todo duelo que o computador não consegue terminar tem essa carta.
- Só a primeira rodada não bastava: ela punha Onslaught of the Fire Kings, que invoca um monstro de FOGO, em decks sem
  nenhum. A segunda desfez isso.

**Antes e depois**, com cartas escolhidas sorteadas de novo, as mesmas mãos e os mesmos 40 personagens, dez de cada
época:

| Coleção e carta escolhida | Duelos por versão | Antes | Agora |
| --- | --- | --- | --- |
| Todas as cartas, um monstro de cada família | 4.248 | 79% | 84% |
| Todas as cartas, deck já começado | 2.304 | 73% | 77% |
| Todas as cartas, carta sorteada de cada tipo | 1.524 | 81% | 83% |
| Todas as cartas, monstro Pêndulo | 768 | 78% | 77% |
| 3.000 cartas, carta sorteada | 990 | 75% | 78% |
| 3.000 cartas, deck já começado | 744 | 65% | 72% |
| 1.300 cartas, carta sorteada | 990 | 58% | 57% |

Por época da carta escolhida, com todas as cartas:

| Época | Um monstro de cada família | Deck já começado |
| --- | --- | --- |
| GX | 79% → 86% | 72% → 77% |
| 5D's | 76% → 79% | 74% → 79% |
| ZEXAL | 82% → 86% | 74% → 78% |
| Arc-V | 80% → 84% | 74% → 75% |

- A margem é de 1,5 a 4 pontos por linha na primeira tabela. O Pêndulo e a coleção de 1.300 cartas ficaram iguais.
- Um terço das escolhidas da primeira linha já tinha dado decks para a correção. Só com as outras, em 2.916 duelos, o
  resultado é o mesmo: 79% antes e 84% agora.
- **Nenhuma família piorou de verdade.** As oito que mais caíram na primeira conta foram medidas de novo, com outros
  adversários e outras mãos, e subiram 2 pontos.
- **Carta sem função:** 35 de 1.078 decks, contra 54 antes. Nos decks com um monstro de cada família, que lemos um por
  um, é quase sempre o alarme falso descrito acima.
- **O que custou:** com um monstro de cada família, o deck leva em média 15,6 cartas da família, contra 16,7 antes.
- O alvo de as vitórias subirem de época em época saiu: o Pedro decidiu que basta ficarem perto de 85% em todas.

## Mudança de 26/12/2026, coleção de todo tamanho e deck começado (GXP-385)

O deck montado com uma coleção pequena vencia pouco: 49% com 600 cartas e 60% com 1.300, abertas em pacotes da loja.
Com as mesmas cartas, uma busca longa achava decks de 74% e 83%. Trocar só a regra de montar não rendia nada, e trocar
só a tabela de força rendia 13 pontos: **o erro estava na força das cartas**, medida só em decks com todas as cartas à
disposição.

**A força, aprendida de novo.** A cada volta, sorteamos coleções novas (todas as cartas, pacotes abertos como na loja,
cartas soltas de 600 a 3.000) e cartas escolhidas novas, ou decks já começados. A força de cada carta é sorteada dentro
da incerteza dela, a montagem faz o melhor deck com essas forças, ele duela, e uma regressão com todos os duelos
reajusta tudo. A carta que parecia forte por sorte cai na volta seguinte, e a que ninguém tinha testado ganha a vez. A
tabela é a média de duas aprendidas em separado, com 131 mil e 188 mil duelos, menos um desvio: entre duas cartas
parecidas, fica na frente a mais testada.

- Ordeal of a Traveler, Attraffic Control e Punch-in-the-Box valem metade do medido: elas rendem porque o computador
  erra o palpite ou não espera, e uma pessoa não.
- Magia e armadilha coringa continuam subindo até a metade do caminho para os pontos escritos à mão, mas não descem mais.

**A forma do deck sai da coleção** (`Decks::Shape`). Antes eram 22 monstros, 18 magias e armadilhas e um bônus fixo por
carta do arquétipo. Agora cada carta que afasta o deck da forma ideal custa mais do que a anterior. A coleção de 600
cartas põe perto de 26 monstros, porque a magia dela é fraca, e a completa, 23.

**O deck começado virava o plano errado.** Um deck só com Dark Hole, Monster Reborn e Mirror Force virava Traptrix, que
pede uma armadilha "Hole"; uma Swords of Revealing Light trazia três Weather Report, que a citam; e uma Trade-In enchia
o deck de monstros de nível 8. Agora a carta que serve em qualquer deck não diz o plano, a família vem do código da
engine e o que uma carta pede pelo tipo tem um tanto que basta.

**Cartas sem propósito.** A tabela nova dá valor a magias que fazem alguma coisa sozinhas e parecem erro num deck que não
é delas, como Dark Sanctuary sem Destiny Board. A magia que cita pelo nome uma carta só entra se ela, ou a família dela,
é do arquétipo do deck. No Extra Deck, os monstros do arquétipo e os que uma carta do deck invoca vão antes dos de fora.

**Antes e depois**, com cartas escolhidas e coleções que nenhuma das duas versões tinha visto, as mesmas mãos, os mesmos
40 personagens, 12 duelos por deck e o computador simples de 26/12 (GXP-386) dos dois lados:

| Situação | Antes | Agora |
| --- | --- | --- |
| 600 cartas em pacotes | 49% | 70% |
| 1.300 cartas em pacotes | 60% | 78% |
| 1.300 cartas soltas | 64% | 83% |
| deck começado, 1.300 cartas em pacotes | 59% | 76% |
| deck começado, coleção de um jogador antigo | 74% | 82% |
| uma carta de cada arquétipo, coleção de um jogador antigo | 81% | 84% |
| deck começado, todas as cartas | 79% | 83% |
| carta sorteada, todas as cartas | 88% | 91% |
| uma carta de cada arquétipo, todas as cartas | 87% | 89% |
| Pêndulo, todas as cartas | 82% | 81% |

A margem é de 2 a 4 pontos em cada linha, e de 6 no deck começado com 1.300 cartas.

**Era DM**, contra os 20 rivais dela e as quatro lendas, só com cartas do DM (o deck inicial do Yugi e pacotes):

| Situação | Antes | Agora |
| --- | --- | --- |
| 200 cartas | 81% | 87% |
| 400 cartas | 85% | 89% |
| 800 cartas | 88% | 93% |
| carta do DM, todas as cartas do jogo | 95% | 94% |
| deck do DM começado, todas as cartas do jogo | 90% | 89% |

As duas últimas são empate dentro da margem. O deck sai igual com a era DM fechada ou aberta.

- **Arquétipo:** com todas as cartas, os decks têm 16,9 cartas da família (eram 15,5), e os com menos de 8 caíram de 32
  para 12 em 177.
- **Carta sem função** (a conferência do GXP-370): 5 em 159 decks com 1.300 cartas (eram 7 em 157), 2 em 77 na coleção de
  um jogador (era 1) e 5 em 177 com todas as cartas (eram 2), como Trust Guardian, que só ajuda Sincro, num deck sem Sincro.
- **Perdeu:** o deck de fora do arquétipo usa menos o Extra Deck. Com todas as cartas, ele invoca em 55% dos duelos
  (eram 79%), porque o computador gasta dois monstros bons para invocar um Xyz comum.
- **O que falta para o teto:** a mesma busca longa, com a mesma quantidade de cartas da família, chega a 92% com todas as
  cartas, 88% com uma coleção de jogador, 83% com 1.300 e 74% com 600. Sem arquétipo nenhum, chega a 96%.

## Mudança de 26/12/2026, a escolhida com o que precisa e as cartas centrais (GXP-390)

**A escolhida saía sem o que o texto dela exige.** Em 120 cartas que pedem alguma coisa para funcionar, 19 saíam sem
isso. Agora são 4: três pedem uma carta proibida, como Pot of Greed, e a quarta, três cópias da mesma carta em campo.
Os casos:

- Os Earthbound Immortal e os Malefic se destroem sem magia de Campo ("If there is no face-up Field Spell"), e a montagem
  lia essa frase como um efeito qualquer.
- Armed Dragon LV10 e Malefic Rainbow Dragon perdiam o par na hora de melhorar o deck, porque o par é fraco sozinho. O
  que a escolhida exige agora entra primeiro e não sai mais.
- Reverse of Neos pede uma Fusão do Neos em campo, e Follow Wing, um Sincro. O deck leva o mais forte que a coleção
  consegue invocar, com os materiais dele.
- Entre as cartas que servem, fica de fora a que é de outro deck: a magia de Campo não é mais Dark Sanctuary.
- "Des Frogs", no plural, não era lido como Des Frog.
- Um deck de HERO com uma Vision Fusion só não completava com a Polymerization que o jogador tinha.
- Os Malebranche, que se destroem ao lado de monstros de fora da família, entravam como enchimento em decks dos outros.

**A carta sem família segue a do monstro que ela cita.** Um deck a partir da Spark Blaster levava o Sparkman e
guerreiros soltos, porque ela não tem família na engine. Agora ela conta como carta do arquétipo do Sparkman e monta um
deck de Elemental HERO; a Kaibaman monta um de Blue-Eyes, e a Sage's Stone, um de Dark Magician. Em 160 cartas assim,
isso custou 1 ponto com todas as cartas (90% para 89%) e 3 com uma coleção de jogador (86% para 83%), dentro da margem
de 2 e 3 pontos. É o preço de seguir o que o jogador escolheu.

**O deck do arquétipo não tinha as cartas que fazem ele andar.** Uma pesquisa com 384 listas da época mostrou que a
montagem levava 8 cópias das cartas centrais de cada arquétipo: um Blackwing sem Black Whirlwind nem Gale, um Ghostrick
sem Ghostrick Mansion. O `arquetipos.yml` guarda essas cartas. A central conta como carta do arquétipo, mesmo sem o nome
da família, e vale 0,7 ponto a mais. Com 1 ponto a mais entravam mais algumas, mas custava vitórias. Carta de outro
arquétipo que só aparecia na lista de um jogador ficou de fora.

**Antes e depois**, com cartas escolhidas e coleções que não foram usadas para decidir nada, as mesmas mãos, 12 duelos
por deck e o computador simples dos dois lados:

| Situação | Antes | Agora |
| --- | --- | --- |
| uma carta de cada arquétipo, todas as cartas | 89% | 89% |
| uma carta de cada arquétipo, coleção de um jogador antigo | 84% | 85% |
| uma carta de cada arquétipo, 1.300 cartas em pacotes | 78% | 77% |
| uma carta de cada arquétipo, 600 cartas em pacotes | 70% | 70% |
| uma carta de cada arquétipo, 1.300 cartas soltas | 83% | 83% |
| carta sorteada, todas as cartas | 91% | 92% |
| deck começado, todas as cartas | 83% | 83% |
| deck começado, coleção de um jogador antigo | 82% | 82% |
| deck começado, 1.300 cartas em pacotes | 76% | 74% |
| Pêndulo, todas as cartas | 81% | 80% |
| DM, 200 / 400 / 800 cartas | 87 / 89 / 93% | 87 / 88 / 93% |
| DM, todas as cartas do jogo | 94% | 95% |
| deck do DM começado, todas as cartas do jogo | 89% | 88% |

Todas as linhas são empate dentro da margem, de 1 a 4 pontos. O ganho está no deck: com todas as cartas, as centrais do
arquétipo passaram de 8 para 11,3 cópias; na coleção de um jogador, de 4,4 para 6,2; com 1.300 cartas, de 3,6 para 4,
porque poucas estão nela. Deck com carta sem função continua raro: 5 em 177 com todas as cartas e 3 em 77 na coleção de
um jogador.

## Mudança de 26/12/2026, a carta perdida no deck começado (GXP-393)

Olhando os decks que mais perdiam em "Completar sozinho", apareceram três defeitos:

- **Uma carta perdida mandava no deck inteiro.** Com cartas sem ligação entre si, bastava uma Needle Worm entre nove cartas
  para o deck virar de Worm. O plano era medido contra a carta mais ligada, por menor que fosse a ligação. Agora, o que é
  menos de um oitavo das cartas não diz o plano, e o deck é completado com as mais fortes que combinam.
- **Instant Fusion contava como arquétipo**, porque a engine tem um código para "Fusion". Ela puxava cartas que só citam
  a Polymerization.
- **A terceira cópia da magia de Campo** ficava parada na mão, porque só uma fica em campo. O limite agora é de duas, a
  não ser que a escolhida exija mais. A Neo Space Pathfinder, que busca essa magia, saiu das centrais do Neos.

Medido com o computador simples dos dois lados, só nos decks que mudam:

| O que muda | Decks | Diferença |
| --- | --- | --- |
| deck começado (701, em três grupos de coleções) | 44 | +4,3 ±3,0 pontos |
| a partir de uma carta (730, em cartas nunca usadas para decidir) | 34 | +0,3 ±2,4 pontos |

Um corte maior, de um quarto das cartas, foi testado e recusado: um deck do DM com três Toon Table of Contents trocava
as Mirror Force por Toon World e caía de 75% para 30%.

**A força aprendida de novo não vence mais.** Com mais 200 mil duelos, só com os computadores novos, a tabela nova
empatou com a atual em 13 situações, no DM também (+0,1 ±0,8 ponto em 11 mil duelos). A atual ficou.

**O que falta para o melhor deck possível.** Uma busca procurou, para cada caso, o deck que mais vence com aquela coleção.
Nas mesmas mãos, com 600 e com 1.300 cartas a montagem empata com ele. Com todas as cartas ele vence 3,5 pontos a mais
(±2,0), e na coleção de um jogador, 3,1 (±3,3): é o preço de levar três cartas a mais do arquétipo, que é o que o jogador
pediu.

## Consequências

- Montar custa em média 0,5 s com uma coleção de 3.000 cartas e 0,9 s com as 8.408. Era 0,7 e 1,5 s até o GXP-417, que passou a ler
  os materiais de cada carta do Extra Deck uma vez só por montagem (224 decks conferidos iguais). Há limite de 20 montagens por minuto
  por IP.
- Carta de época nova numa coleção quase toda antiga vence só um terço dos duelos: os personagens da época
  dela são mais fortes que as cartas em volta.
- O computador não joga como uma pessoa. Um deck de sequência longa pode ser melhor na mão de um
  jogador do que a medida mostra, e o de monstros fortes, pior.
- Carta ou personagem novo entra na conta sozinho. Quando saírem cartas novas, rode
  `bin/rails dados:decks_prontos` para atualizar os decks da Konami.
