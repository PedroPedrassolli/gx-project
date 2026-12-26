# ADR 0030: Era DM separada do GX, atrás de uma chave

- **Data:** 25/12/2026
- **Situação:** aceita (GXP-379, GXP-382 e GXP-392). O plano e a demo das telas estão no GXP-375.

## Contexto

Até aqui DM e GX eram uma época só, a do jogo de referência. O Pedro quer a seção da era DM, com os
personagens dela e um deck inicial por época. São vários PRs, e o jogo continua no ar enquanto isso.

## Decisão

1. **Uma chave própria no admin** (`game_settings`, `dm_era`), com as três posições da `new_eras` (ADR
   0026): ninguém, admins e todos. Só vale para quem também vê as novas eras.
2. **O banco já guarda `dm`; quem decide o que aparece é uma regra só**, o `DmEra`. Com a chave fechada
   para quem olha, a carta guardada como DM aparece como GX (`shown`), e buscar o GX traz as duas
   (`stored`). Nenhum lugar compara ou mostra `era` direto do banco.
3. **A época vem do número da carta na Konami** (`cartas_do_dm.yml`): até 6.308 (Machina Force, fim de
   2004) é DM; de 6.310 (Elemental HERO Avian) em diante, GX. São 2.072 cartas do DM e 1.525 do GX. As
   74 que só existem no jogo ou no anime não têm número e ficam no GX, e o apoio tardio ao DM fica na
   época em que saiu. A época de cada pacote está no item 10.
4. **Com a chave fechada, o jogo é igual ao de antes.** O `upcoming_content_test.rb` abre todas as
   rotas de leitura com as cartas guardadas como GX e depois como DM, e as respostas têm de ser as
   mesmas.
5. **DM e GX seguem juntos onde separar tiraria algo do jogador:** no conversor (15 dos 90 grupos
   ficariam sem nenhuma carta do DM), nas missões e desafios de "um deck só com cartas de DM e GX", em
   "cartas de cada época" e na montagem automática.
6. **Os personagens do DM ficam num arquivo só deles** (`personagens_dm.yml`). A trilha tem duas
   versões na memória, com e sem eles.
7. **A banlist conta os decks do DM só com a era aberta para todos**, porque ela vale na sala, e a
   carta que um deles solta (ADR 0029) mudaria o jogo de quem ainda não vê a era. Abrir ou fechar a
   chave regrava a banlist na hora (`Catalog::BanlistImport`). Os 20 rivais soltam só duas cartas: *Temple
   of the Kings* (3 cópias, do Odion) e *Exchange of the Spirit* (1, da Ishizu).
8. **Os rivais usam o deck deles num jogo da série, sem afrouxar a banlist** (GXP-380, GXP-381). A revisão da
   página de onde saiu cada lista fica em `fonte`. No lugar da carta que a banlist não deixa entra outra
   da época com papel parecido, no máximo 7 por deck, escritas em `trocas`. Duas listas levavam uma Fusão
   sem os materiais (*St. Joan* e *Labyrinth Tank*) e ganharam os que faltavam. A Rebecca trocou três
   cartas que impedem os ataques por cartas de cura (GXP-387): com elas, 61% dos duelos passavam de 50
   turnos, e agora são 19%.
9. **As quatro lendas fecham a trilha do DM** (GXP-384), nas posições 21 a 24, para quem vê a era; para os
   outros elas seguem no fim da trilha do GX. O grupo delas diz isso em `era_com_dm`, e o prêmio delas,
   escrito em `premio`, é o mesmo de antes. Abrir a chave guarda a liberação da Maga Negra para quem já
   venceu o Jaden, para ninguém perder um personagem que já podia enfrentar.

10. **Com a era aberta, cada pacote só tem cartas da época da aba dele** (GXP-391, GXP-392). Os 50 pacotes do
    jogo de referência misturavam as duas em 42 deles. O `pacotes_por_epoca.yml` diz a aba, a capa e de onde
    vêm as cartas de cada um: são 41 do DM e 38 do GX, 30 deles novos. No banco, `dm_era` em `packs` e em
    `pack_cards` diz se a linha vale sempre (vazio), só com a era aberta ou só com ela fechada, e a loja, a
    coleção, o catálogo, as missões e as receitas leem pela mesma regra (`DmShelf`). As escolhas:
    - o pacote com tema de personagem da Academia fica no GX com o nome dele (o do Chazz, da Alexis, da
      Sadie), e as cartas do DM que estavam ali ganham um pacote com tema do DM;
    - quem já abre o pacote de onde as cartas saíram abre também o novo, o "tenha 50% de tal pacote" vale pela
      conta de antes ou pela de agora, e a contagem da Ultra rara garantida segue no novo até sair a primeira;
    - nenhuma carta fica mais difícil de tirar pelo mesmo DP. O `packs_by_era_test.rb` compara carta por
      carta com os pacotes de antes, e confere a época de cada carta e de cada capa;
    - o pacote da Dona Dorothy é o único que não aparece com a era aberta: sobravam seis cartas do GX nele, que
      foram para o da Sadie.

## A dificuldade dos rivais

Vitórias do deck inicial do DM, com o computador jogando dos dois lados, o do jogador no nível mais fácil
(26/12/2026, 315 duelos por grupo, margem de 5 pontos):

| Amigos | Reino | Castelo | Cidade | Finalistas |
| --- | --- | --- | --- | --- |
| 83% | 70% | 75% | 72% | 44% |

Depois dessa medida, a troca no deck da Rebecca subiu a vitória contra ela de 54% para 69% (80 duelos).

## Consequências

- O teste de ponta a ponta roda com a era aberta só para o admin (`era-dm.spec.ts`): o jogador vê o site de
  sempre, e o admin passa pela loja, pela trilha e por um duelo.
- Uma carta tem época de verdade no banco antes de a era abrir, e abrir ou fechar é um clique.
- O deck só com cartas do DM fica uma época atrás do GX quando a era abre: vencer o GX com ele paga o
  prêmio de uma época de diferença.
- Sala "só DM" existe só com a era aberta para todos, como toda regra de sala.
- Depois da abertura, e de um tempo sem precisar voltar, a chave e o `DmEra` saem.
