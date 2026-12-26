import { test } from "node:test";
import assert from "node:assert/strict";
import {
  beatenByEra,
  byGroup,
  nextCharacter,
  pickGroup,
  recipeStatus,
  rematchCharacter,
  trailOf,
  type Character,
} from "./api.ts";
import type { EraId } from "../eras/eras.ts";

const character = (id: string, group: string, position: number): Character => ({
  id,
  position,
  name: id,
  description: "",
  era: "gx",
  era_bonus: 50,
  group: { id: group, name: group.toUpperCase(), short: group },
  deck: "",
  level: 1,
  bonus: 60 * position,
  wins: 0,
  status: "locked",
});

test("junta os personagens por grupo, na ordem em que vêm", () => {
  const groups = byGroup([
    character("chumley", "alunos", 1),
    character("syrus", "alunos", 2),
    character("zane", "chefes", 3),
    character("yugi", "lendas", 4),
  ]);

  assert.deepEqual(
    groups.map((group) => [group.id, group.name, group.characters.map((item) => item.id)]),
    [
      ["alunos", "ALUNOS", ["chumley", "syrus"]],
      ["chefes", "CHEFES", ["zane"]],
      ["lendas", "LENDAS", ["yugi"]],
    ],
  );
  assert.deepEqual(byGroup([]), []);
});

test("o próximo desafiante é o primeiro liberado que ainda não foi vencido", () => {
  const beaten = { ...character("chumley", "alunos", 1), status: "beaten" as const, wins: 2 };
  const open = { ...character("syrus", "alunos", 2), status: "unlocked" as const };
  const locked = character("blair", "alunos", 3);

  assert.equal(nextCharacter([beaten, open, locked])?.id, "syrus");
  assert.equal(nextCharacter([beaten]), undefined);
});

test("a revanche sugerida é o personagem vencido que dá mais DP, e o último no empate", () => {
  const beaten = (id: string, position: number, bonus: number): Character => ({
    ...character(id, "alunos", position),
    status: "beaten",
    bonus,
  });
  const open = { ...character("blair", "alunos", 4), status: "unlocked" as const, bonus: 900 };

  assert.equal(rematchCharacter([beaten("chumley", 1, 60), beaten("zane", 2, 300)])?.id, "zane");
  assert.equal(
    rematchCharacter([beaten("zane", 2, 300), beaten("yugi", 3, 300), open])?.id,
    "yugi",
  );
  assert.equal(rematchCharacter([open, character("syrus", "alunos", 5)]), undefined);
});

test("a aba aberta é a pedida no endereço; se não houver, a do próximo desafio; senão, a primeira", () => {
  const groups = byGroup([
    character("chumley", "alunos", 1),
    character("zane", "chefes", 2),
    character("yugi", "lendas", 3),
  ]);

  assert.equal(pickGroup(groups, ["lendas", "chefes"])?.id, "lendas");
  assert.equal(pickGroup(groups, ["nao-existe", "chefes"])?.id, "chefes");
  assert.equal(pickGroup(groups, [null, undefined])?.id, "alunos");
  assert.equal(pickGroup([], ["alunos"]), undefined);
});

test("a trilha aberta é a pedida, a do próximo desafio ou a primeira; sem personagens, nenhuma", () => {
  const of = (id: string, era: EraId, status: Character["status"]) => ({
    ...character(id, "alunos", 1),
    era,
    status,
  });
  const all = [
    of("yugi", "gx", "beaten"),
    of("trudge", "5ds", "unlocked"),
    of("leo", "5ds", "locked"),
  ];

  assert.equal(trailOf([...all, of("yuya", "arcv", "unlocked")], "arcv"), "arcv");
  assert.equal(trailOf(all, "dm"), "5ds");
  assert.equal(trailOf(all, "nao-existe"), "5ds");
  assert.equal(trailOf([of("yugi", "gx", "beaten")], null), "gx");
  assert.equal(trailOf([], "arcv"), undefined);
  assert.equal(trailOf([of("tea", "dm", "beaten"), of("yugi", "gx", "beaten")], null), "dm");
  assert.deepEqual(beatenByEra(all), {
    dm: "0 de 0",
    gx: "1 de 1",
    "5ds": "0 de 2",
    zexal: "0 de 0",
    arcv: "0 de 0",
  });
});

test("a receita diz se a pessoa tem o deck inteiro ou quantas cartas faltam", () => {
  const status = (owned: number) => recipeStatus({ id: "chumley", cards: 45, owned });
  assert.deepEqual(status(45), { ok: true, label: "Completo" });
  assert.deepEqual(status(44), { ok: false, label: "Falta 1 carta" });
  assert.deepEqual(status(0), { ok: false, label: "Faltam 45 cartas" });
});
