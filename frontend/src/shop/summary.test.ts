import { test } from "node:test";
import assert from "node:assert/strict";
import { summarize } from "./summary.ts";

const drawn = (id: number, rarity: string, isNew = false) => ({ id, rarity, new: isNew });

test("o resumo junta as repetidas e põe as novas primeiro, depois as mais raras", () => {
  const rows = summarize([
    [drawn(3, "common"), drawn(2, "rare", true), drawn(1, "ultra_rare")],
    [drawn(3, "common"), drawn(2, "rare"), drawn(4, "common", true), drawn(1, "super_rare")],
  ]);
  assert.deepEqual(rows, [
    { id: 2, rarity: "rare", count: 2, isNew: true },
    { id: 4, rarity: "common", count: 1, isNew: true },
    { id: 1, rarity: "ultra_rare", count: 1, isNew: false },
    { id: 1, rarity: "super_rare", count: 1, isNew: false },
    { id: 3, rarity: "common", count: 2, isNew: false },
  ]);
});
