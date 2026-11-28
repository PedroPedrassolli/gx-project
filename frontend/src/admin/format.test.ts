import { test } from "node:test";
import assert from "node:assert/strict";
import type { AdminAction } from "./api.ts";
import { banText, change, day } from "./format.ts";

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
