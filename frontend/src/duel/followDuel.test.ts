import { test } from "node:test";
import assert from "node:assert/strict";
import { QueryClient } from "@tanstack/react-query";
import { queryKeys } from "../queryKeys.ts";
import { followDuel } from "./followDuel.ts";

const key = queryKeys.match("5");

function openDuel() {
  const client = new QueryClient();
  client.setQueryData(key, { id: 5, seq: 1, players: [{ team: 0 }, { team: 1 }] });
  return client;
}

test("a mesa nova troca a que estava na tela, e a de outro duelo não", () => {
  const client = openDuel();
  followDuel(client, "5", "duel.updated", { id: 6, seq: 9 });
  assert.equal(client.getQueryData<{ seq: number }>(key)?.seq, 1);
  followDuel(client, "5", "duel.updated", { id: 5, seq: 2 });
  assert.equal(client.getQueryData<{ seq: number }>(key)?.seq, 2);
});

test("duelo encerrado por fora faz a tela buscar o resultado", () => {
  const client = openDuel();
  followDuel(client, "5", "duel.ended", { id: 6 });
  assert.equal(client.getQueryState(key)?.isInvalidated, false);
  followDuel(client, "5", "duel.ended", { id: 5 });
  assert.equal(client.getQueryState(key)?.isInvalidated, true);
});

test("a frase entra na mesa, e aviso de sala não mexe no duelo", () => {
  const client = openDuel();
  followDuel(client, "5", "duel.emote", { id: 5, team: 1, emote: "gg", emote_at: "2026-12-26" });
  followDuel(client, "5", "room.closed", undefined);
  assert.deepEqual(client.getQueryData<{ players: unknown[] }>(key)?.players[1], {
    team: 1,
    emote: "gg",
    emote_at: "2026-12-26",
  });
});
