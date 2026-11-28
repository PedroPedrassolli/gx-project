import { test } from "node:test";
import assert from "node:assert/strict";
import { decisionChip, decisionText, duelChip, expiryText, fromSelect } from "./times.ts";

test("o tempo de resposta sai em minutos e segundos, sem zero sobrando", () => {
  assert.deepEqual([30, 60, 90, 180].map(decisionText), ["30 s", "1 min", "1 min 30 s", "3 min"]);
});

test("as fichas dizem o tempo ou que não tem limite", () => {
  assert.deepEqual(
    [decisionChip(90), decisionChip(null), duelChip(60), duelChip(null)],
    ["1 min 30 s por resposta", "Resposta sem limite", "Duelo de 60 min", "Duelo sem limite"],
  );
});

test("o select vazio é sem limite", () => {
  assert.deepEqual([fromSelect(""), fromSelect("30")], [null, 30]);
});

test("a validade da sala sai com o dia e a hora de quem vê", () => {
  assert.equal(
    expiryText("2026-11-29T17:30:00Z", "America/Sao_Paulo"),
    "Se ninguém mexer nela, a sala fecha sozinha em 29/11, 14:30.",
  );
});
