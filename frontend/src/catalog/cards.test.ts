import { test } from "node:test";
import assert from "node:assert/strict";
import {
  EMPTY_FILTERS,
  cardText,
  filtersChanged,
  frame,
  imageUrl,
  matches,
  plain,
  sortCards,
  typeLine,
  type CardSummary,
} from "./cards.ts";
import { ATTRIBUTES, label } from "./labels.ts";
import { filtersFromQuery, filtersQuery } from "./query.ts";

const cards: CardSummary[] = [
  {
    id: 1,
    name: "Dark Magician",
    name_pt: "Mago Negro",
    card_type: "Monster",
    attribute: "DARK",
    race: "Spellcaster",
    monster_types: ["Normal"],
    level: 7,
    atk: 2500,
    def: 2100,
  },
  {
    id: 2,
    name: "Pot of Greed",
    name_pt: "Pote da Ganância",
    card_type: "Spell",
    property: "Normal",
    banlist: "forbidden",
  },
  {
    id: 3,
    name: "The Wicked Avatar",
    card_type: "Monster",
    attribute: "DARK",
    race: "Fiend",
    monster_types: ["Effect"],
    level: 10,
    def: 0,
  },
  {
    id: 4,
    name: "Stardust Dragon",
    name_pt: "Dragão da Poeira Estelar",
    card_type: "Monster",
    attribute: "WIND",
    race: "Dragon",
    monster_types: ["Synchro", "Effect"],
    level: 8,
    atk: 2500,
    def: 2000,
  },
];
const names = (list: CardSummary[]) => list.map((card) => card.name);
const filter = (changes: Partial<typeof EMPTY_FILTERS>) =>
  names(cards.filter((card) => matches(card, { ...EMPTY_FILTERS, ...changes })));

test("busca pelo nome em português ou em inglês, sem acento e sem caixa", () => {
  assert.equal(plain("Dragão"), "dragao");
  assert.deepEqual(filter({ q: "DRAGAO" }), ["Stardust Dragon"]);
  assert.deepEqual(filter({ q: "magician" }), ["Dark Magician"]);
});

test("filtra por tipo, atributo, raça, tipo de monstro e nível", () => {
  assert.deepEqual(filter({ cardType: "Spell" }), ["Pot of Greed"]);
  assert.deepEqual(filter({ attribute: "DARK", race: "Fiend" }), ["The Wicked Avatar"]);
  assert.deepEqual(filter({ monsterType: "Effect", level: "8" }), ["Stardust Dragon"]);
});

test("a faixa de ATK deixa de fora quem tem ATK ?", () => {
  assert.deepEqual(filter({ atkMin: "2000" }), ["Dark Magician", "Stardust Dragon"]);
  assert.deepEqual(filter({ defMax: "0" }), ["The Wicked Avatar"]);
});

test("ordena pelo nome exibido e pelos números, com quem não tem valor no fim", () => {
  assert.deepEqual(names(sortCards(cards, EMPTY_FILTERS, "pt")), [
    "Stardust Dragon",
    "Dark Magician",
    "Pot of Greed",
    "The Wicked Avatar",
  ]);
  const byAtk = sortCards(cards, { ...EMPTY_FILTERS, sort: "atk", order: "desc" }, "en");
  assert.deepEqual(names(byAtk), [
    "Dark Magician",
    "Stardust Dragon",
    "Pot of Greed",
    "The Wicked Avatar",
  ]);
});

test("escolhe a moldura e traduz os valores", () => {
  assert.deepEqual(cards.map(frame), ["normal", "spell", "effect", "synchro"]);
  assert.equal(label(ATTRIBUTES, "DARK"), "TREVAS");
  assert.equal(label(ATTRIBUTES, "NEW"), "NEW");
});

test("monta a linha de tipo em português", () => {
  assert.deepEqual(cards.map(typeLine), [
    "Mago / Normal",
    "Magia Normal",
    "Demônio / Efeito",
    "Dragão / Sincro / Efeito",
  ]);
  assert.equal(
    typeLine({ id: 5, name: "Sogen", card_type: "Spell", property: "Field" }),
    "Magia de Campo",
  );
});

test("a ficha tem moldura e tipo próprios", () => {
  const token = {
    id: -73915052,
    name: "Sheep Token",
    card_type: "Monster" as const,
    race: "Beast",
    monster_types: ["Token"],
  };
  assert.equal(frame(token), "token");
  assert.equal(typeLine(token), "Besta / Ficha");
});

test("mostra o texto no idioma escolhido e avisa quando o português falta ou não é oficial", () => {
  const card = { id: 1, name: "Pot", text: "Draw 2 cards.", source: "" };
  assert.deepEqual(cardText(card, "en"), { text: "Draw 2 cards." });
  assert.deepEqual(cardText(card, "pt"), {
    text: "Draw 2 cards.",
    note: "Sem texto em português: este é o texto em inglês.",
  });
  assert.deepEqual(cardText({ ...card, text_pt: "Compre 2 cards." }, "pt"), {
    text: "Compre 2 cards.",
  });
  assert.deepEqual(
    cardText({ ...card, text_pt: "Compre 2 cards.", text_pt_unofficial: true }, "pt"),
    {
      text: "Compre 2 cards.",
      note: "Tradução não oficial, feita pelo GX Project.",
    },
  );
});

test("a imagem vem do site das imagens, no tamanho pedido", () => {
  assert.equal(
    imageUrl(46986414, "p"),
    "https://gx-project-imagens.pages.dev/cards/p/46986414.webp",
  );
  assert.equal(
    imageUrl(46986414, "g"),
    "https://gx-project-imagens.pages.dev/cards/g/46986414.webp",
  );
});

test("só há o que limpar com algum filtro ou pacote fora do padrão", () => {
  assert.equal(filtersChanged(EMPTY_FILTERS, ""), false);
  assert.equal(filtersChanged({ ...EMPTY_FILTERS, q: "mago" }, ""), true);
  assert.equal(filtersChanged({ ...EMPTY_FILTERS, sort: "atk" }, ""), true);
  assert.equal(filtersChanged(EMPTY_FILTERS, "7"), true);
});

test("filtra pela banlist", () => {
  assert.deepEqual(filter({ banlist: "forbidden" }), ["Pot of Greed"]);
  assert.deepEqual(filter({ banlist: "limited" }), []);
});

test("os filtros vão para o endereço só quando mudam, e voltam iguais", () => {
  const filters = {
    ...EMPTY_FILTERS,
    q: "mago",
    banlist: "limited",
    atkMin: "1500",
    sort: "atk" as const,
    order: "desc" as const,
  };
  const query = new URLSearchParams(
    Object.entries(filtersQuery(filters)).filter(([, value]) => value !== ""),
  );
  assert.equal(query.toString(), "busca=mago&atk-min=1500&banlist=limited&ordem=atk&sentido=desc");
  assert.deepEqual(filtersFromQuery(query), filters);
});

test("ordem desconhecida no endereço volta para o padrão", () => {
  const filters = filtersFromQuery(new URLSearchParams("ordem=preco&sentido=para-cima&nivel=4"));
  assert.deepEqual(filters, { ...EMPTY_FILTERS, level: "4" });
});
