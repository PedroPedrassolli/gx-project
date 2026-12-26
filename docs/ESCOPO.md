# Duel Project: especificação (versão pública)

> Repo `duel-project` (público, AGPL-3.0) · Jira `GXP` · Slack `#duel-project` · Rails 8 API + React.
> Objetivo: as cartas, as regras e a economia de um jogo portátil de 2008 (aqui chamado de
> **jogo de referência**), com duelos online entre amigos e contra personagens do anime
> controlados pelo computador, e melhorias pontuais.
>
> **Mudanças de 20/11/2026 (pedido do Pedro):** é um projeto pequeno, para jogar com a família
> e os amigos. Saíram o duelo em dupla (Tag) e a fila automática: com poucos jogadores, quase
> nunca achariam alguém. No lugar, entram os duelos contra personagens (seção 3.10). O DP e o
> nível ficaram bem mais fáceis (seção 3.5), e o duelo passa a ser jogado com modais, sem
> perguntas embaixo da mesa (seção 4).
>
> **Mudança de 22/11/2026 (pedido do Pedro):** saiu a partida melhor de 3 (Match) e, com ela,
> o Side Deck: quem quiser joga a revanche. O deck tem só Main e Extra. A F6 virou o front
> novo, que vem antes do social e do acabamento (F7).

---

## 1. Como o jogo de referência funciona

### 1.1 Visão geral
- Saiu para PSP em 2008. Classificação PEGI 7 / CERO A.
- **3.501 cartas.** O pool vai até *Crossroads of Chaos*, inclui os dois primeiros sets de Duel Terminal e os Starter/Structure Decks anteriores a jul/2008. Tem Monstros Sincro e cartas originais do anime.
- Regras: **Master Rule (MR1)** do OCG. A banlist dele era uma versão alterada da lista de março de 2008; a nossa é a oficial do OCG de 1º de janeiro de 2017 (GXP-360; ADR 0029), e cada carta permite pelo menos as cópias que o personagem que mais a usa tem no deck, para os decks dos personagens servirem de receita.
- Tipos de duelo: **Single, Tag e Match.** Existe duelo em rede local (com bônus próprio) e, segundo guias, troca de cartas entre jogadores.
- Fora do duelo: história com parceiros, minigames, galeria, reconhecimento de UMD, cartas e receitas por DLC. **Nada disso entra no Duel Project**, exceto o que está na seção 2.

### 1.2 Sistemas
- **DP (Duel Points):** no fim de cada duelo o jogo soma **83 bônus** (Anexo A). Alguns valores:
  - derrota 10, empate 50;
  - turnos: 2 DP/turno se vencer, 1 se não;
  - vitória em Tag 50, vitória em rede 50, vitória em Match 50;
  - subir de nível 400;
  - bônus de estilo: LP baixo, vencer com exatamente 5.730 LP (573 DP), cadeias, ATK e dano máximos;
  - bônus por invocar ou usar certas cartas.
- **Nível do jogador:** dá 2 DP × nível em todo duelo e libera pacotes. **A regra de subida de nível não foi encontrada** (levantar na F0).
- **Desafios:** 104 conquistas (dano, destruição, invocações, magias e armadilhas, formas de vitória, cartas específicas, restrições de deck). Cada desafio concluído soma +2 DP em **todo** duelo.
- **Loja:**
  - pacotes de **5 cartas**, pagos em DP (o mais barato custa 50; a maioria custa 100);
  - disponibilidade de cada pacote: desde o início; num **dia fixo da semana** (que passa a ser todo dia a partir de certo nível); por **% da coleção de outro pacote**; por código secreto digitado na loja; por reconhecimento de UMD ou nota de prova.
- **Conversor de cartas:** o jogador insere de 10 a 99 cartas e recebe 1 carta aleatória do grupo que corresponde à quantidade.
- **Destiny Draw:**
  - no Deck Edit, o jogador marca cartas como *Destiny*;
  - ao usar, uma Destiny do Main Deck é sorteada e vai para o topo do deck;
  - só **uma vez por duelo por lado**, inclusive em Tag;
  - aparece quando o lado está em apuros (PV até 4000, o oponente com monstro e nenhum monstro do lado mais forte que o mais forte dele) e a situação não vira até a segunda Fase de Compra; substitui a compra normal;
  - liga e desliga nas configurações; vem ligado.
- **Deck:** Main Deck de 40 a 60 cartas, Extra Deck (Fusão/Sincro) de até 15, até 3 cópias, sujeito à banlist.
- **Tag Duel:**
  - a dupla divide 5 zonas de monstro, 5 de magia/armadilha, o cemitério, as banidas e a zona de campo;
  - Main Deck, Extra Deck e mão trocam conforme quem é o jogador da vez;
  - o LP é da dupla: 8000, configurável;
  - ordem dos turnos: A1 → B1 → A2 → B2.

### 1.3 Telas (referência)
- **Loja:** prateleira de pacotes com preço e destaque de "novo". A abertura revela carta por carta, com efeito visual por raridade.
- **Deck Edit:** baú e deck lado a lado, painel grande de detalhe da carta, filtros e ordenação, ícones de banlist, marcação de Destiny e receitas de deck.
- **Duelo:** campo em perspectiva, mão embaixo, painel de detalhe, LP dos dois lados, indicador de fase, perguntas de cadeia ("Ativar X?") e animações especiais de algumas cartas.
- **Resultado:** lista de bônus linha a linha, total de DP, subida de nível e desafios concluídos.
- **Coleção:** % completo no total e por pacote.
- **Conversor e configurações** (Destiny Draw, animações, velocidade).

---

## 2. O que muda no Duel Project

| Jogo de referência | Duel Project |
| --- | --- |
| História, parceiros NPC, minigames, galeria | **Removido.** Duelos online e contra personagens (3.10) |
| Duelo em rede local | Salas públicas ou privadas (código de 6 caracteres) |
| Duelo contra os personagens da história | Personagens do anime com os decks deles, numa ordem para liberar (3.10) |
| Tag Duel (dupla) | **Removido** em 20/11/2026: poucos jogadores |
| Match (melhor de 3) com Side Deck | **Removido** em 22/11/2026: cada partida é um duelo, e quem quiser joga a revanche |
| Calendário do jogo (dia da semana) | Dia da semana real, no fuso America/Sao_Paulo |
| Pacotes por UMD/nota de prova | Liberados por **desafios** equivalentes (mapeamento na F0) |
| Reconhecimento de UMD (ler o disco de outro jogo da série) | Um **código secreto por disco** (GXP-233): 10.000 DP, as cartas daquele disco e o pacote dele |
| Códigos secretos na loja | Mantidos (botão "Código secreto" no topo da loja) |
| Cartas de DLC | Entram nos pacotes ou no conversor, conforme a lista do jogo |
| Bônus de história concluída | Removido |
| Bônus de duelista (90 × nível do deck do NPC) | 90 × faixa de nível do oponente (1–10) |
| Bônus de vitória em rede | Vale em todo duelo (todo duelo é online) |
| Economia sem limite | Mesmos valores + anti-farm por cima (seção 3.5) |
| Destiny Draw nas configurações | Opção da sala; contra personagens, ligado |
| Interface, músicas e animações do jogo | **Interface original**, sons livres (CC0), animações 2D simples |

---

## 3. Regras de produto

### 3.1 Contas
- Cadastro aberto com **idade mínima de 13 anos**. A data de nascimento é pedida só para checar a idade, e é guardada só a faixa.
- Verificação de e-mail, recuperação de senha, exclusão da conta e exportação dos dados (LGPD).
- Perfil (só o próprio jogador vê; ADR 0018): apelido único com filtro de palavrões, avatar de uma lista fixa (as três cores dos dormitórios e as cartas-símbolo dos personagens vencidos), nível com a barra até o próximo, DP, estatísticas que não somem com o replay (contra jogadores e personagens, sequência, desistências), progresso e extrato de DP.
- Amigos, bloqueio e denúncia.
- Uma partida ativa por conta.

