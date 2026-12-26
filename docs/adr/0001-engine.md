# ADR 0001: engine de duelo

- **Data:** 06/11/2026
- **Situação:** aceita (GXP-2). Cache e números da Vercel no GXP-3; Tag e Destiny Draw no
  GXP-4; regra do Destiny Draw revista no GXP-20 (07/11/2026).

## Contexto

As regras do duelo (MR1, cadeias, Fusão, Ritual, Sincro, Tag) e os efeitos de milhares
de cartas não cabem num projeto pessoal se forem escritos do zero. Precisamos de uma engine
madura, que rode no servidor (o servidor é a autoridade do duelo) e que dê para chamar a
partir do Rails.

## Decisão

1. **Engine:** `ygopro-core` do edo9300 (a usada pelo EDOPro/Project Ignis), AGPL-3.0, com os
   scripts de carta do **CardScripts** (Project Ignis, AGPL-3.0). É o mesmo ecossistema que já
   tem as versões pré-errata e as cartas do anime.
2. **Como entra no projeto:** três submódulos fixados num commit, em `backend/vendor/engine/`:
   `ygopro-core` (com a Lua como submódulo dele), `CardScripts` e `BabelCDB`. O commit de cada um
   é o que `git submodule status` mostra. Atualizar é sempre um PR à parte (o Dependabot abre um por mês), que só entra com os
   testes de contrato passando.
3. **BabelCDB sem licença:** o repositório do BabelCDB não declara licença, então os dados
   ficam com todos os direitos reservados ao autor. Por isso ele entra **só como submódulo**:
   o nosso repositório guarda o endereço e o commit, não os dados. Os arquivos `.cdb` só são
   copiados para a imagem do container na Vercel, que não é distribuída. Decisão do Pedro em
   06/11/2026. Os textos e nomes que o jogador vê (F1) virão de fontes com licença clara
   (Yugipedia, CC BY-SA, com crédito).
4. **Chamada:** a engine é compilada como biblioteca compartilhada (`bin/build-engine`, com
   meson e ninja) e o Ruby chama via **FFI** (`app/services/duel/native.rb`). Nada de
   processo separado nem de worker.
5. **Regras:** `DUEL_MODE_MR1` (853760). Os números que o Ruby usa (modo, locais, mensagens,
   as 21 perguntas) são conferidos contra o header fixado pelo teste
   `test/services/duel/constants_test.rb`.
6. **Embaralhamento:** a engine **não** embaralha os decks no começo do duelo (quem hospeda
   embaralha antes de adicionar as cartas, como o EDOPro faz). Então quem cria a partida
   embaralha e **guarda a ordem**. O replay não depende de nenhum algoritmo de embaralhar.
7. **Estado = semente + decks na ordem + respostas.** Refazer o duelo com isso dá exatamente
   as mesmas mensagens (conferido em teste).
8. **Pergunta de cadeia sem opção:** num duelo, a maior parte das respostas é "não encadear"
   numa janela sem carta para ativar. O servidor responde essas sozinho (e registra a
   resposta), em vez de perguntar ao jogador.
9. **Cache das engines (GXP-3):** cada ação monta uma `Duel::Session` com os dados do banco.
   A engine viva do duelo fica num cache LRU da instância (`Duel::EngineCache`, 32 duelos,
   uns 2 MB cada). A chave é o id do duelo mais um hash (SHA-256) das respostas: qualquer
   diferença com o banco (outra instância avançou o duelo, transação desfeita) faz o duelo
   ser refeito pelo replay, com o mesmo resultado. A engine sai do cache enquanto está em
   uso, então duas requisições nunca mexem nela ao mesmo tempo. O duelo que acabou também
   fica, porque a estatística e a mesa final saem dele (GXP-411). Refazer costuma ser barato:
   um duelo inteiro de 1.469 respostas (70 turnos, decks sorteados do catálogo) é refeito em
   uns 50 ms (medido no GXP-64), mas uma mesa cheia de cartas que procuram material passa de 2 s.
10. **Resposta recusada:** quando a engine recusa uma resposta (`MSG_RETRY`), o duelo fica
    na mesma pergunta, igualzinho (conferido em teste: o resto do duelo não muda). A
    resposta não entra no histórico e a `Duel::Session` avisa com `InvalidResponse`.
11. **Tag (GXP-4):** a engine tem times nativos. Os decks vão na **ordem dos turnos**:
    `[A, B]` no 1x1 e `[A1, B1, A2, B2]` no Tag (posições pares são do time 0, que começa).
    A engine troca o duelista do lado no começo de cada turno, menos no turno 1; por isso o
    primeiro a jogar pelo time 1 entra como duelista 1 (`Duel::Engine#duelist_index`). Campo,
    cemitério, banidas e PV são do lado (o PV inicial é o `starting_lp`: 8000, confirmado
    pelo Pedro); mão, deck e Extra Deck são de cada duelista. A mão inicial de quem não está
    na vez é comprada sem mensagem: o servidor sabe quais são (as 5 do topo do deck dele) e
    a `MSG_TAG_SWAP` mostra a mão na troca. Isso importa para a visão de cada jogador
    (decisão 7 do escopo: o parceiro vê a mão do companheiro).
