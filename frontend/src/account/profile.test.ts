import { test } from "node:test";
import assert from "node:assert/strict";
import { duelTotals, levelProgress } from "./profile.ts";

const side = (wins: number, losses: number, draws: number) => ({ wins, losses, draws });

test("os totais juntam jogadores e personagens, com a porcentagem de vitórias arredondada", () => {
  const record = {
    player: side(3, 1, 1),
    character: side(2, 2, 0),
    surrenders: 1,
    streak: 2,
    best_streak: 3,
  };
  assert.deepEqual(duelTotals(record), { duels: 9, wins: 5, rate: 56 });
  assert.deepEqual(duelTotals({ ...record, player: side(0, 0, 0), character: side(0, 0, 0) }), {
    duels: 0,
    wins: 0,
    rate: 0,
  });
});

test("a barra do nível mostra quanto falta, e no nível máximo não tem barra", () => {
  assert.deepEqual(levelProgress({ earned: 700, from: 600, to: 900 }), {
    done: 100,
    span: 300,
    missing: 200,
  });
  assert.deepEqual(levelProgress({ earned: 950, from: 600, to: 900 }), {
    done: 300,
    span: 300,
    missing: 0,
  });
  assert.deepEqual(levelProgress({ earned: 6000, from: 22800, to: 24000 }), {
    done: 0,
    span: 1200,
    missing: 18000,
  });
  assert.equal(levelProgress(null), null);
});
