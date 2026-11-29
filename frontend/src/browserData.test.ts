import assert from "node:assert/strict";
import { test } from "node:test";
import { forgetPersonalData, isPersonalQuery, PERSONAL, SEEN_STEP } from "./browserData.ts";

function storage(entries: Record<string, string>) {
  const data = new Map(Object.entries(entries));
  return {
    data,
    get length() {
      return data.size;
    },
    key: (index: number) => [...data.keys()][index] ?? null,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
    clear: () => data.clear(),
  };
}

test("ao sair, o navegador esquece o que é da conta e guarda o idioma e o catálogo", () => {
  const local = storage({
    ...Object.fromEntries(Object.values(PERSONAL).map((key) => [key, "x"])),
    "gx-idioma-das-cartas": "en",
    "gx-dados-v2": "{}",
  });
  const session = storage({ [`${SEEN_STEP}-5`]: "3", [`${SEEN_STEP}-6`]: "1", outra: "1" });

  forgetPersonalData(local, session);

  assert.deepEqual([...local.data.keys()], ["gx-idioma-das-cartas", "gx-dados-v2"]);
  assert.deepEqual([...session.data.keys()], ["outra"]);
});

test("o cache que sobra é só o do catálogo, que é igual para todo mundo", () => {
  assert.deepEqual(
    [
      ["decks"],
      ["profile"],
      ["admin", "users"],
      ["catalog"],
      ["card", 5],
      ["pack", 2],
      ["session"],
    ].map(isPersonalQuery),
    [true, true, true, false, false, false, false],
  );
});