### 3.2 Cartas e coleção
- O pool é exatamente o do jogo de referência, com cartas originais do anime e Sincro (sem Sincro Sombrio).
- O texto de cada carta é o da época (pré-errata) quando existir. Em português, vale a tradução oficial; sem ela, a nossa, com o aviso de que não é oficial (ADR 0014). A interface é em português.
- Imagens: YGOPRODeck, baixadas uma vez e hospedadas por nós, em WebP com 3 tamanhos. Toda carta tem imagem (GXP-142): a carta pré-errata usa a melhor impressão em inglês que diz o mesmo que o texto da época, e a do anime usa a impressão de mesmo nome, se houver, a carta em HD de um artista do DeviantArt (GXP-347) ou a carta montada que o YGOPRODeck tem (GXP-340). A tela do jogo de referência não é mais usada; a descrição na tela é sempre a do efeito que roda. Enquanto a imagem chega, ou se o pedido falha, aparece o verso da carta, nunca um quadro vazio. O verso é a imagem real do verso das cartas, baixada uma vez da Yugipedia e hospedada junto com as imagens, em WebP com 3 tamanhos (GXP-276).
- Coleção: quantidade por carta, % total e por pacote (essa % é condição de desbloqueio na loja). "Por pacote" (GXP-362, 24/12/2026, a pedido do Pedro) é uma estante com a capa de cada pacote, quantas cartas faltam, busca, abas de época e ordem; começa pelo mais perto de completar, com os completos no fim.
- Conta nova recebe o **deck inicial do jogo de referência**. Com a era DM aberta, recebe o do DM, e cada época tem o seu, entregue uma vez por conta (GXP-376).

### 3.3 Deck Edit
- Vários decks por conta, cada um com nome, Main (40–60) e Extra (0–15). Sem Side Deck desde 22/11/2026. Até 3 cópias somando os dois, respeitando a banlist e a coleção.
- Filtros: nome, tipo de carta, atributo, tipo de monstro, nível, faixa de ATK/DEF, pacote, só as novas, só as que o jogador tem. Ordenação por nome, ATK, DEF, nível, tipo e data de obtenção.
- Marcar cartas como **Destiny** (quantas quiser).
- Validação ao vivo no front e definitiva no backend. Importar e exportar em texto e no formato `.ydk`.
- No desktop, arrastar e soltar; no celular, toque com menu.
- **Deck automático** (GXP-352, 23/12/2026, a pedido do Pedro; ADR 0028): em Decks, "Montar deck automático" pede uma carta da coleção e monta 40 cartas em volta dela, mais o Extra que der para invocar, só com cartas que o jogador tem. Segue o arquétipo da carta escolhida, ou o que a maioria das cartas de um deck começado diz (uma carta perdida não manda no deck, GXP-393), e procura a combinação mais forte dentro dele: monstro de fora entra quando falta carta do plano, ou no lugar da mais fraca dele (GXP-368 e GXP-385). A força das cartas foi aprendida em coleções de todo tamanho, e a quantidade de monstros, magias e armadilhas sai do que a coleção tem (GXP-385). Carta que depende de outra só entra com ela, e o Extra Deck e as cartas de qualquer época entram na conta (GXP-370). A escolhida leva sempre o que o texto dela exige, quando a coleção tem, e o deck de um arquétipo começa pelas cartas centrais dele (GXP-390). O deck de Pêndulo tem plano próprio: as duas pontas da escala, quem busca a escala, monstros que cabem entre elas e as duas famílias quando o jogador escolhe as duas (GXP-373). Mostra o deck antes de criar e avisa o que falta, quando poucas cartas combinam e quando o deck saiu fraco. No editor, "Completar sozinho" faz o mesmo com um deck começado, sem tirar nada, e dá para desfazer.

### 3.4 Loja, pacotes e conversor
- Pacotes, preço, conteúdo, raridade por carta e regra de disponibilidade **iguais ao jogo de referência** (dados levantados na F0).
- Regras de disponibilidade suportadas: sempre; dia da semana, com nível que libera todos os dias; nível mínimo; % de outro pacote; % de todas as cartas; código secreto; desafio concluído; qualquer uma de várias regras. Pacote bloqueado aparece com a dica de como liberar. A regra de cada pacote está em `backend/db/seeds/jogo/disponibilidade.yml` (ADR 0006).
- Compra de 1 ou 10 pacotes, abertos um por vez. Na de 10, "Ver tudo" pula as aberturas e mostra todas as cartas numa lista, as novas primeiro e depois por raridade, com quantas vieram; dali dá para voltar a qualquer pacote (GXP-151). O sorteio é feito no servidor, com semente registrada, e cada abertura fica guardada. Toda a compra roda numa transação, com chave de idempotência.
- Probabilidade por raridade: o jogo de referência não informa (Anexo B). Cada carta do pacote sorteia primeiro a raridade, com os pesos comum 75, rara 18, super rara 5 e ultra rara 2 (padrão, no admin), só entre as raridades que o pacote tem, e depois uma carta dessa raridade, em que a carta que o jogador ainda não tem pesa 3 e a que ele já tem pesa 1 (GXP-211, 06/12/2026; a que sai conta como dele no resto da compra). A última carta do pacote é a de raridade aumentada: sai rara ou melhor (ADR 0005). Ultra rara garantida (GXP-212, 06/12/2026, inspirada no Hearthstone, no Genshin e no Master Duel): a partir do 12º pacote do mesmo tipo sem ultra rara, a chance da última carta sair ultra rara sobe a cada pacote, e no 20º ela é garantida; o contador zera quando sai uma, vem do histórico de aberturas e a loja mostra quanto falta.
- **Códigos secretos** (GXP-89; prêmios no GXP-233, 14/12/2026, a pedido do Pedro): ficam em `backend/db/seeds/codigos.yml`, cada um com os pacotes que libera e, se tiver, um prêmio pago uma vez por conta. Além do código Konami (*Midday Constellation*), dois códigos fazem o papel do reconhecimento de UMD: o do disco do primeiro jogo da série dá 10.000 DP, Slifer, o Dragão Celeste e O Dragão Alado de Rá e libera *Crush On You*; o do segundo dá 10.000 DP e Obelisco, o Atormentador e libera *Champion's Pack*. Os dois pacotes continuam saindo também por todos os desafios. O DP do código não conta para o nível. Nenhuma missão dava essas cartas nem DP.
- **Filtros da loja** (GXP-230, 14/12/2026, a pedido do Pedro): buscar pacote ou carta (pelo nome do pacote ou de uma carta dele, em português ou inglês, sem acento; o pacote diz qual carta tem), situação (todos, liberados, dá para comprar com o DP de agora, trancados), só com cartas que faltam e ordem (do jogo, mais baratos, mais caros, mais cartas faltando). Ficam no endereço, como os filtros da coleção.
- **Novas eras (GXP-332; ADR 0026), escondidas até a chave do admin abrir:** mais 77 pacotes, com as 4.921 cartas novas, cada uma num pacote só: 2 do tempo do jogo, 23 do 5D's, 23 do ZEXAL e 29 do Arc-V. Os básicos ficam sempre abertos, os de tema abrem com 50% de um pacote anterior e os do topo, vencendo o personagem dono (a regra `vitoria`). Os preços sobem com a época: 100, 150 e 250 DP no 5D's; 125, 175 e 275 no ZEXAL; 150, 200 e 300 no Arc-V. A loja ganha abas por época. Os 48 pacotes de hoje não mudam, e a porcentagem de todas as cartas conta só as de DM e GX.
- **Era DM (GXP-383; ADR 0030), escondida até a chave do admin abrir:** o DM deixa de dividir a época com o GX e ganha a própria aba na loja e na coleção. Cada pacote passa a ter só cartas da época da aba dele, com uma capa que é a cara dela: 41 do DM e 38 do GX (GXP-392, 26/12/2026, a pedido do Pedro). Quem já tinha um pacote liberado continua com todas as cartas dele à venda, e nenhuma fica mais difícil de tirar.
- **Conversor:** de 10 a 99 cartas repetidas (nunca uma carta que está num deck sem cópia sobrando) → 1 carta do grupo da quantidade, igual à tabela do jogo. Na tela (GXP-214, 06/12/2026): busca, filtro de tipo, "Guardar 1, 2 ou 3 cópias de cada" (só sobra o que passa disso e do que o deck usa), ordem por mais repetidas ou nome, tocar na carta soma uma cópia e "Escolher sozinho" junta N repetidas, começando pelas que mais sobram. Com as novas eras abertas (GXP-334), o jogador escolhe a época da carta que sai; as cartas novas entram nos mesmos 90 grupos, com as mais raras nas quantidades maiores.

