import { test } from "node:test";
import assert from "node:assert/strict";
import { routePattern } from "./vitals.ts";

const layout = { route: { path: "/" } };

test("a tela vai sem ids: o caminho da rota, não o endereço visitado", () => {
  assert.equal(routePattern([layout, { route: { path: "duelo/:id" } }]), "/duelo/:id");
  assert.equal(routePattern([layout, { route: {} }]), "/");
  assert.equal(routePattern([layout, { route: { path: "*" } }]), "/*");
});
