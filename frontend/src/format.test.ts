import assert from "node:assert/strict";
import { test } from "node:test";
import { count } from "./format.ts";

test("a contagem leva o ponto de milhar e o singular", () => {
  assert.equal(count(1, "carta", "cartas"), "1 carta");
  assert.equal(count(0, "carta", "cartas"), "0 cartas");
  assert.equal(count(1330, "carta", "cartas"), "1.330 cartas");
});