### 3.5 Economia (DP, nível e desafios)
- **DP no fim de cada duelo:** soma dos bônus do Anexo A, calculada a partir das estatísticas do duelo, mais dois prêmios do projeto (20/11/2026: o Pedro pediu tudo bem mais fácil, também para quem perde): 300 para todo duelo e mais 200 para quem vence. A tela de resultado mostra linha por linha.
- **Nível:** inspirado no jogo de referência, onde o nível acompanha o DP ganho e os pacotes liberam entre os níveis 21 e 50: sobe 1 nível a cada 1.200 DP **ganhos em duelos** (não gastos), do 1 ao 99 (o nível 50 chega em uns 100 duelos). Cada nível novo paga 100 DP, que não contam para o próximo nível (ADR 0005). Em 06/12/2026 o passo foi de 300 para 1.200 DP, a pedido do Pedro (4 vezes mais demorado). Desde 12/12/2026 (GXP-218), os 1.200 DP contam a partir do nível em que o jogador está, não do zero: quem tinha subido na regra antiga ficou com aquele nível mais 1 nível a cada 1.200 DP ganhos depois da mudança, e ninguém desceu.
- **Desafios:** os 104, avaliados no fim do duelo pelas estatísticas e pela composição do deck. O progresso fica visível no perfil. Desde 13/12/2026 (GXP-210), as contagens cabem num duelo com deck de 40 cartas (ex.: 20.000 de dano, 6 armadilhas, 3 Invocações-Fusão, moeda 5 vezes seguidas); quem já concluiu continua com o desafio.
- **Missões:** liberam o que no jogo saía por minigame, torneio, história ou download: os 8 pacotes que não têm outra regra (quatro torneios) e as 18 cartas que não saem em pacote (carta da semana e visitante do abismo). Lista e números padrão em `backend/db/seeds/missoes.yml`, com os valores no admin.
- **Missões de hoje** (GXP-219, 12/12/2026, a pedido do Pedro): todo dia, à meia-noite de Brasília, saem 6 missões de DP sorteadas pela data, 2 de cada dificuldade: fácil (100 DP), média (250 DP) e difícil (500 DP). Contam os duelos do dia que não são curtos (jogar, vencer, vencer personagens, magias, armadilhas, invocações, dano, monstros destruídos em batalha). O DP sai no fim do duelo que conclui a missão, uma vez por dia, e conta para o nível. Lista em `backend/db/seeds/missoes_diarias.yml`.
- **Fora de época (GXP-333; ADR 0026), escondido até a chave do admin abrir:** quatro missões que misturam as épocas nos dois sentidos. Antes da estrada e Fóssil vivo pedem 3 vitórias contra o 5D's e contra o Arc-V com um deck só de DM e GX, e dão uma Ultra rara da época que o jogador ainda não tem. Varrida pede vencer o Yugi em até 5 turnos com um deck do Arc-V, e libera o pacote Lendas de Volta. De ponta a ponta pede uma vitória com 5 cartas de cada época no deck, e dá uma Super rara nova. A época do deck é a da carta mais nova dele. Entram também duas missões de hoje (invocar 3 monstros do Extra Deck e vencer um duelista de uma época mais nova que o deck) e 12 desafios, do 201 ao 212, numa lista própria: o total dos 104 não muda.
- **Razão de DP** (`dp_transactions`): todo crédito e débito tem motivo e saldo. O saldo nunca é editado direto.
- **Anti-farm** (valores no admin): duelo com menos de 3 turnos ou menos de 1 min paga só 10 DP, a não ser que conclua um desafio novo; teto diário de 50.000 DP vindo de duelos; limite de cadastros por IP. Até 06/12/2026 eram 2 min e 15.000 DP. O corte por jogar de novo com a mesma pessoa no dia e a metade do teto nas contas novas saíram em 20/11/2026: o projeto é para jogar com a família e os amigos.

### 3.6 Modos
| Modo | Entrada | Formato |
| --- | --- | --- |
| Sala 1x1 | Pública ou privada (código) | Um duelo |
| Personagens | Escolher um personagem já liberado (3.10) | Um duelo |

- Opções da sala: banlist (do jogo ou sem banlist), Destiny Draw ligado/desligado, tempo por turno e limite de época (GXP-351): sem limite por padrão, ou decks só de DM e GX, até o 5D's ou até o ZEXAL. A época do deck é a da carta mais nova do Main e do Extra.
- Sala: revanche com um clique; o dono expulsa jogadores antes de começar. Convite de amigo chega dentro do app.
- Uma sala por jogador, como no Master Duel (GXP-155): a sua fica no topo da lista de salas (mesmo privada), com o código para copiar, e um aviso em todas as telas leva de volta a ela. Criar outra, entrar em outra ou duelar contra personagem pergunta antes se apaga a sala (dono) ou sai dela (membro); com duelo em andamento, pede para terminar ou desistir. Sala parada por 24 horas fecha sozinha.
- Sem fila automática e sem dupla (20/11/2026): com poucos jogadores, a fila quase nunca acharia alguém.
- Sem melhor de 3 (22/11/2026): para jogar três vezes, basta a revanche.

### 3.7 Duelo
- Regras: MR1 pela engine (seção 5.3) e a banlist escolhida.
- **Servidor autoritativo:** cada jogador recebe só o que pode ver.
- Fichas e cartas criadas por efeito, que não estão no catálogo: a mesa manda o resumo delas (nome, tipo, números e texto, do banco da engine). Aparecem com nome e imagem e abrem o detalhe como as outras (GXP-141).
- Quem começa: pedra, papel e tesoura entre os dois jogadores. Quem ganha escolhe ir primeiro ou segundo. Contra personagem, quem começa é sorteado.
- Pergunta de corrente, em três modos, como no Master Duel (GXP-145): Automático (o padrão: o jogador só é consultado quando alguma carta tem motivo para responder ao que aconteceu, ou está no momento que o script dela sugere; GXP-143), Sempre (toda janela, até sem nada para encadear) e Nunca (só a ativação obrigatória). Um botão na barra do duelo troca o modo; segurado, vale Sempre enquanto está apertado. No Automático, a mesa não pergunta para encadear no seu próprio efeito, a menos que você peça (GXP-146). A pergunta diz o que abriu a janela (o último elo, o que acabou de acontecer ou o momento do turno) e a carta que pode responder brilha na mesa (GXP-147). Quando vários efeitos ativam juntos, a engine decide a ordem deles, a menos que você prefira escolher (GXP-148). O histórico mostra o alvo de cada efeito e as cartas que ele escolheu, e o alvo do último elo fica marcado na mesa enquanto a corrente está aberta (GXP-149). Configurações: o modo, encadear nos próprios efeitos, a ordem dos efeitos simultâneos e a velocidade das animações.
- Destiny Draw igual ao jogo, quando a sala permitir.
- Timer por turno e por decisão. Desistência. Reconexão com o estado completo. Desconexão vira derrota depois do prazo.
- Tempo máximo de duelo (padrão 60 min), com desempate por LP.
- Replay de todo duelo (guardado 7 dias, com a lista dos seus duelos; GXP-172). Reportar problema em toda tela, inclusive na mesa e no detalhe da carta (ADR 0017).
- Sem chat livre: só emotes.

