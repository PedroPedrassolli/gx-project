import { test } from "node:test";
import assert from "node:assert/strict";
import { readPreference, savePreference } from "./preferences.ts";

test("sem armazenamento no navegador, a escolha vale só nesta visita", () => {
  assert.equal(readPreference("gx-teste"), null);
  assert.equal(savePreference("gx-teste", "sim"), false);
});

test("com armazenamento, a escolha fica guardada", () => {
  const stored = new Map<string, string>();
  Object.assign(globalThis, {
    localStorage: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
    },
  });
  try {
    assert.equal(savePreference("gx-teste", "sim"), true);
    assert.equal(readPreference("gx-teste"), "sim");
  } finally {
    Reflect.deleteProperty(globalThis, "localStorage");
  }
});
