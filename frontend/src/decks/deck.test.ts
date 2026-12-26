import { test } from "node:test";
import assert from "node:assert/strict";
import type { CardSummary } from "../catalog/api.ts";
import {
  addBlocked,
  deckErrors,
  deckOrder,
  deckSizeProblem,
  deckStatus,
  drawHand,
  editDeck,
  lastUsedDeck,
  cardFacts,
  groupCount,
  levelCounts,
  sectionCount,
  typeCounts,
  typeGroups,
  type DeckRow,
  extraGroups,
  goesToExtra,
  startingRows,
} from "./deck.ts";
import { newestEra, type EraId } from "../eras/eras.ts";

const cards = new Map<number, CardSummary>(
  [
    ...Array.from({ length: 21 }, (_, i) => ({
      id: i + 1,
      name: `Monstro ${i + 1}`,
      monster_types: ["Normal"],
    })),
    { id: 100, name: "Herói de Fusão", monster_types: ["Fusion", "Effect"] },
    ...Array.from({ length: 5 }, (_, i) => ({
      id: 101 + i,
      name: `Fusão ${i + 2}`,
      monster_types: ["Fusion"],
    })),
    { id: 50, name: "Pote", banlist: "forbidden" as const },
    { id: 51, name: "Raio", banlist: "limited" as const },
  ].map((card) => [card.id, card]),
);
const owned = new Map([...cards.keys()].map((id) => [id, 3]));
const row = (card_id: number, section: DeckRow["section"], quantity: number, destiny = false) => ({
  card_id,
  section,
  quantity,
  destiny,
});
const mainDeck = (copies = 2) => Array.from({ length: 20 }, (_, i) => row(i + 1, "main", copies));
const errors = (rows: DeckRow[], have = owned) => deckErrors(rows, cards, have, "en");

test("deck de 40 no Main, sem Extra, é válido", () => {
  assert.deepEqual(errors(mainDeck()), []);
  assert.equal(sectionCount(mainDeck(), "main"), 40);
});

test("avisa o tamanho errado de cada seção", () => {
  const extra = [
    ...Array.from({ length: 5 }, (_, i) => row(100 + i, "extra", 3)),
    row(105, "extra", 1),
  ];

  assert.deepEqual(errors([...mainDeck().slice(1), ...extra]), [
    "O Main Deck precisa ter de 40 a 60 cartas (tem 38).",
    "O Extra Deck pode ter até 15 cartas (tem 16).",
  ]);
});

test("as mesmas regras do backend, com as mesmas mensagens", () => {
  const rows = [
    ...mainDeck().slice(1),
    row(1, "main", 4),
    row(50, "main", 1),
    row(51, "main", 2),
    row(100, "main", 1),
    row(100, "extra", 1, true),
    row(2, "extra", 1),
  ];
  const have = new Map(owned).set(1, 4).set(3, 1);

  assert.deepEqual(errors(rows, have), [
    "Herói de Fusão vai no Extra Deck, e não no Main.",
    "Herói de Fusão só pode ser Destiny no Main Deck.",
    "Monstro 1: no máximo 3 cópias somando Main e Extra (tem 4).",
    "Monstro 2 vai no Main Deck, e não no Extra.",
    "Monstro 3: você tem 1 e o deck usa 2.",
    "Pote está proibida.",
    "Raio é limitada: no máximo 1 cópia (tem 2).",
  ]);
});

test("adicionar soma na linha da seção e para em 3 cópias da carta no deck todo", () => {
  let rows: DeckRow[] = [];
  rows = editDeck(rows, { type: "add", cardId: 1, section: "main" });
  rows = editDeck(rows, { type: "add", cardId: 1, section: "main" });
  rows = editDeck(rows, { type: "add", cardId: 1, section: "extra" });
  rows = editDeck(rows, { type: "add", cardId: 1, section: "extra" });

  assert.deepEqual(rows, [row(1, "main", 2), row(1, "extra", 1)]);
});

test("tirar diminui e apaga a linha que chega a zero", () => {
  const rows = editDeck([row(1, "main", 2), row(2, "main", 1)], {
    type: "remove",
    cardId: 2,
    section: "main",
  });

  assert.deepEqual(editDeck(rows, { type: "remove", cardId: 1, section: "main" }), [
    row(1, "main", 1),
  ]);
});

test("marca e desmarca a Destiny da carta no Main", () => {
  const rows = editDeck([row(1, "main", 2)], { type: "destiny", cardId: 1 });

  assert.deepEqual(rows, [row(1, "main", 2, true)]);
  assert.deepEqual(editDeck(rows, { type: "destiny", cardId: 1 }), [row(1, "main", 2)]);
});

test("o baú diz por que não dá para pôr mais uma: 3 cópias no deck ou a seção cheia", () => {
  const three = [row(100, "main", 1), row(100, "extra", 2)];
  assert.equal(addBlocked(three, 100, "main"), "Já tem 3 no deck.");
  assert.equal(addBlocked(three, 100, "extra"), "Já tem 3 no deck.");

  const full = Array.from({ length: 20 }, (_, i) => row(i + 1, "main", 3));
  assert.equal(addBlocked(full, 21, "main"), "Main Deck cheio.");
  assert.equal(addBlocked(full, 100, "extra"), undefined);
  const fullExtra = Array.from({ length: 5 }, (_, i) => row(101 + i, "extra", 3));
  assert.equal(addBlocked(fullExtra, 100, "extra"), "Extra Deck cheio.");
  assert.equal(addBlocked([], 50, "main"), undefined);
});