### 3.8 Admin (dentro do próprio front, por papel; ADR 0016)
- Papel só pelo workflow manual do banco (tasks `admin:promover` e `admin:rebaixar`), nunca pela API.
- Jogadores: busca, detalhe, banimento com motivo e prazo, desbanimento e ajuste de DP, sempre com motivo; as ações pedem a senha de novo depois de 15 minutos de login. Encerrar partida travada, sem prêmio.
- Histórico do admin: toda ação registrada, sem apagar.
- Reports de problema (GXP-170, GXP-176 e GXP-177; ADR 0017), no lugar das denúncias enquanto o social não volta: lista com filtros, detalhe com o replay de quem mandou, nota interna e estado na auditoria, e aviso no Slack.
- Banlists (só leitura) e pesos de raridade; valores do anti-farm e interruptores de loja, personagens, salas e cadastro (GXP-169). A chave das novas eras (GXP-327; ADR 0026) esconde as cartas, os pacotes e os personagens até o Arc-V enquanto são construídos.
- Decisões do Pedro em 28/11: o social (amigos, convites, bloqueio, denúncia e perfil público) fica para depois; sem som.

### 3.10 Duelos contra personagens (F5)
- Personagens do anime controlados pelo computador, cada um com o deck dele no jogo de referência (os do GX estão nele). Yugi, Kaiba e Joey não estão: usam o deck deles em outro jogo da série, com as cartas fora do pool trocadas. A lista, a fonte de cada deck e as trocas ficam em `db/seeds/jogo/personagens.yml` (ADR 0013).
- **O deck é embaralhado a cada duelo**, como o de qualquer jogador. O computador não trapaceia: vê só a mesa que um jogador veria (`Bots::Glance`) e responde às mesmas perguntas da engine, pela mesma validação.
- **Ordem para liberar:** vencer um personagem libera o próximo. O último é o mais duro, mas dá para vencer.
- Lista (21/11/2026, ampliada em 13/12/2026 no GXP-226): 30 personagens em seis grupos. Alunos da Academia (Chumley, Syrus, Hassleberry, Blair, Alexis, Chazz, Bastion, Atticus), Cavaleiros das Sombras (Titan, Abidos, Don Zaloog, Camula, Tania, Kagemaru), rivais e vilões (Adrian, Professor Viper, Yubel, Axel, Sartorius), professores (Bonaparte, Professor Banner), chefes (Zane, Crowler, Jesse, Aster, Jaden) e lendas de Duel Monsters (Dark Magician Girl, Joey, Kaiba e o Yugi por último).
- **Prêmio:** o DP do duelo, como contra um amigo (sem o "vitória em rede"), mais um bônus na vitória que cresce com a ordem: a posição vezes um multiplicador que começa em 40 e sobe 1 a cada personagem (40 no Chumley, 742 no Kagemaru, 2.070 no Yugi). Na primeira vitória contra cada personagem, a carta-símbolo dele (ex.: vencer o Yugi dá um Mago Negro). Desistir ou deixar o tempo passar contra o computador paga como duelo curto.
- A dificuldade vem do deck e de como o computador joga: todos ensaiam o turno antes de jogar (na era DM, só os finalistas), os do nível mais fácil 5 vezes, os do meio 12 e os mais fortes 40, e os dois primeiros níveis erram de propósito às vezes nas respostas (ADR 0027). No começo das trilhas novas, o Trudge, a Luna e o Gong jogam mais fácil que o grupo deles. Nunca de cartas a mais ou de ver o que o jogador tem.
- A jogada do computador aparece uma ação de cada vez (GXP-156): uns 0,7 s por ação nas animações normais e 0,35 s nas rápidas, com "Pular"; com as animações desligadas, de uma vez. A sua pergunta só abre no fim, e recarregar mostra o fim sem repetir. O corte do duelo de menos de 2 minutos continua.
- **Novas eras (GXP-331; ADRs 0026 e 0027), escondidas até a chave do admin abrir:** mais 32 personagens, 10 do 5D's, 10 do ZEXAL e 12 do Arc-V, cada época com a própria trilha, todas abertas desde o começo. Vencer com um deck mais antigo que o do personagem paga 50% a mais por época de diferença. A era do deck é a da carta mais nova dele.
- **Era DM (GXP-380, GXP-381 e GXP-384; ADR 0030), escondida até a chave do admin abrir:** uma trilha de 24. São 20 rivais novos, em cinco grupos de quatro: amigos do Yugi (Téa, Mokuba, Serenity, Rebecca), Reino dos Duelistas (Weevil, Rex, Mako, Mai), castelo do Pegasus (PaniK, Bandit Keith, Irmãos Paradoxo, Pegasus), Batalha da Cidade (Espa Roba, Caçador Raro, Strings, Arkana) e finalistas (Ishizu, Odion, Bakura, Marik). As quatro lendas saem da trilha do GX e fecham a do DM, com o mesmo prêmio. O bônus dos novos segue a conta da posição: 40 na Téa, 1.180 no Marik.
- Sem banlist nos dois lados: os decks dos personagens no jogo de referência também não seguem a dele.
- **Tela:** um grupo por vez, em abas com quantos o jogador já venceu de cada grupo (GXP-229). Abre no grupo do próximo desafio, e a aba escolhida fica no endereço (`?grupo=`). No computador, os personagens do grupo ficam numa grade de 2 a 4 cartões por linha; no celular, numa lista.

### 3.9 Fora do escopo
- Computador que aprende ou que trapaceia (o da 3.10 segue regras simples ou ensaia o próprio turno, sempre com a mesa que um jogador veria).
- Torneios, espectador e ranking público (ficam para a v2).
- Dinheiro real.
- Chat livre.
- App nativo.
- Cartas fora do pool.
- Arte, música ou sprites do jogo. Das cartas, entram só as imagens e o verso (GXP-276, 19/12/2026, a pedido do Pedro).
- Troca de cartas entre jogadores (v2, talvez, com regras anti-abuso).

---

## 4. Telas (React)