12. **Destiny Draw (GXP-4; regra revista no GXP-20):** script de regra nosso,
    `app/services/duel/destiny_draw.lua` (baseado no `c511004000.lua` do Project Ignis),
    **ligado por padrão**; `destiny_draw: false` desliga, por duelo, nunca no meio. A regra é
    a do jogo de referência, que mantém o sistema do jogo anterior da série (Yugipedia:
    "Destiny Draw (rule)" e as páginas dos dois jogos):
    - o lado está em apuros com PV até 4000, o oponente controlando monstro e nenhum monstro
      do lado com ATK maior que o do monstro mais forte do oponente;
    - se a situação não virou até a segunda Fase de Compra, o duelista da vez pode usar: no
      lugar da compra normal, compra uma das cartas Destiny que marcou, sorteada. Aqui ela
      vai para o topo do deck no começo da Fase de Compra (`EVENT_PREDRAW`), antes da compra.
      Recusar não gasta: a pergunta volta enquanto a situação não virar;
    - uma vez por duelo para cada lado, inclusive no Tag. No Tag, as Fases de Compra contam
      por lado (o PV e o campo são da dupla).

    As fontes divergem num detalhe: a página da regra fala em PV "abaixo de 4000"; a do jogo
    anterior, em "4000 ou menos". Ficou "até 4000", que é a descrição específica do sistema.
    As cartas Destiny são os códigos que cada duelista marcou (`destiny:` no deck); no Tag, o
    duelista da vez sai da contagem de turnos do lado. A pergunta é um `SELECT_YESNO` com a
    descrição `aux.Stringid(511004000, 0)` (`Duel::Engine::DESTINY_DRAW_QUESTION`); a resposta
    fica no histórico e o sorteio usa o gerador da engine, então o replay sai igual
    (conferido em teste). Confirmado pelo Pedro em 07/11/2026: regra do jogo de referência,
    ligado por padrão e PV da dupla no Tag de 8000, configurável.
13. **Procura de grupos (GXP-341, 22/12/2026):** para saber se um efeito que pede várias cartas
    pode ser ativado, os scripts testam as cartas em todas as **ordens** (`SelectUnselectGroup` do
    `utility.lua`). A Deskbot Base pede 9 nomes diferentes: com 8 nomes no Cemitério são milhões de
    ordens, e um passo da engine levava segundos. O nosso `app/services/duel/group_search.lua`, carregado
    logo depois do `utility.lua`, faz a mesma procura lembrando os grupos já testados, nega na hora quando
    faltam nomes diferentes e desiste depois de 20 mil tentativas (aí o efeito não aparece). O duelo que
    levava 17 s leva 0,06 s. Conferido contra o original em 20.579 procuras e 3.804 listas de opções,
    em duelos com 230 cartas que usam a função: nenhuma diferença. Os scripts das cartas não mudam.
14. **Um passo demorado não segura o servidor (GXP-341):** a chamada `OCG_DuelProcess` libera a trava do
    Ruby (`blocking: true` no FFI), e os outros pedidos andam enquanto a engine pensa. Cada duelo tem a
    sua engine, que sai do cache enquanto está em uso, e os leitores de carta e de script já têm trava
    própria. O tempo das ações não mudou.
15. **Voltar a mesa no ensaio (GXP-365, 24/12/2026):** o computador ensaia o turno várias vezes a partir
    do mesmo ponto (ADR 0027), e a engine não sabe voltar atrás. Antes, cada ensaio refazia o duelo
    inteiro. Agora a biblioteca é ligada com o nosso `ext/engine/arena.cpp`, que troca o `malloc` e o
    `new` só dentro dela: enquanto uma `Duel::Arena` está aberta na thread, tudo o que o duelo guarda
    fica num bloco só. Guardar a mesa é copiar esse bloco (uns 3 MB, 1,6 ms) e voltar é copiar de volta
    (0,3 ms). Fora da arena a memória é a de sempre, e os fontes da engine não mudam: os submódulos
    continuam no mesmo commit. Cinco duelos com os dois lados ensaiando foram de 56,5 s para 9,5 s de
    processador, com os mesmos vencedores nos mesmos turnos.
