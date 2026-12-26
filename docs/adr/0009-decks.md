# ADR 0009: Decks na API

- **Data:** 08/11/2026
- **Situação:** aceita (GXP-34).

## Contexto

O escopo pede vários decks por conta, validação ao vivo no front e definitiva no backend,
e importar e exportar em texto e no formato `.ydk` (3.3 e 5.6). Não diz se um deck
inválido pode ser salvo, nem como é o formato de texto, nem como a Destiny viaja.

## Decisão

1. **Deck inválido pode ser salvo, como rascunho.** Montar um deck leva tempo, e o
   jogador sai e volta. Toda resposta com um deck traz `errors` (as mensagens do
   `Decks::Validator`) e `valid`. Quem barra é quem usa: sala e fila (F3 e F5) só aceitam
   deck válido. O que a tabela não aceita continua barrado ao salvar: seção que não existe,
   menos de 1 ou mais de 3 cópias numa linha e carta fora do pool. Cada conta tem até 50
   decks, para o banco grátis não crescer sem limite.
2. **Linhas:** uma por carta e seção, com a quantidade e a marca de Destiny. Salvar troca
   todas as linhas do deck de uma vez. Carta repetida na mesma seção do pedido é somada.
3. **`.ydk`** (YGOPro e EDOPro): um código por cópia, nas seções `#main` e `#extra`, e
   um `!side` vazio no fim, que os programas esperam. Exporta o passcode; carta do anime, que não tem passcode, vai com o código do
   script da engine. O formato não tem Destiny: exportar perde a marca, importar vem sem.
   O código de uma arte alternativa vale pela carta original (`CardDatabase#other_arts`).
4. **Texto** (nosso): título da seção (`Main Deck`, `Extra Deck`), depois uma
   linha por carta, `3 Dark Magician`, com ` (Destiny)` no fim quando for o caso. Ao
   importar, aceita `3x`, título sem "Deck", nome em inglês ou em português, sem diferenciar
   maiúsculas. Linha que não deu para ler vira aviso com o número da linha.
   Nos dois formatos, quem decide entre Main e Extra ao importar é o tipo da carta
   (Fusão, Sincro e Xyz vão no Extra), e não a seção do arquivo, que muitas vezes vem sem
   título ou trocada (GXP-369).
5. **Importar não falha por pouco.** Carta fora do pool fica de fora e mais de 3 cópias
   viram 3, com um aviso para cada coisa; o deck é criado com o resto (deck de outro jogo
   costuma ter cartas que não existem aqui).
6. **Rotas:** `GET /api/decks` (lista), `GET /api/decks/:id`, `POST /api/decks`,
   `PATCH /api/decks/:id`, `DELETE /api/decks/:id`, `POST /api/decks/validate` (valida sem
   salvar), `POST /api/decks/import` (cria a partir do arquivo: `{ name, kind, content }`,
   com `kind` igual a `ydk` ou `text`) e `GET /api/decks/:id/export.ydk` ou `.txt` (baixa o
   arquivo). Só o dono vê e mexe.
7. **Pedido fora do formato (revisão de 08/11/2026):** `cards` precisa ser uma lista de até
   200 objetos (um deck cheio tem 75 cartas); outra coisa volta 422 e não apaga as cartas do
   deck. `card_id` e `quantity` que não são inteiros viram 0, que a validação recusa. O
   arquivo importado vai até 50 KB (um `.ydk` cheio tem uns 1,5 KB).
8. **Carta nova no baú (GXP-42, F4):** "nova" é a carta que o jogador ganhou (loja, missão
   ou conversor) e ainda não abriu no baú, como no jogo de referência. Fica em
   `collection_cards.seen_at` (vazio = nova); ganhar mais cópias de uma carta que ele já tem
   não a faz nova de novo. O deck inicial chega visto, e as cartas que já existiam na
   migração contam como vistas. Abrir o detalhe marca a carta (`POST /api/collection/seen`
   com `card_ids`); "Marcar todas como vistas" manda sem a lista. O baú avisa quantas são
   novas, filtra "só as novas" (a lista do momento em que o filtro foi ligado, para a carta
   aberta não sumir) e ordena pela data de obtenção ("Mais recentes primeiro").
9. **Sem Side Deck (GXP-125, 22/11/2026):** sem melhor de 3, o Side não tem uso. O deck tem
   só Main e Extra, e as linhas de Side que existiam foram apagadas (as cartas continuam na
   coleção). Importar deixa de fora o Side do `.ydk` e do texto, com um aviso só (o `Decks::Import`;
   os formatos continuam lendo e escrevendo a seção, como os outros programas).

10. **Um deck inicial por época (GXP-376, 26/12/2026):** com a era DM aberta, a conta nova começa
   com o deck do DM, e os outros quatro esperam na aba da época deles, em Personagens. Conta que
   já existe não perde nada e pode receber os cinco. `POST /api/starter_decks` (`{ era }`) soma as
   cartas na coleção, cria o deck e guarda a entrega em `starter_deck_receipts`, com a conta
   travada e um índice único por conta e época: dois toques ou duas abas recebem um deck só, e
   pedir de novo devolve o mesmo. Com a chave fechada, a conta nova recebe o deck de sempre.

## Consequências

- O front mostra os erros ao vivo com a mesma regra e pode salvar a qualquer momento.
- Validar um deck custa 4 consultas (linhas, cartas, banlist e coleção), feitas a cada
  leitura: decks são poucos por conta.
