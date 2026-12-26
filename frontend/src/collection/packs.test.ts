import { test } from "node:test";
import assert from "node:assert/strict";
import type { Pack } from "../catalog/api.ts";
import type { EraId } from "../eras/eras.ts";
import { countText, isComplete, missingText, shelf, shelfFilters, shelfQuery } from "./packs.ts";

const pack = (id: number, name: string, era: EraId): Pack => ({
  id,
  name,
  era,
  position: id,
  card_count: 10,
});
const row = (id: number, owned: number, cards = 10) => ({
  id,
  owned,
  cards,
  percent: cards ? (owned * 100) / cards : 0,
});
const PACKS = [
  pack(1, "Monstros de Iniciante", "gx"),
  pack(2, "Águas Furiosas", "gx"),
  pack(3, "Corda e Engrenagem", "zexal"),
  pack(4, "Hora da Fusão!", "gx"),
];
const PROGRESS = [row(1, 10), row(2, 2), row(3, 9), row(4, 0, 40)];
const ALL = shelfFilters(new URLSearchParams());
const ids = (filters: Partial<typeof ALL>, progress = PROGRESS) =>
  shelf(PACKS, progress, { ...ALL, ...filters }).map((item) => item.id);

test("a estante começa pelo pacote mais perto de completar, e os completos vão para o fim", () => {
  assert.deepEqual(ids({}), [3, 2, 4, 1]);
});

test("sem nenhuma carta, a estante fica na ordem do jogo", () => {
  assert.deepEqual(ids({}, [row(4, 0, 40), row(2, 0), row(1, 0), row(3, 0)]), [1, 2, 3, 4]);
});

test("as outras ordens são a do jogo e a de quem tem mais cartas faltando", () => {
  assert.deepEqual(ids({ sort: "jogo" }), [1, 2, 3, 4]);
  assert.deepEqual(ids({ sort: "faltam" }), [4, 2, 3, 1]);
});

test("a busca não liga para acento nem maiúscula, e soma com a época", () => {
  assert.deepEqual(ids({ q: " aguas " }), [2]);
  assert.deepEqual(ids({ era: "zexal" }), [3]);
  assert.deepEqual(ids({ era: "dm" }), []);
  assert.deepEqual(ids({ q: "aguas", era: "zexal" }), []);
});

test("pacote sem carta ou fora do catálogo não entra na estante", () => {
  assert.deepEqual(ids({}, [row(1, 0, 0), row(2, 1), row(99, 5)]), [2]);
});

test("o texto diz quantas faltam, no singular quando é uma só", () => {
  assert.equal(missingText(row(1, 3)), "Faltam 7");
  assert.equal(missingText(row(1, 9)), "Falta 1");
  assert.equal(missingText(row(1, 0, 3447)), "Faltam 3.447");
  assert.equal(missingText(row(1, 10)), "Completo");
  assert.equal(isComplete(row(1, 0, 0)), false);
});

test("a contagem fala dos completos só quando há algum", () => {
  assert.equal(countText([]), "0 pacotes");
  assert.equal(countText([row(1, 3)]), "1 pacote");
  assert.equal(countText([row(1, 10), row(2, 3)]), "2 pacotes, 1 completo");
  assert.equal(countText([row(1, 10), row(2, 10)]), "2 pacotes, 2 completos");
});

test("os filtros da estante vão e voltam do endereço, e valor inventado é ignorado", () => {
  const filters = { q: "fusão", era: "gx", sort: "faltam" } as const;
  assert.deepEqual(shelfFilters(new URLSearchParams(shelfQuery(filters))), filters);
  assert.deepEqual(shelfFilters(new URLSearchParams("epoca=marte&ordem=toString")), ALL);
});
