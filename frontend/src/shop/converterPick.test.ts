import assert from "node:assert/strict";
import { test } from "node:test";
import { keepWithin, pickSpares, spareAfterKeeping } from "./converterPick.ts";

test("guardar mais cópias tira das repetidas o que passa do que o deck já usa", () => {
  assert.equal(spareAfterKeeping({ quantity: 4, kept: 1 }, 1), 4);
  assert.equal(spareAfterKeeping({ quantity: 4, kept: 1 }, 3), 2);
  assert.equal(spareAfterKeeping({ quantity: 2, kept: 3 }, 2), 2);
  assert.equal(spareAfterKeeping({ quantity: 2, kept: 1 }, 3), 0);
});

test("escolher N pega primeiro as cartas com mais repetidas, sem passar do que cada uma tem", () => {
  const rows = [
    { id: 1, name: "Mago Negro", spare: 3 },
    { id: 2, name: "Buraco Armadilha", spare: 8 },
    { id: 3, name: "Pote da Ganância", spare: 3 },
  ];
  assert.deepEqual(pickSpares(rows, 10), { 2: 8, 1: 2 });
  assert.deepEqual(pickSpares(rows, 99), { 2: 8, 1: 3, 3: 3 });
  assert.deepEqual(pickSpares([], 10), {});
});

test("a escolha encolhe quando a carta passa a ter menos repetidas", () => {
  const spare = new Map([
    [1, 2],
    [2, 5],
  ]);
  assert.deepEqual(keepWithin({ 1: 4, 2: 3, 3: 1 }, spare), { 1: 2, 2: 3 });
});
