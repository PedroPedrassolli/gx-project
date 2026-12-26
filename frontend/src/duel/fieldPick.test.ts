import { test } from "node:test";
import assert from "node:assert/strict";
import { chosenPlaces, pickIndexAt, picksOne, withPick } from "./fieldPick.ts";

const TRIBUTE = {
  type: "select_tribute",
  player: 0,
  min: 1,
  max: 2,
  cards: [
    { code: 46986414, controller: 0, location: 4, sequence: 0 },
    { code: 89631139, controller: 0, location: 4, sequence: 3 },
  ],
};

test("a carta tocada na mesa vira o índice da carta na escolha", () => {
  assert.equal(pickIndexAt(TRIBUTE, "0-4-3"), 1);
  assert.equal(pickIndexAt(TRIBUTE, "0-4-1"), -1);
  assert.equal(pickIndexAt({ ...TRIBUTE, type: "select_idlecmd" }, "0-4-3"), -1);
  assert.equal(pickIndexAt(undefined, "0-4-3"), -1);
});

test("tocar marca a carta: troca quando é uma só, soma quando são várias", () => {
  assert.deepEqual(withPick([0], 1, true), [1]);
  assert.deepEqual(withPick([0], 1, false), [0, 1]);
  assert.deepEqual(withPick([0, 1], 1, false), [0, 1]);
});

test("as cartas escolhidas viram os lugares delas na mesa", () => {
  assert.deepEqual([...chosenPlaces(TRIBUTE, [1])], ["0-4-3"]);
  assert.deepEqual([...chosenPlaces(TRIBUTE, [])], []);
  assert.deepEqual([...chosenPlaces({ ...TRIBUTE, type: "select_idlecmd" }, [0])], []);
  assert.deepEqual([...chosenPlaces(undefined, [0])], []);
});

test("escolha de uma carta só troca; soma de níveis aceita várias mesmo com máximo 1", () => {
  assert.equal(picksOne({ ...TRIBUTE, max: 1 }), true);
  assert.equal(picksOne(TRIBUTE), false);
  assert.equal(picksOne({ ...TRIBUTE, type: "select_sum", max: 1 }), false);
});
