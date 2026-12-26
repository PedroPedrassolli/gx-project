# ADR 0030: Era DM separada do GX

- **Data:** 25/12/2026
- **Situação:** aceita (GXP-379, GXP-382 e GXP-392). O plano e a demo das telas estão no GXP-375. A era abriu
  para todos em 26/12/2026 (GXP-395), e a chave que a escondia saiu do código no mesmo dia (GXP-396).

## Contexto

Até aqui DM e GX eram uma época só, a do jogo de referência. O Pedro quer a seção da era DM, com os
personagens dela e um deck inicial por época. São vários PRs, e o jogo continua no ar enquanto isso.

## Decisão

1. **A época vem do número da carta na Konami** (`cartas_do_dm.yml`): até 6.308 (Machina Force, fim de
   2004) é DM; de 6.310 (Elemental HERO Avian) em diante, GX. São 2.072 cartas do DM e 1.525 do GX. As
   74 que só existem no jogo ou no anime não têm número e ficam no GX, e o apoio tardio ao DM fica na
   época em que saiu. A época de cada pacote está no item 6.
2. **DM e GX seguem juntos onde separar tiraria algo do jogador:** no conversor (15 dos 90 grupos
   ficariam sem nenhuma carta do DM), nas missões e desafios de "um deck só com cartas de DM e GX", em
   "cartas de cada época" e na montagem automática.
3. **Os 20 rivais novos ficam num arquivo só deles** (`personagens_dm.yml`) e contam na banlist como todo
   personagem (ADR 0029). Eles soltam só duas cartas: *Temple of the Kings* (3 cópias, do Odion) e *Exchange
   of the Spirit* (1, da Ishizu).
4. **Os rivais usam o deck deles num jogo da série, sem afrouxar a banlist** (GXP-380, GXP-381). A revisão da
   página de onde saiu cada lista fica em `fonte`. No lugar da carta que a banlist não deixa entra outra
   da época com papel parecido, no máximo 7 por deck, escritas em `trocas`. Duas listas levavam uma Fusão
   sem os materiais (*St. Joan* e *Labyrinth Tank*) e ganharam os que faltavam. A Rebecca trocou três
   cartas que impedem os ataques por cartas de cura (GXP-387): com elas, 61% dos duelos passavam de 50
   turnos, e agora são 19%.
5. **As quatro lendas fecham a trilha do DM** (GXP-384), nas posições 21 a 24. O prêmio delas, escrito em
   `premio`, é o mesmo de quando estavam no fim da trilha do GX. A abertura guardou a liberação da Maga Negra
   de quem já tinha vencido o Jaden, para ninguém perder um personagem que já podia enfrentar.

6. **Cada pacote só tem cartas da época da aba dele** (GXP-391, GXP-392). Os 50 pacotes do jogo de referência
    misturavam as duas em 42 deles. O `pacotes_por_epoca.yml` diz a aba, a capa e de onde vêm as cartas de
    cada um: são 41 do DM e 38 do GX, 30 deles novos. As escolhas:
    - o pacote com tema de personagem da Academia fica no GX com o nome dele (o do Chazz, da Alexis, da
      Sadie), e as cartas do DM que estavam ali ganham um pacote com tema do DM;
    - quem já abre o pacote de onde as cartas saíram abre também o novo (`packs.sources`), e a contagem da Ultra
      rara garantida segue no novo até sair a primeira;
    - nenhuma carta ficou mais difícil de tirar pelo mesmo DP: na troca, cada uma foi comparada com os pacotes de
      antes. O `packs_by_era_test.rb` confere a época de cada carta e de cada capa;
    - o pacote da Dona Dorothy saiu da loja: sobravam seis cartas do GX nele, que foram para o da Sadie. Ele
      continua no banco, sem cartas, pelo histórico de quem já abriu.

## A dificuldade dos rivais

Vitórias do deck inicial do DM, com o computador jogando dos dois lados, o do jogador no nível mais fácil
(26/12/2026, 315 duelos por grupo, margem de 5 pontos):

| Amigos | Reino | Castelo | Cidade | Finalistas |
| --- | --- | --- | --- | --- |
| 83% | 70% | 75% | 72% | 44% |

Depois dessa medida, a troca no deck da Rebecca subiu a vitória contra ela de 54% para 69% (80 duelos).

## Consequências

- O deck só com cartas do DM fica uma época atrás do GX: vencer o GX com ele paga o prêmio de uma época de
  diferença.
- A sala pode ser só de cartas do DM.
- O teste de ponta a ponta (`era-dm.spec.ts`) passa pela loja, pela trilha e por um duelo da era.
