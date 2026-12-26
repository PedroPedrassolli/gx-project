# ADR 0026: Novas eras (até o Arc-V)

- **Data:** 22/12/2026
- **Situação:** aceita (GXP-327). A demo das telas está no GXP-326. As eras abriram para todos em 23/12/2026,
  e a chave que as escondia saiu do código em 26/12/2026 (GXP-396).

## Contexto

As cartas do 5D's, do Zexal e do Arc-V entram todas juntas, e só quando tudo estiver testado. A
construção leva meses e muitos PRs. Uma branch separada por tanto tempo traria um merge enorme no
fim, e o jogo continua no ar enquanto isso.

## Decisão

1. **Durante a construção, tudo entrou na `main` atrás de uma chave no admin**, com três posições:
   ninguém, admins e todos. Quem escondia era a API, e um teste abria todas as rotas de leitura para
   nada escapar. Abrir foi um clique, e a chave ficou três dias a mais para dar para voltar atrás.
2. **Hoje o código não sabe o que é uma era nova.** São cinco épocas iguais (`Card::ERAS`): o catálogo é
   um só, público, e o mesmo para todo jogador e toda sala.
3. **As cartas novas ficam num arquivo só delas** (`novas_eras.yml`), gerado do yaml-yugi, com a era
   de cada uma. O pacote que abre com uma parte de todas as cartas continua contando só as do jogo
   de referência.

4. **Uma regra só para a mesa toda**, a de 2008, com as escalas do Pêndulo nos dois cantos das
   magias. O canto só vira zona de Pêndulo quando algum deck do duelo tem carta Pêndulo, e isso fica
   gravado na partida: duelo em andamento e replay antigo não mudam.
5. **O nome Duel Project** (decisão do Pedro em 22/12) entrou no dia da abertura, no site inteiro, nos
   e-mails e no manifesto. No mesmo dia mudaram o endereço (GXP-348), o repositório,
   o canal do Slack e o nome no Jira e no Supabase (GXP-350). Ficam com o nome antigo a chave GXP
   do Jira, que está nas branches e nas automações, e o site de imagens `gx-project-imagens`,
   porque o Cloudflare Pages não renomeia.
6. **Uma trilha de personagens por época**, todas abertas desde o começo. Vencer com um deck
   mais antigo que o do personagem paga 50% a mais por época de diferença; o admin muda essa parte,
   de 0 a 200%.
7. **Os pacotes novos saem de um arquivo de temas** (`temas_dos_pacotes.yml`), escrito à mão: cada
   carta fica no primeiro pacote em que a família dela cabe. A raridade segue a impressa, com as
   mesmas partes dos pacotes do jogo, para o sorteio e a garantia de Ultra rara valerem igual.
8. **A banlist padrão ganha as cartas novas que estão na lista oficial (TCG) de março de 2017.** Trocada em
   24/12/2026 pela de janeiro de 2017, uma só para cartas antigas e novas (ADR 0029).
9. **Robôs duelam toda noite** (*Robôs da noite*, `robos.yml`): 1.000 duelos com cartas sorteadas de
   todas as épocas. A primeira rodada (22/12/2026) achou 3 duelos com problema, corrigidos no GXP-341: um ataque repetido sem fim, a
   pergunta de declarar carta sem opção no catálogo e a procura de grupos lenta da engine (ADR 0001).

## Consequências

- O próximo conteúdo grande pode usar a mesma receita: uma chave, a API como quem esconde, e um PR que
  tira as duas depois da abertura.
- O código e os nomes das cartas ficam à vista no GitHub, porque o repositório é público.
- A linha do bônus por época fica em Valores do jogo, no admin (`era_bonus`).