test("seção cheia não cresce, nem pelo botão, nem arrastando", () => {
  const full = Array.from({ length: 20 }, (_, i) => row(i + 1, "main", 3));

  assert.deepEqual(editDeck(full, { type: "add", cardId: 21, section: "main" }), full);
});

test("a contagem já diz quando o deck não duela, antes de ir ao servidor", () => {
  assert.equal(deckSizeProblem({ main: 40, extra: 15 }), undefined);
  assert.equal(
    deckSizeProblem({ main: 3, extra: 0 }),
    "O Main Deck tem 3 cartas: precisa ter de 40 a 60.",
  );
  assert.equal(
    deckSizeProblem({ main: 40, extra: 16 }),
    "O Extra Deck tem 16 cartas: pode ter até 15.",
  );
});

const typed = new Map<number, CardSummary>(
  [
    { id: 1, name: "Zebra", card_type: "Monster" as const },
    { id: 2, name: "Armadilha", card_type: "Trap" as const },
    { id: 3, name: "Alfa", card_type: "Monster" as const },
    { id: 4, name: "Magia", card_type: "Spell" as const },
    { id: 5, name: "Herói", card_type: "Monster" as const, monster_types: ["Fusion"] },
  ].map((card) => [card.id, card]),
);

test("o resumo da seção conta monstros, magias e armadilhas", () => {
  const rows = [row(1, "main", 3), row(2, "main", 1), row(4, "main", 2), row(5, "extra", 2)];

  assert.deepEqual(typeCounts(rows, typed, "main"), { Monster: 3, Spell: 2, Trap: 1 });
  assert.deepEqual(typeCounts(rows, typed, "extra"), { Monster: 2, Spell: 0, Trap: 0 });
});

test("a grade do deck põe monstros, magias e armadilhas, cada grupo pelo nome", () => {
  const rows = [row(2, "main", 1), row(4, "main", 1), row(1, "main", 1), row(3, "main", 1)];

  assert.deepEqual(
    deckOrder(rows, typed, "en").map((item) => item.card_id),
    [3, 1, 4, 2],
  );
});

test("a grade do deck junta as cartas por tipo, com a soma de cópias, e as sem tipo por último", () => {
  const list = deckOrder(
    [
      row(2, "main", 1),
      row(4, "main", 2),
      row(1, "main", 3),
      row(3, "main", 1),
      row(99, "main", 1),
    ],
    typed,
    "en",
  );
  const groups = typeGroups(list, typed);

  assert.deepEqual(
    groups.map((group) => [group.title, group.rows.map((item) => item.card_id), groupCount(group)]),
    [
      ["Monstros", [3, 1], 4],
      ["Magias", [4], 2],
      ["Armadilhas", [2], 1],
      ["Outras", [99], 1],
    ],
  );
  assert.deepEqual(
    typeGroups([row(4, "main", 1)], typed).map((group) => group.title),
    ["Magias"],
  );
  assert.deepEqual(typeGroups([], typed), []);
});

test("testar a mão sorteia 5 cartas só do Main Deck, sem passar das cópias de cada uma", () => {
  const rows = [row(1, "main", 3), row(4, "main", 2), row(2, "main", 1), row(5, "extra", 3)];
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  for (let round = 0; round < 50; round += 1) {
    const hand = drawHand(rows, random);
    assert.equal(hand.length, 5);
    assert.ok(hand.every((id) => [1, 4, 2].includes(id)));
    assert.ok(hand.filter((id) => id === 1).length <= 3);
    assert.ok(hand.filter((id) => id === 4).length <= 2);
    assert.ok(hand.filter((id) => id === 2).length <= 1);
  }
  assert.deepEqual(
    drawHand(rows, () => 0.999),
    [1, 1, 1, 4, 4],
  );
  assert.deepEqual(
    drawHand([row(1, "main", 2), row(5, "extra", 1)], () => 0.999),
    [1, 1],
  );
  assert.deepEqual(
    drawHand([], () => 0.5),
    [],
  );
});

test("o resumo da carta no painel do deck diz atributo, nível e ATK/DEF, ou o tipo da magia", () => {
  assert.equal(
    cardFacts({
      id: 1,
      name: "Sparkman",
      card_type: "Monster",
      attribute: "LIGHT",
      level: 4,
      atk: 1600,
      def: 1400,
    }),
    "Luz · Nível 4 · ATK 1600 / DEF 1400",
  );
  assert.equal(
    cardFacts({ id: 2, name: "Água", card_type: "Monster", attribute: "WATER", level: 1 }),
    "Água · Nível 1 · ATK ? / DEF ?",
  );
  assert.equal(
    cardFacts({ id: 3, name: "Tufão", card_type: "Spell", property: "Quick-Play" }),
    "Magia Rápida",
  );
  assert.equal(
    cardFacts({ id: 4, name: "Força", card_type: "Trap", property: "Normal" }),
    "Armadilha Normal",
  );
});