| Tela | Conteúdo principal |
| --- | --- |
| Entrar / Cadastro / Senha | Formulários com verificação de idade e de e-mail |
| Lobby | Salas, Personagens, Loja, Deck Edit, Coleção, Conversor, Desafios, Perfil, Amigos, Replays; DP e nível no topo |
| Salas | Lista das públicas, criar, entrar por código; sala de espera com vagas, "pronto" e um painel com o seu deck: começa no último usado que vale na sala, e "Trocar deck" abre a janela de escolha (GXP-357). A janela de escolher deck é a mesma na sala, no duelo contra personagem e em "Copiar deck de personagem": arte no topo, abas por época com a contagem, cartões com tamanho, época e se o deck vale, e os botões presos embaixo |
| Personagens | Os 30 na ordem, em seis grupos com abas (abre no grupo do próximo desafio; GXP-229), cada um com a carta do prêmio e o bônus e o próximo em destaque; bloqueado com a dica de quem vencer antes; o deck escolhido na mesma janela da sala, por época e com o prêmio de cada um (GXP-357); o duelo em andamento com a volta para a mesa; no vencido, "Usar como receita" mostra quantas cartas do deck você tem e o que falta, com o pacote, e só então cria o deck com as que você tem (GXP-154; a conferência antes de criar é do GXP-234) |
| Deck Edit | Deck em grade (Main e Extra, com a conta de monstros, magias e armadilhas) + baú + detalhe da carta por cima, com os botões do deck; no celular, Deck e Baú em abas; filtros, Destiny, validação, importar/exportar. Na lista de decks, "Copiar deck de personagem" escolhe um personagem vencido, separado por época e com quantas cartas do deck você já tem, e mostra o que falta antes de criar, sem passar pela tela dos personagens (GXP-234, GXP-354) |
| Loja | Prateleira por disponibilidade, cada pacote com a capa (a carta mais rara dele; com a era DM aberta, a escolhida no `pacotes_por_epoca.yml`); bloqueados com a dica e a barra do quanto falta; compra de 1 ou 10; abertura em tela cheia (a mais rara no meio, as outras viradas para tocar, "Virar todas", "Abrir outro" e, na de 10, "Ver tudo"); quantas cartas de cada pacote faltam na coleção, com o link para elas (GXP-152); no topo, o saldo, o "Conversor de cartas" e o "Código secreto", que abre num diálogo (GXP-232) e mostra o prêmio dos códigos dos discos (GXP-233) |
| Conversor | Escolher as repetidas, ver o grupo da quantidade e confirmar |
| Coleção | Grade com filtros (Tenho, Faltam ou Todas) e % total e por época; "Por pacote" abre a estante dos pacotes, e cada pacote abre as cartas dele com o quanto falta e o caminho para a Loja (GXP-362) |
| **Mesa de duelo** | Campo MR1 dos dois lados (5 + 5 + campo + cemitério + deck + extra + banidas). Mão em leque. Painel de detalhe. LP e fases (DP/SP/M1/BP/M2/EP). Pilha da cadeia. Log. Timer. Emotes. Botão do Destiny Draw. Desistir. A mesa cabe na tela, sem rolar, no computador e no celular. A Magia de Campo virada para cima muda o fundo da mesa para a arte dela (GXP-220). O valor que a carta guarda (PV pagos, carta, Tipo ou Atributo declarados, contagem de turnos) fica num selo em cima dela enquanto ela não sai do lugar (GXP-236) |
| Prompts do duelo | Um componente por tipo de pergunta da engine (seção 5.3), num modal: dá para jogar sem rolar a página, inclusive no celular. A carta que pode ser usada brilha; tocar nela abre as ações. Dá para minimizar o modal e olhar a mesa antes de responder (20/11/2026). A pergunta que vem logo depois de uma carta revelada mostra a carta, com o texto aberto; a carta do Deck revelada a um só jogador não aparece para o outro (GXP-236) |
| Resultado | Bônus linha a linha, total de DP, subida de nível, desafios novos; revanche, replay, reportar. Contra personagem: a carta ganha, quem ficou liberado, duelar de novo ou contra o próximo |
| Perfil / Desafios | Nível, estatísticas, lista dos desafios com progresso (os 104 do jogo, menos os 2 de Match) |
| Replays | Lista dos duelos dos últimos 7 dias (todos, contra jogadores ou contra personagens: resultado, como acabou, duração, deck e DP) e player com linha do tempo (avançar, voltar, pular para o turno) |
| Configurações | Animações, pergunta de cadeia, som, idioma do texto das cartas |
| Admin | Seção 3.8 |
| Legais | Termos, privacidade, aviso de fã, créditos, código-fonte |

- Layout: desktop e celular na horizontal (no celular na vertical, melhor esforço).
- Acessibilidade: dá para jogar só com teclado, o contraste é AA e o log é lido por leitor de tela.
- Instalar na tela inicial do celular e do computador (GXP-173; ADR 0019): manifesto e ícones próprios, botão discreto no início e no perfil (no iPhone, a instrução de Compartilhar), áreas seguras do notch e da barra de gesto; sem service worker.

---

## 5. Arquitetura

### 5.1 Visão
```
React (Caddy)  ──HTTP /api──▶ Rails 8 API (mesmo serviço no Cloud Run) ──FFI──▶ ygopro-core + scripts Lua
      ▲                            │            │
      └──── Ably (canal privado) ◀─┘            └──▶ Postgres (Supabase) · GitHub (backup) · Brevo (e-mail)
```
- **Imagens das cartas:** Cloudflare Pages, direto para o navegador (ADR 0004).
- **Mesmo domínio:** o Caddy repassa `/api/*` para o Rails, então o cookie de sessão é do próprio site.
- **Sem worker:** o prazo vencido é cobrado na consulta seguinte à partida (a tela de quem espera consulta a API, e o `Matches::Clock` encerra quem estourou); as limpezas (salas e partidas abandonadas, reports antigos) rodam junto de outra ação, ao começar um duelo ou mandar um report. Contra personagem, o computador responde na mesma requisição do jogador.

### 5.2 Módulos do backend (POROs simples, um por arquivo)
- **Contas:** `Accounts` (cadastro, faixa de idade, filtro de apelido, e-mails, perfil, avatar, exportação dos dados pela LGPD). O social (amigos, bloqueio, denúncia) ficou para depois da F7.
- **Cartas e decks:** `Catalog` (`Importer` grava no banco os YAML de `db/seeds/jogo`; `Snapshot` serve cartas, pacotes e banlist); `Decks` (`Validator`, `Editor`, importação e exportação em `.ydk` e texto, deck inicial, receitas dos personagens); `Collections` (progresso da coleção).
- **Economia:** `Economy::Ledger` (débito e crédito atômicos); `BonusCalculator` (estatísticas → linhas de bônus); `Level`; `Challenges` e `ChallengeProgress`; `Missions`; `DuelRewards`; `AntiFarm`.
- **Loja:** `Shop::Availability` (dia, nível, %, código, desafio); `Shop::Purchase` e `Shop::Draw` (sorteio com semente); `Shop::Code`; `Shop::Converter`.
- **Partidas:** `Rooms` (`Opening`, `Departure`, `Broadcast`, `View`, `Cleanup`) e `Matches` (`Start`, `Game`, `Clock`, `AutoPlace`, `Replay`, `Frames`, `Listing`, `Cleanup`); contra personagem, `Characters` e `Bots::Player`, que responde pela engine.
- **Duelo:** `Duel::Engine` (wrapper FFI, em `Duel::Native`); `Duel::Session` (reconstrói pelo replay, com as engines quentes no `Duel::EngineCache`); `Duel::MessageParser` e `Duel::Events` (bytes → eventos); `Duel::View` (visão por jogador); `Duel::ResponseEncoder` (resposta → bytes); `Duel::Stats` (alimenta bônus e desafios); `Duel::HealthCheck` (o `/up/engine`).
- **Realtime:** `Realtime::Publisher` (manda depois do commit) com `AblyPublisher` (produção) e `MemoryPublisher` (dev e CI), e o `TokenRequest` do endpoint de token.
- **Ops:** reports de problema → admin e aviso no Slack (`BugReports`, ADR 0017); `Admin`; os valores do jogo no admin (`GameSettings`); o fechamento da API de dados do Supabase (`banco:fechar_api`).

### 5.3 Engine
- Fonte: `ygopro-core` do Project Ignis (fork do edo9300) + `CardScripts`, fixados num commit e compilados no `Dockerfile`. O banco das cartas da engine (`BabelCDB`, em SQLite) entra junto, só como referência (ver o ADR da engine).
- Ruby chama a engine via `ffi`, com as funções `OCG_CreateDuel`, `OCG_DuelNewCard`, `OCG_StartDuel`, `OCG_DuelProcess`, `OCG_DuelGetMessage`, `OCG_DuelSetResponse`, `OCG_DuelQuery*` e `OCG_DestroyDuel`.
- Modo de regra: **MR1**.
- Destiny Draw: um script Lua de regra carregado no início do duelo. A escolha do jogador vira uma resposta registrada, o que mantém o replay determinístico.
- **Estado = semente + decks + lista de respostas.** Cada ação reconstrói o duelo pelo replay, com cache em memória quando a instância está quente. Meta: < 300 ms no p95.
- Perguntas da engine que viram prompt na tela (lista fechada pelo header fixado): `SELECT_IDLECMD`, `SELECT_BATTLECMD`, `SELECT_CHAIN`, `SELECT_EFFECTYN`, `SELECT_YESNO`, `SELECT_OPTION`, `SELECT_CARD`, `SELECT_UNSELECT_CARD`, `SELECT_TRIBUTE`, `SELECT_SUM`, `SELECT_PLACE`, `SELECT_DISFIELD`, `SELECT_POSITION`, `SELECT_COUNTER`, `SORT_CARD`, `SORT_CHAIN`, `ANNOUNCE_RACE`, `ANNOUNCE_ATTRIB`, `ANNOUNCE_CARD`, `ANNOUNCE_NUMBER`, `ROCK_PAPER_SCISSORS`.

