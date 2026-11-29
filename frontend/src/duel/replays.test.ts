import { test } from "node:test";
import assert from "node:assert/strict";
import { duration, ending } from "./replays.ts";

test("a duração vira minutos e horas", () => {
  assert.deepEqual([20, 59, 60, 89, 750, 3600, 4500].map(duration), [
    "menos de 1 min",
    "menos de 1 min",
    "1 min",
    "1 min",
    "13 min",
    "1 h",
    "1 h 15 min",
  ]);
});

test("como acabou, em português", () => {
  assert.deepEqual(["duel", "surrender", "timeout", "time_limit", "admin", null].map(ending), [
    "No duelo",
    "Desistência",
    "Tempo da jogada",
    "Limite do duelo",
    "Encerrado pela moderação",
    "No duelo",
  ]);
});