test("o selo de cada deck da lista diz se vale, quantas cartas faltam ou sobram e o tamanho", () => {
  const deck = (main: number, extra: number, valid?: boolean) => ({
    id: 1,
    counts: { main, extra },
    valid,
  });

  assert.deepEqual(deckStatus(deck(40, 6, true)), {
    ok: true,
    label: "Válido",
    sizes: "40 no Main · 6 no Extra",
  });
  assert.deepEqual(deckStatus(deck(37, 0, false)), {
    ok: false,
    label: "Faltam 3 cartas",
    sizes: "37 no Main",
  });
  assert.equal(deckStatus(deck(39, 0)).label, "Faltam 1 carta");
  assert.equal(deckStatus(deck(62, 0, false)).label, "2 cartas a mais");
  assert.equal(deckStatus(deck(45, 1, false)).label, "Precisa de ajuste");
  assert.equal(deckStatus(deck(45, 1)).label, "Válido");
});

test("o último deck usado é o do duelo mais recente; sem duelo, nenhum", () => {
  const decks = [
    { id: 1, counts: { main: 40, extra: 0 }, last_used_at: "2026-12-18T21:00:00Z" },
    { id: 2, counts: { main: 40, extra: 0 }, last_used_at: null },
    { id: 3, counts: { main: 40, extra: 0 }, last_used_at: "2026-12-19T09:30:00Z" },
    { id: 4, counts: { main: 40, extra: 0 } },
  ];

  assert.equal(lastUsedDeck(decks), 3);
  assert.equal(lastUsedDeck(decks.slice(0, 2)), 1);
  assert.equal(lastUsedDeck([decks[1], decks[3]].filter((deck) => deck !== undefined)), undefined);
});

test("o resumo conta os monstros do Main por faixa de nível, só as que têm algum", () => {
  const leveled = new Map<number, CardSummary>(
    [
      { id: 1, name: "Pequeno", card_type: "Monster" as const, level: 4 },
      { id: 2, name: "Médio", card_type: "Monster" as const, level: 5 },
      { id: 3, name: "Grande", card_type: "Monster" as const, level: 8 },
      { id: 4, name: "Fusão", card_type: "Monster" as const, level: 6 },
      { id: 5, name: "Magia", card_type: "Spell" as const },
    ].map((card) => [card.id, card]),
  );
  const rows = [row(1, "main", 3), row(3, "main", 2), row(4, "extra", 2), row(5, "main", 3)];

  assert.deepEqual(levelCounts(rows, leveled), [
    { label: "Nível 1 a 4", count: 3 },
    { label: "Nível 7 ou mais", count: 2 },
  ]);
  assert.deepEqual(levelCounts([...rows, row(2, "main", 1)], leveled)[1], {
    label: "Nível 5 e 6",
    count: 1,
  });
  assert.deepEqual(levelCounts([row(5, "main", 3)], leveled), []);
});

test("o Extra separa Fusão, Sincro e Xyz, só os que o deck tem", () => {
  const extra = (id: number, type: string): CardSummary => ({
    id,
    name: type,
    card_type: "Monster",
    monster_types: [type],
  });
  const rows = [1, 2, 3].map((card_id) => ({
    card_id,
    section: "extra" as const,
    quantity: 1,
    destiny: false,
  }));
  const deck = new Map(
    ["Fusion", "Synchro", "Xyz"].map((type, index) => [index + 1, extra(index + 1, type)]),
  );
  const groups = (list = rows) =>
    extraGroups(list, deck).map((group) => [group.title, group.rows.map((row) => row.card_id)]);

  assert.deepEqual(groups(), [
    ["Fusão", [1]],
    ["Sincro", [2]],
    ["Xyz", [3]],
  ]);
  assert.deepEqual(groups(rows.slice(1, 2)), [["Sincro", [2]]]);
  assert.equal(goesToExtra(extra(3, "Xyz")), true);
});

test("a época do deck é a da carta mais nova dele; sem carta, nenhuma", () => {
  const card = (era: EraId): CardSummary => ({ id: 1, name: "Carta", era });
  assert.equal(newestEra([card("gx"), card("zexal"), undefined, card("5ds")]), "zexal");
  assert.equal(newestEra([undefined]), undefined);
});

test("a montagem começa com todas as cópias que a pessoa pode usar, e uma só no Extra", () => {
  const start = (id: number, owned: number) => {
    const card = cards.get(id);
    assert.ok(card);
    return startingRows(card, owned);
  };
  assert.deepEqual(start(1, 2), [{ card_id: 1, section: "main", quantity: 2, destiny: false }]);
  assert.equal(start(1, 5)[0]?.quantity, 3);
  assert.equal(start(51, 3)[0]?.quantity, 1);
  assert.deepEqual(start(100, 3), [
    { card_id: 100, section: "extra", quantity: 1, destiny: false },
  ]);
});