### 5.4 Fluxo de uma ação
1. O front envia `POST /api/matches/:id/responses` com `{seq, response}`.
2. O Rails trava a partida (`SELECT … FOR UPDATE`) e confere o `seq` (quantas respostas já foram gravadas).
3. `Duel::Session` reconstrói o duelo (ou pega a engine quente do `EngineCache`), aplica a resposta e processa até a próxima pergunta.
4. A resposta é gravada em `match_responses`. O `Duel::View` gera a visão de cada jogador, e o `Realtime::Publisher` manda, depois do commit, **uma mensagem por jogador** (`duel.updated`, com o estado inteiro).
5. Se o duelo acabou, os bônus, o nível, os desafios e o DP são calculados e creditados numa transação.

### 5.5 Contrato do realtime
- Um canal por jogador: `private:user:{id}`. O token do Ably, emitido pelo Rails, só permite assinar esse canal.
- Eventos: `room.updated`, `room.kicked`, `room.closed` e `match.started` (sala); `duel.updated` (o estado inteiro da partida para aquele jogador, com o `seq`, a pergunta e os prazos; no fim, o resultado e os bônus) `duel.ended` (o duelo acabou por fora da mesa: conta apagada, banimento ou o admin; a tela busca o resultado) e `duel.emote` (frase da mesa).
- Cada evento traz o estado inteiro: o front troca o cache da partida pelo que chegou, sem buraco de `seq` para recuperar.
- O cliente só abre a conexão dentro de sala ou duelo, e fecha depois de 2 min com a aba oculta (o plano grátis do Ably tem 500 conexões ao mesmo tempo). Sem o tempo real, a tela consulta a API a cada 2 s.

### 5.6 API (REST JSON, prefixo `/api`)
- **Contas:** `session`, `registrations`, `email_verification`, `password`, `me` (`export`, `profile`, `avatar`, `dp` e a exclusão da conta).
- **Cartas e decks:** `cards` (+ `details`, os textos), `packs`, `banlists` (o catálogo inteiro, com cache no navegador e ETag: ADR 0007), `collection` (+ `seen`), `decks` (CRUD + `validate`, `import`, `export`).
- **Loja:** `shop` (o que está à venda hoje, `purchases`, `codes`, `seen`, `converter`, `converter/groups/:amount`, `conversions`).
- **Partidas:** `rooms` (lista, criar, `join`, `leave`, `ready`, `hand`, `first`, `kick`); `matches` (a lista dos replays, o estado, `responses`, `surrender`, `emotes`, `settings`, `replay`); `characters` (`duels`; `recipe`: GET confere o que falta sem criar nada, POST cria o deck).
- **Outros:** `realtime/token`, `challenges`, `missions`, `bug_reports`, `vitals` (as medidas de desempenho de cada tela visitada, ADR 0023), `admin/*` (`users` com `ban`, `unban` e `dp`; `matches/:id/finish`; `actions`; `bug_reports`; `settings`; `vitals`; `confirmation`).

### 5.7 Modelo de dados
- **Contas:** `users` (e-mail, apelido, faixa de idade, nível, DP ganho, papel, banimento); `sessions`; `player_records` (vitórias, derrotas e empates contra jogadores e personagens, desistências, e as vitórias e a sequência que contam para as missões); `character_wins`; `character_unlocks` (quem continuou liberado quando entraram personagens no meio da ordem).
- **Catálogo:** `cards` (passcode, nomes, textos, tipo, atributo, raça, nível, ATK, DEF); `packs` (nome, preço, regra de disponibilidade, ordem); `pack_cards` (raridade); `banlists` + `banlist_entries`; `converter_groups` + `converter_group_cards`; `game_settings` (os valores do jogo no admin). Os desafios e a tabela de bônus ficam no código (`Economy::Challenges` e `BonusCalculator`), e as missões em `db/seeds/missoes.yml`.
- **Coleção:** `collection_cards` (jogador, carta, quantidade); `decks` + `deck_cards` (Main e Extra, Destiny); `user_challenges`, `mission_completions` e `code_unlocks`.
- **Economia:** `dp_transactions` (`reason`, `amount`, `balance_after`, `ref` polimórfica, `key`); `pack_openings` (semente, cartas); `card_conversions`.
- **Partidas:** `rooms` + `room_players`; `matches` (sala, semente, status, vencedor, início e fim); `match_players` (time, deck do duelo); `match_responses` (`seq`, jogador, bytes).
- **Operação:** `bug_reports`, `admin_actions`, `web_vitals` (uma linha por tela visitada, sem nada do jogador, por 28 dias) e `solid_cache_entries` (o cache do Rails no banco).

### 5.8 Front
- React 19 + Vite + TypeScript, com o React Compiler. React Router (roteador de dados). TanStack Query para os dados da API.
- O estado do duelo é o cache do TanStack Query da partida (chaves em `src/queryKeys.ts`): cada `duel.updated` e a resposta de cada jogada trazem o estado inteiro e trocam o cache.
- Imagens: miniatura na lista, normal no campo, grande no zoom. Lazy load. As cartas do próprio deck são pré-carregadas antes do duelo.
- Animações 2D com CSS e a Web Animations API, com controle de velocidade.
- Ação que não faz sentido agora fica com o botão desativado (apagado) e, quando o motivo não é óbvio, ele aparece em texto ao lado: falta de DP na loja, deck incompleto na sala e contra personagem, sala cheia, 3 cópias ou seção cheia no Deck Edit, máximo do conversor, limite de 50 decks (GXP-117).

### 5.9 Planos gratuitos (conferidos na F0: ADR 0004)
| Serviço | Uso | Limite que importa |
| --- | --- | --- |
| Google Cloud Run | Front + API no mesmo serviço, em São Paulo (`southamerica-east1`) | Teste grátis de 90 dias, até 18/03/2027; sem upgrade, não cobra ([CLOUD_RUN.md](CLOUD_RUN.md)) |
| Supabase Free | Postgres, em São Paulo (`sa-east-1`) | 500 MB de banco, 5 GB de saída; pausa após 7 dias sem uso (o `uptime.yml` chama `/up/db`); **sem backup** |
| Ably Free | Realtime | 500 jogadores ativos/mês, 6 M mensagens/mês, 500 conexões, 500 canais, 64 KiB por mensagem |
| Cloudflare Pages | Imagens das cartas | 20 mil arquivos; banda sem limite |
| GitHub Actions (artefatos) | Backup | 30 dias de retenção; grátis em repo público |
| Brevo Free | E-mail | 300 por dia; sem domínio próprio, o remetente não é autenticado e parte das mensagens pode cair no spam |
| Sentry Developer | Erros | 5 mil erros por mês |
| GitHub Actions | CI | Sem limite em repo público |

O resumo semanal mostra o uso de cada serviço e avisa quando passa de 80%. O Cloudflare R2
saiu na conferência: pede cartão para ativar e cobra o excedente (ADR 0004).

---