16. **Consertos nos scripts das cartas (GXP-371, 25/12/2026):** alguns scripts do Project Ignis procuram uma
    carta na hora de resolver e quebram se ela saiu em resposta (a Performapal Monkeyboard, quando a Reload
    troca a mão). O duelo não trava: a engine larga o efeito e segue. Mas os robôs da noite acusam o erro. O
    conserto fica no nosso `app/services/duel/script_fixes.yml`: antes de qual trecho entra a linha que para o
    efeito. O `Duel::ScriptLibrary` aplica na leitura, e o submódulo continua como veio. Um teste confere que o
    trecho aparece uma vez só: se uma atualização dos scripts mudar a carta, ele falha e o conserto é revisto.
    As cartas saíram de uma leitura dos 7.765 scripts do jogo atrás do mesmo descuido, e cada uma foi repetida
    num duelo montado. Outros 5.755 duelos sorteados não mostraram nenhum erro de script.
    Em 26/12 cada uma das 8.408 cartas foi posta em jogo três vezes, com cartas da família dela e respostas que
    atrapalham: sobraram três com erro (Double Spell, Attribute Bomb e Doble Passe), consertadas do mesmo jeito
    (GXP-416). A Zone Eater só errava no ensaio dos robôs, quando a carta virada do oponente vira uma desconhecida.
17. **Efeito que acaba e leva outro junto (GXP-372, 25/12/2026):** no fim do turno a engine percorre a lista dos
    efeitos que acabam ali. Quando a saída de um tirava outro da mesma lista, e o outro era o próximo, ela lia
    memória já solta e o processo inteiro caía, com todos os duelos. Acontecia com a Invocação-Pêndulo a mais da
    Zefraath, conforme a posição das cartas na memória. O nosso `ext/engine/effect_reset.cpp` troca só esse
    percurso, na ligação da biblioteca, como a arena faz com o `malloc`: anda por uma cópia da lista e pula quem
    já saiu. O submódulo continua no mesmo commit.

## Números do GXP-3 (07/11/2026)

O `/up/engine` refaz pela `Duel::Session` o duelo gravado dos bots (403 respostas, 20
turnos) em dois passos, que são as duas situações de uma ação no servidor:

- **ação fria:** o duelo não está no cache; refaz as 401 primeiras respostas do zero e
  aplica a 402ª;
- **ação quente:** a engine ficou no cache; aplica a última resposta, que termina o duelo
  (inclui liberar a engine, cerca de 1,3 ms). No meio do duelo, uma ação quente leva uns
  0,3 ms, quase tudo para calcular o hash das respostas.

Localmente (2 vCPU, modo produção, `bin/rails "duel:benchmark[200]"`):

| Tempo (ms) | 1ª chamada | p50 | p95 | máximo |
| --- | --- | --- | --- | --- |
| Ação fria | 81,4 | 22,6 | 32,7 | 81,4 |
| Ação quente | 2,3 | 1,5 | 2,4 | 3,1 |

A 1ª chamada do processo inclui ler do disco as cartas e os scripts do duelo (o catálogo é
lido sob demanda; ler tudo de uma vez custava cerca de 310 ms na Vercel).

Na Vercel (iad1), com o workflow *Medição da engine* (50 chamadas seguidas):

| Tempo (ms) | 1ª chamada | p50 | p95 | máximo |
| --- | --- | --- | --- | --- |
| Ação fria (duelo refeito do zero), no app | 26,3 | 31,5 | **42,3** | 54,3 |
| Ação quente (engine no cache), no app | 1,6 | 2,6 | 3,9 | 4,6 |
| Requisição inteira ao `/up/engine`, vista do GitHub | 105,1 | 110,6 | 156,9 | 183,6 |
| Só rede, Vercel e Rails (`/up`), vista do GitHub | 84,8 | 77,9 | 143,0 | 153,2 |

Antes do cache, o `/up/engine` refazia o duelo inteiro (403 respostas) do zero: p50 34,1 ms
e p95 46,1 ms no app. Na CI, num container recém-criado, a primeira chamada deu 46,9 ms
(fria) e 0,84 ms (quente).

Mesmo o pior caso (duelo fora do cache) fica bem abaixo da meta de 300 ms no p95: o plano
B (VM própria) não é necessário. A maior parte da requisição é rede, Vercel e Rails (o
`/up`, sem engine, já leva p50 78 ms visto do GitHub); a região das funções (hoje iad1) e a
do banco ficam para o ADR de hospedagem (GXP-8).

## Cuidados no código

O que os comentários do `app/services/duel` explicavam e não cabe num nome (GXP-188; ADR 0021):

- **Formatos.** Cada leitura segue o código da versão fixada da engine: as perguntas e as
  respostas, o `playerop.cpp`; os eventos, o `operations.cpp` e o `processor.cpp`; a mesa, o
  `ocgapi.cpp` e o `card.cpp`; o FFI, o `ocgapi.h` e o `ocgapi_types.h`. As constantes
  (`MSG_*`, `LOCATION_*`, `POS_*`, `TYPE_*`, `QUERY_*`) são as do `ocgapi_constants.h`, e o
  `constants_test.rb` confere cada uma.
