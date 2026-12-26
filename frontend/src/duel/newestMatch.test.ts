import { test } from "node:test";
import assert from "node:assert/strict";
import { newestMatch } from "./newestMatch.ts";

const at = (seq: number, status = "dueling") => ({ seq, status, view: { turn: seq } });

test("a mesa mais nova entra no lugar da que está na tela", () => {
  assert.deepEqual(newestMatch(undefined, at(3)), at(3));
  assert.deepEqual(newestMatch(at(3), at(4)), at(4));
  assert.deepEqual(newestMatch(at(3), { ...at(3), emote: "oi" }), { ...at(3), emote: "oi" });
});

test("resposta atrasada não volta a mesa para antes da jogada", () => {
  const shown = at(4);
  assert.equal(newestMatch(shown, at(3)), shown);
});

test("resposta atrasada não reabre um duelo que já acabou", () => {
  const shown = at(4, "finished");
  assert.equal(newestMatch(shown, at(4)), shown);
  assert.deepEqual(newestMatch(at(4), at(4, "finished")), at(4, "finished"));
});

test("o que não mudou continua sendo o mesmo objeto, para a tela não redesenhar", () => {
  const shown = at(4);
  assert.equal(newestMatch(shown, at(4)), shown);
});