## 6. Qualidade
- **Testes:** backend com Minitest (POROs, requests e transações de DP/loja); **contrato da engine** (duelos roteirizados com semente fixa → estado esperado, com um teste por mecânica: MR1, Fusão, Ritual, Sincro, Destiny Draw); um teste por bônus do Anexo A e por desafio; front com funções puras (reducer do duelo, filtros, validação) e Playwright + axe com 2 navegadores (1x1) e 4 (Tag). O e2e de ponta a ponta (o build e o Rails de verdade) joga um duelo inteiro contra o computador, até alguém vencer, e abre o replay dele (GXP-163). Acessibilidade (GXP-160): todo teste de tela passa pelo mesmo `expectAccessible` (axe com as regras da WCAG 2.2 AA); o `layout.spec` mede de 320 a 1280 px as telas de conta, termos, 404 e admin, com apelido de 20 letras e e-mail longo; o Lighthouse de acessibilidade dá 100 no início, conta, perfil e admin. Formulários: "Mostrar senha", foco no primeiro campo com erro, `autocomplete` certo (o apelido é `nickname`, para o gerenciador de senhas guardar o e-mail) e erro de carga com "Tentar de novo"; sem conexão, a mensagem diz o que fazer em português.
- **Consultas:** Bullet nos testes de API (N+1 e `includes` sem uso derrubam o teste).
- **Segurança:** Brakeman e bundler-audit; Rack::Attack; cookie `SameSite` + token CSRF; sorteios e informação oculta só no servidor; segredos só nos painéis. Entrada hostil (GXP-157): um teste manda listas, hashes, números enormes, textos gigantes, caracteres de controle e JSON quebrado para todas as rotas da API, sozinhos e junto de um pedido válido, e nenhuma pode responder 500 nem mostrar detalhe interno; o id da rota sai com `params.expect` (lista ou parâmetro faltando voltam 400), o RuboCop cobra isso (`Rails/StrongParametersExpect`), e nome de deck e textos de report perdem caracteres invisíveis, de controle e de inversão de texto. Acesso (GXP-180): outro teste lê as rotas e confere que só as 15 públicas abrem sem login, que a conta banida com a sessão de antes não passa de nenhuma, que toda rota de admin pede o papel e que o deck, a partida e a sala de outro jogador respondem 404 (expulsar da sala alheia, 403) sem mudar nada; rota nova com id precisa ser classificada no teste, e nenhuma resposta traz o e-mail de outro jogador. Economia e conta (GXP-181): chave de compra ou conversão repetida com outro conteúdo é recusada, senha entre as 3.000 mais usadas é recusada, pedido que muda algo vindo de outro site é recusado, e toda rota que escreve tem limite por IP e por conta. Front e navegador (GXP-158): CSP com Trusted Types conferida em toda tela nos testes, cabeçalhos de segurança também na API, links para fora com `noopener noreferrer`, sair da conta esquece o que é dela no navegador e o código do admin só baixa para o admin. Integrações e LGPD (GXP-159): teto diário de e-mails abaixo da cota do Brevo e reenvio da confirmação limitado também por conta, erro de envio no log sem o e-mail, o tempo real conferido canal a canal (ninguém fora da sala ou da partida recebe nada), erros fora dos controllers (rota inexistente, 500 e 429) em JSON e com os cabeçalhos de segurança, e um teste que obriga toda tabela ligada à conta a entrar na exportação e na exclusão. Infraestrutura (GXP-182, ADR 0020): o backup semanal é restaurado num Postgres local e conferido, sem a senha do banco no job; `SECURITY.md` com o aviso privado do GitHub; `docs/SEGREDOS.md` com cada segredo, como trocar, o guia de vazamento e o que conferir nos painéis; CodeQL na configuração padrão e um ruleset na `main` sem quebrar o merge automático.
- **Desempenho:** p95 de ação < 300 ms; uma mensagem por jogador por ação; replay de 7 dias. No front (GXP-164), as metas do Core Web Vitals (LCP até 2,5 s, INP até 200 ms e CLS até 0,1), e a CI segura o tamanho (`npm run budget`), o CLS de cada página com conta com a API lenta e nenhuma tarefa longa acima de 200 ms digitando e paginando 3.500 cartas.
- **Backup:** `pg_dump` semanal, criptografado, guardado como artefato do GitHub Actions por 30 dias (ADR 0004).
- **Documentação:** README e CONTRIBUTING em português. ADRs em `docs/` sobre engine, realtime, AGPL, hospedagem e economia.

## 7. Integrações e automações
- **GitHub:** CI, `dependabot.yml`, template de PR, `auto-merge.yml`, `jira.yml`, `uptime.yml` (a cada 4 h), backup semanal e limpeza diária.
- **Cloud Run:** `cloud-run.yml` publica a cada merge na `main` ([CLOUD_RUN.md](CLOUD_RUN.md)).
- **Jira:** um épico por fase e um card por PR, com transições automáticas.
- **Slack:** `#duel-project` com o CI da `main`, PRs e o aviso de report de problema novo (webhook, ADR 0017).
- **Figma/FigJam:** diagrama de arquitetura; telas do duelo, da loja e do Deck Edit antes da F3.
- **Resumo semanal** agendado, incluindo o uso dos planos gratuitos.

## 8. Fases
| Fase | Entrega | Pronto quando |
| --- | --- | --- |
| F0 Fundação e dados | Esqueleto, CI, deploy. Spikes: engine via FFI (MR1, Tag, Destiny Draw), tempo do replay, Ably. **Levantamento completo dos dados do jogo** (Anexo B) | Duelo headless com semente; dados em YAML; lista do que falta |
| F1 Catálogo | Importador, imagens no Cloudflare Pages, banlists, busca | Pool inteiro com imagem ou só texto |
| F2 Contas e Deck Edit | Contas, LGPD, deck inicial, coleção, Deck Edit completo | Montar e validar deck com Main, Extra e Destiny |
| F3 Duelo 1x1 em sala | Salas, mesa, todos os prompts, timer, reconexão, replay | 1x1 completo sem travar |
| F4 Economia e loja | Bônus, nível, desafios, loja, conversor, anti-farm | Resultado mostra os bônus e o DP compra pacote |
| F5 Duelos contra personagens | Computador que joga pela engine, decks dos personagens, ordem para liberar, carta-símbolo (3.10) | Dá para vencer o último personagem, e ele é difícil |
| F6 Front novo | Todas as telas refeitas com um sistema de design próprio, da navegação à mesa de duelo, no computador e no celular (GXP-126) | Telas novas com e2e, axe e orçamento de desempenho verdes |
| F7 Acabamento | Salas e jogada do computador revistas, admin com os valores do jogo, reportar problema, perfil, replays, instalar na tela inicial, segurança, acessibilidade, desempenho (com o Web Vitals em campo) e o código revisto | Lighthouse e axe sem erro crítico, CI verde |

Até 20/11/2026, a F5 era "Fila + Match" e a F6 era o Tag (duelo em dupla). A fila e a dupla saíram
do escopo; o Match foi para a F6. Em 22/11/2026 o Match também saiu, com o Side Deck, e a F6 virou
o front novo. Em 28/11/2026 o social (amigos e convites) saiu da F7, que ficou só com o
acabamento, e foi para depois, sem fase marcada. A F7 terminou em 06/12/2026.

## 9. Backlog da F0
1. `GXP-1` Esqueleto: backend, frontend, CI, Vercel, LICENSE AGPL-3.0, `/up` e `/up/db`.
2. `GXP-2` Compilar `ygopro-core` + Lua no container e chamar via FFI (duelo headless com MR1 e semente).
3. `GXP-3` Replay a cada ação + cache LRU; medir o p95.
4. `GXP-4` Tag e Destiny Draw na engine (script de regra).
5. `GXP-5` Spike do Ably: token de assinatura, canal privado, `MemoryPublisher`.
6. `GXP-6` Levantar os dados do jogo (Anexo B) em YAML, com fonte por item.
7. `GXP-7` Cruzar o pool com os scripts e as imagens; gerar a lista do que falta.
8. `GXP-8` Validar os limites gratuitos e escrever os ADRs.

## 10. Riscos técnicos
| Risco | Nível | Mitigação |
| --- | --- | --- |
| Dados do jogo incompletos (regra de nível, chances dos pacotes, condição do Destiny Draw) | Médio | Pesquisa na F0 + conferência (Anexo C) + valores configuráveis |
| Cartas sem script ou sem imagem | Médio | Lista na F0; escrever o script em Lua ou tirar do pool |
| Fidelidade da MR1 na engine | Médio | Testes de contrato por mecânica |
| Limites gratuitos | Médio | Seção 5.9, medição e plano B (VM Oracle Always Free com Action Cable; ela pede cartão, então é decisão do Pedro) |
| Farm de DP | Médio | Anti-farm (3.5) |
| LGPD | Médio | 13+, exclusão e exportação, coleta mínima |
| Tamanho (a F3 é a maior fase) | Alto | Fases pequenas; a dupla e a fila saíram (20/11/2026) |

