import { test } from "node:test";
import assert from "node:assert/strict";
import { importDeckList } from "./api.ts";

test("arquivo gigante vai cortado, acima do limite do deck, para o servidor explicar o limite", async () => {
  const sent: string[] = [];
  globalThis.fetch = async (_url, init) => {
    if (init?.body) sent.push(JSON.parse(String(init.body)).content);
    return Response.json({ csrf_token: "token", data: { id: 1 } });
  };

  await importDeckList("ydk", "1".repeat(1_000_000));
  await importDeckList("text", "3 Kuriboh");

  assert.deepEqual(
    sent.map((content) => content.length),
    [60_000, 9],
  );
});
