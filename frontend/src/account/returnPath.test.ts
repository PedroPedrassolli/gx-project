import assert from "node:assert/strict";
import { test } from "node:test";
import { returnPath } from "./returnPath.ts";

test("volta para a tela de onde veio, só dentro do site", () => {
  assert.equal(returnPath({ from: "/perfil?aba=extrato" }), "/perfil?aba=extrato");
  for (const from of [
    "//outro.example",
    "/\\outro.example",
    "https://outro.example",
    "javascript:alert(1)",
    "/entrar",
    5,
  ]) {
    assert.equal(returnPath({ from }), "/", String(from));
  }
  assert.equal(returnPath(null), "/");
  assert.equal(returnPath("x"), "/");
});