## 11. Decisões
| # | Decisão |
| --- | --- |
| 1 | Repo público AGPL-3.0 |
| 2 | Engine do Project Ignis (MR1 + pré-errata) |
| 3 | Ably para realtime; Supabase só para o banco |
| 4 | Salas públicas ou privadas (a fila saiu em 20/11/2026) |
| 5 | Duel Project / `GXP` |
| 6 | Cartas, regras e economia do jogo de referência, com as mudanças da seção 2 |
| 7 | ~~Parceiro vê a mão do companheiro sempre~~ (sem dupla desde 20/11/2026) |
| 8 | ~~Match com Side Deck~~ (sem melhor de 3 desde 22/11/2026) |
| 9 | Idade mínima de 13 anos |

---

## Anexo A: bônus de DP (83) e adaptação
Fonte: Yugipedia (página de bônus e desafios do jogo de referência). Fórmulas com divisão arredondam para baixo.

| # | Bônus | DP | Duel Project |
| --- | --- | --- | --- |
| 01 | Histórias concluídas | 2 × n | **Removido** |
| 02 | Nível | 2 × nível | Igual |
| 03 | Desafios | 2 × concluídos | Igual |
| 04 | Derrota | 10 | Igual |
| 05 | Empate | 50 | Igual |
| 06 | Turnos | 2/turno se vencer, 1 se não | Igual |
| 07 | Vitória em Tag | 50 | **Removido** (sem dupla) |
| 08 | Vitória em rede | 50 | Vale em toda vitória |
| 09 | Vitória em Match | 50 | **Removido** (sem melhor de 3) |
| 10 | Subir de nível | 400 | 100, com o nível a cada 1.200 DP a partir do nível atual (06/12/2026; era 300 desde 20/11) |
| 11 | Duelista (nível do deck do NPC) | 90 × nível do deck | 90 × faixa do oponente (1–10) |
| 12 | Oponente sem cartas para comprar | 20 | Igual |
| 13–23 | Formas de vencer | Rápida em ≤ 5 turnos 10 · virada 20 · no turno do oponente 20 · no turno do parceiro 10 · LP < 1000 20 · LP < 100 100 · sem sofrer dano 10 · LP > 20.000 100 · exatamente 5.730 LP 573 · deck < 10 20 · deck = 0 100 | Igual |
| 24–31 | Uso de cartas | 10+ magias 2/magia · 10+ armadilhas 2/armadilha · sem magias 15 · sem armadilhas 15 · Fusão 4/cada · Ritual 4/cada · Tributo 4/cada · sem invocação especial 10 | Igual |
| 32–36 | Picos | Cadeia ≥ 3: 2 × maior elo · ATK ≥ 3000: ATK/500 · dano de um ataque ≥ 3000: dano/250 · desvantagem ≥ 5000 de LP: diferença/250 · dano refletido: 1 a cada 100 | Igual |
| 37–39 | Tipo de dano | LP exatamente 0 10 · só dano de batalha 10 · só dano de efeito 30 | Igual |
| 40–45 | 10+ cartas | Destruir em batalha / destruir por efeito / remover / descartar da mão / descartar do deck / devolver à mão: 4 por carta | Igual |
| 46–52 | Diversos | Sorte em moeda/dado 2 por acerto seguido · marcadores de magia ≥ 5: 4 por marcador · União 6 · 3 cópias da mesma carta no campo 5 · todas as zonas de monstro 10 · nenhuma zona de monstro livre para o oponente 60 · carta-chave do oponente 20 | Igual |
| 53–57 | Vitórias especiais | Exodia 50 · Destiny Board 100 · Final Countdown 50 · Last Turn 50 · Skull Servant 1 | Igual |
| 58–71 | Invocou carta específica | 10 a 30 (lista na fonte) | Igual |
| 72–82 | Usou carta específica | 5 a 30 (lista na fonte) | Igual |
| 83 | New Bonus | 30 | Condição a descobrir; sem ela, fica desligado |

## Anexo B: dados a levantar na F0 (com fonte por item)
1. Lista das 3.501 cartas, com os passcodes, incluindo as do anime e de DLC. Feito: `cartas.yml` e `extras.yml`, com 3.496 cartas (faltam 5, ver o README da pasta).
2. Todos os pacotes: nome, preço, cartas e raridade por carta, regra de disponibilidade (dia, nível, %, código, UMD/nota). Páginas de cada pacote do jogo no Yugipedia. Feito: `pacotes.yml` (48 pacotes) e `disponibilidade.yml` (8 pendentes no Anexo C).
3. Chances por raridade dentro do pacote, se existir fonte. Não achado: valem os pesos do admin (3.4); pergunta no Anexo C.
4. Deck inicial. Feito: `deck_inicial.yml` (principal, side e 3 Destiny; sem Side Deck, as cartas do side vão só para a coleção).
5. Tabela do conversor de cartas (grupo por quantidade). Feito: `conversor.yml`.
6. Os 104 desafios com as condições. Feito: `desafios.yml` (texto original em inglês).
7. Regra de subida de nível. Não achado: vale a regra provisória (3.5); pergunta no Anexo C.
8. Banlist padrão. Feito; desde 24/12/2026 o `banlist.yml` traz a oficial de janeiro de 2017 (ADR 0029).
9. Condição exata do Destiny Draw e se ele vem ligado por padrão. Feito: regra pela Yugipedia (ADR 0001); ligado por padrão, confirmado pelo Pedro.
10. LP do Tag Duel. Feito: 8000, configurável, confirmado pelo Pedro. (O Tag saiu do escopo em 20/11/2026.)

Fontes: Yugipedia (CC BY-SA, dar crédito), guias do GameFAQs e Supercheats (só para conferir), YGOPRODeck (dados e imagens), BabelCDB/CardScripts (passcodes e scripts).

## Anexo C: conferência de memória do jogo
- [x] Como se decide quem começa (cara ou coroa, ou pedra-papel-tesoura)? Pedra, papel e tesoura entre os jogadores (no Tag, entre os líderes); quem ganha escolhe ir primeiro ou segundo (3.7).
- [x] Quando o botão de Destiny Draw aparece? Segue a regra do jogo (pesquisada: em apuros com PV até 4000, até a segunda Fase de Compra).
- [x] LP da dupla no Tag (8000?) Sim, 8000, configurável. (O Tag saiu do escopo em 20/11/2026.)
- [x] Destiny Draw vem ligado por padrão? Sim.
- [x] O layout das telas (seção 1.3) bate com o que você lembra? Algo marcante ficou de fora? Inspirado no GX, com interface original, bonita e simples.
- [x] O que cada pacote de UMD/nota de prova deve exigir aqui? Pela fonte: os dois pacotes de UMD também saem no jogo por "todos os desafios", e fica essa regra. Em 14/12/2026 (GXP-233) o Pedro pediu os códigos dos discos: os dois pacotes saem pelo código ou por todos os desafios.
- [x] Como liberar os 8 pacotes que no jogo dependem de minigame, torneio ou história? Por missões (3.5): cada pacote ficou com o torneio que o jogo já dava como alternativa.
- [x] Como conseguir aqui as cartas que no jogo saem só por DLC (13) ou num minigame (5)? Por missões (3.5): a carta da semana, na ordem dos downloads, e o visitante do abismo.
- [x] Você lembra quanto DP sobe um nível? Regra inspirada no jogo: 1 nível a cada 1.000 DP ganhos (3.5). Em 20/11/2026 ficou a cada 300 e em 06/12/2026 a cada 1.200, os dois a pedido do Pedro.
- [x] Você lembra das chances por raridade dos pacotes? Decisão nossa: pesos 75, 18, 5 e 2 (3.4).