- **Callbacks** (`Duel::Engine`): criados uma vez por processo e guardados em constantes, para o
  GC não recolher. Nenhuma exceção pode sair deles: ela atravessaria o C++ da engine.
- **Buffer das consultas:** a engine devolve um ponteiro para um buffer dela, que a consulta
  seguinte reaproveita. A cópia é feita na hora.
- **Threads:** uma conexão SQLite não pode ser usada por duas threads ao mesmo tempo (Puma), e
  o `Duel::CardDatabase` usa um mutex. A lista de setcodes de cada carta fica guardada porque a
  engine a lê depois que o callback termina.
- **Leitura sob demanda:** cartas e scripts são lidos na primeira vez que a engine pede e ficam
  em memória (ler as 20 mil cartas de uma vez custava uns 300 ms no primeiro duelo de cada
  instância). O `File.basename` do `Duel::ScriptLibrary` impede um nome como `../x.lua` de sair
  da pasta dos scripts.
- **Destiny Draw:** o limite de PV e as cartas de cada duelista entram no Lua da regra pelo
  `Integer()`, para só entrar número.
- **Tag:** a engine troca o duelista do lado no começo de cada turno, menos no primeiro. Por
  isso os decks vão na ordem [A1, B1, A2, B2] e quem começa pelo time 1 é o duelista 1.
- **Cache:** a engine sai do cache enquanto atende um pedido (`take`) e volta no fim (`put`),
  então dois pedidos nunca mexem na mesma; fechar fica fora do mutex. A versão é um hash das
  respostas com o tamanho de cada uma na frente (`["ab", "c"]` e `["a", "bc"]` dão hashes
  diferentes). Se algo falha no meio de uma resposta, a engine não volta para o cache, e a
  próxima ação refaz o duelo.
- **Fim:** a engine às vezes segue processando depois do `MSG_WIN`; para o jogo, o duelo acaba
  ali.
- **Números que a engine manda de outro jeito:** o PV é guardado com sinal e enviado sem (lido
  sem sinal, um dano maior que o PV virava 4294967096; GXP-78), então a leitura é com sinal e
  para no zero. Os bits de tipo do Rush passam de 2^53, e o navegador perderia os de baixo: só
  vão os oficiais (`RACE_ALL`). No `flag` do `select_place`, bit ligado é zona que **não**
  vale, e as do outro lado ficam 16 bits acima. Na posição de magia e armadilha, a engine liga
  os bits de ataque e de defesa juntos: para a mesa, elas nunca estão em defesa.
- **Descrições:** a de uma opção é `(código da carta << 20) | número do texto`
  (`aux.Stringid`); sem carta, é um texto do próprio jogo.

## Consequências

- A imagem do container cresce cerca de 52 MB (scripts 39 MB, `.cdb` 10 MB, biblioteca 3 MB).
- **Só os scripts do pool (GXP-21, 07/11/2026):** o `bin/prune-scripts` roda no build da
  imagem e deixa a raiz do `CardScripts`, o script de cada carta do pool (pelo código da
  engine, `cobertura.yml`), as cartas do duelo do `/up/engine` e todo script citado por
  número num script que ficou (`LoadCardScript`, tokens). Ficam 3.693 dos 19.138 scripts de
  carta: `official` de 30 MB para 5,4 MB e `unofficial` de 9,8 MB para 0,2 MB (tamanho dos
  arquivos). Na CI, a imagem foi de 294 MB para 261 MB, e a ação fria do `/up/engine` no
  container, de 39,4 ms para 26,3 ms (uma medida de cada; varia entre execuções). O
  `bin/rails engine:conferir` (na CI, dentro do container) carrega as 3.484 cartas do pool na
  engine e falha se alguma não tem script ou dá erro. O `.cdb` continua inteiro: são 12 MB, e
  uma carta citada por um efeito precisa dos dados dela.
- A CI e quem desenvolve precisam de g++, meson e ninja para compilar a engine (cerca de
  40 s; o `bin/setup` já chama o `bin/build-engine`).
- O `/up/engine` refaz em produção, pelo replay, um duelo inteiro gravado: prova que a
  biblioteca, os scripts e os dados das cartas estão na imagem e que o replay continua
  dando o mesmo resultado.

## Alternativas descartadas

- **Escrever as regras do zero:** inviável no tamanho do projeto.
- **`ygopro-core` original (Fluorohydride, MIT):** sem a coleção de scripts pré-errata e de
  anime do Project Ignis.
- **Engine num processo separado (servidor próprio):** precisaria de uma máquina sempre
  ligada; com FFI tudo roda no container da Vercel.
