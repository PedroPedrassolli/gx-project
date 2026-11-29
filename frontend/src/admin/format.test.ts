import { test } from "node:test";
import assert from "node:assert/strict";
import type { AdminAction } from "./api.ts";
import { banText, chances, change, day } from "./format.ts";

const action = (kind: AdminAction["kind"], fields: Partial<AdminAction> = {}): AdminAction => ({
  id: 1,
  kind,
  reason: "Teste",
  before: {},
  after: {},
  created_at: "2026-11-28T15:00:00Z",
  admin: "Crowler",
  ...fields,
});

test("o ajuste de DP mostra quanto mudou e o saldo antes e depois", () => {
  assert.equal(
    change(action("adjust_dp", { before: { dp: 1200 }, after: { dp: 900 } })),
    "-300 DP (1.200 → 900)",
  );
  assert.equal(
    change(action("adjust_dp", { before: { dp: 0 }, after: { dp: 50 } })),
    "+50 DP (0 → 50)",
  );
});

test("o banimento diz até quando, ou que é sem prazo", () => {
  const zone = "America/Sao_Paulo";
  assert.equal(
    change(action("ban", { after: { banned_until: "2026-12-31T02:59:59Z" } }), zone),
    "Banido até 30/12/2026",
  );
  assert.equal(banText(null), "Banido sem prazo");
  assert.equal(day("2026-11-28T15:00:00Z", zone), "28/11/2026");
});

test("o duelo encerrado diz a partida; desbanir e mudar o papel não têm detalhe", () => {
  assert.equal(change(action("end_match", { match_id: 77 })), "Partida 77");
  assert.equal(change(action("unban")), null);
  assert.equal(change(action("promote")), null);
});

test("os pesos viram a chance de cada carta e a da última carta do pacote", () => {
  const result = chances({ common: 75, rare: 18, super_rare: 5, ultra_rare: 2 });

  assert.equal(result.total, 100);
  assert.deepEqual(result.card, ["Comum 75%", "Rara 18%", "Super rara 5%", "Ultra rara 2%"]);
  assert.deepEqual(result.last, ["Rara 72%", "Super rara 20%", "Ultra rara 8%"]);
  assert.deepEqual(chances({ common: 100, rare: 0, super_rare: 0, ultra_rare: 0 }).last, [
    "Rara 0%",
    "Super rara 0%",
    "Ultra rara 0%",
  ]);
});

test("a mudança de um valor do jogo diz qual foi", () => {
  assert.equal(change(action("setting", { after: { rarity_weights: {} } })), "Pesos de raridade");
});
