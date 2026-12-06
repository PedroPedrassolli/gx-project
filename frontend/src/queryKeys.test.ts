import assert from "node:assert/strict";
import { test } from "node:test";
import { isPersonalQuery, queryKeys } from "./queryKeys.ts";

test("ao entrar ou sair da conta, só fica no cache o que é igual para todo mundo", () => {
  const personal = [
    queryKeys.profile,
    queryKeys.dpHistory,
    queryKeys.collection,
    queryKeys.decks,
    queryKeys.deck(3),
    queryKeys.characters,
    queryKeys.room("ABCD"),
    queryKeys.match("7"),
    queryKeys.replays(""),
    queryKeys.shop,
    queryKeys.challenges,
    queryKeys.missions,
    queryKeys.admin.users(""),
  ];
  const shared = [
    queryKeys.session,
    queryKeys.catalog,
    queryKeys.packs,
    queryKeys.cardDetails,
    queryKeys.card(5),
    queryKeys.pack("LOB"),
  ];
  assert.deepEqual(
    personal.filter((key) => !isPersonalQuery(key)),
    [],
  );
  assert.deepEqual(shared.filter(isPersonalQuery), []);
});

test("atualizar o perfil ou os relatórios atualiza junto o que depende deles", () => {
  const startsWith = (key: unknown[], prefix: unknown[]) =>
    prefix.every((part, index) => key[index] === part);
  assert.ok(startsWith(queryKeys.dpHistory, queryKeys.profile));
  assert.ok(startsWith(queryKeys.admin.newReports, queryKeys.admin.reports));
  assert.ok(startsWith(queryKeys.admin.reportList({ status: "new" }), queryKeys.admin.reports));
});
