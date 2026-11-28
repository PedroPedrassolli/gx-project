import { test } from "node:test";
import assert from "node:assert/strict";
import { actionablePlaces, targetPlaces } from "./actionable.ts";

test("actionablePlaces junta a carta e a pilha de cada lista da pergunta", () => {
  const places = actionablePlaces({
    type: "select_idlecmd",
    player: 0,
    summonable: [{ code: 1, controller: 0, location: 2, sequence: 0 }],
    activatable: [{ code: 2, controller: 0, location: 16, sequence: 3 }],
    to_bp: true,
  });
  assert.deepEqual([...places].sort(), ["0-16", "0-16-3", "0-2", "0-2-0"]);
});

test("sem pergunta, nada brilha", () => {
  assert.equal(actionablePlaces(undefined).size, 0);
});

test("targetPlaces marca os alvos do último elo da corrente, e a pilha onde estão", () => {
  const link = { code: 1, controller: 1, location: 8, sequence: 0, position: 1 };
  const chain = [
    { ...link, link: 1, targets: [{ controller: 0, location: 4, sequence: 1 }] },
    { ...link, link: 2, targets: [{ controller: 0, location: 16, sequence: 2 }] },
  ];
  assert.deepEqual([...targetPlaces(chain)].sort(), ["0-16", "0-16-2"]);
  assert.equal(targetPlaces([]).size, 0);
});
