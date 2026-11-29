import { test } from "node:test";
import assert from "node:assert/strict";
import type { MatchState } from "./api.ts";
import { duelInfo } from "./reportInfo.ts";

test("o report do duelo leva a partida, a vez, a pergunta e os 10 últimos eventos", () => {
  const events = Array.from({ length: 12 }, (_, index) => ({
    id: index + 1,
    type: index % 2 === 0 ? "summon" : "draw",
  }));
  const match = {
    id: 5,
    seq: 9,
    view: { turn: 3, phase: "battle", prompt: { type: "select_chain", player: 0 }, events },
  } as unknown as MatchState;

  assert.deepEqual(duelInfo(match), {
    match_id: 5,
    seq: 9,
    turn: 3,
    phase: "battle",
    prompt: "select_chain",
    events: [
      "3 summon",
      "4 draw",
      "5 summon",
      "6 draw",
      "7 summon",
      "8 draw",
      "9 summon",
      "10 draw",
      "11 summon",
      "12 draw",
    ],
  });
});
