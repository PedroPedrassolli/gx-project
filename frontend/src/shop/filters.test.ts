import { test } from "node:test";
import assert from "node:assert/strict";
import type { CardSummary, Pack } from "../catalog/api.ts";
import type { ShopPack } from "./api.ts";
import {
  NO_PACK_FILTERS,
  cardsByPack,
  packFilters,
  packQuery,
  shownPacks,
  type PackFilters,
} from "./filters.ts";

const shopPack = (id: number, name: string, extra: Partial<ShopPack> = {}): ShopPack => ({
  id,
  name,
  era: "gx",
  price: 100,
  cards_per_pack: 5,
  available: true,
  hint: null,
  progress: null,
  new: false,
  card_count: 10,
  missing: 0,
  ultra_left: null,
  chances: { common: 75 },
  ...extra,
});
const PACKS = [
  shopPack(1, "Legend of Blue Eyes", { price: 300, missing: 2 }),
  shopPack(2, "Pharaoh's Servant", { price: 100, missing: 0 }),
  shopPack(3, "Dark Crisis", { price: 200, missing: 5, available: false }),
];
const ALL: PackFilters = NO_PACK_FILTERS;
const ids = (packs: ShopPack[]) => packs.map((pack) => pack.id);
const NONE = new Map<number, string[]>();

test("situação: liberados, dá para comprar com o saldo de agora e trancados", () => {
  assert.deepEqual(ids(shownPacks(PACKS, ALL, 250, NONE)), [1, 2, 3]);
  assert.deepEqual(ids(shownPacks(PACKS, { ...ALL, status: "liberados" }, 250, NONE)), [1, 2]);
  assert.deepEqual(ids(shownPacks(PACKS, { ...ALL, status: "comprar" }, 250, NONE)), [2]);
  assert.deepEqual(ids(shownPacks(PACKS, { ...ALL, status: "trancados" }, 250, NONE)), [3]);
});

test("só com cartas que faltam, e as ordens", () => {
  assert.deepEqual(ids(shownPacks(PACKS, { ...ALL, missing: true }, 0, NONE)), [1, 3]);
  assert.deepEqual(ids(shownPacks(PACKS, { ...ALL, sort: "baratos" }, 0, NONE)), [2, 3, 1]);
  assert.deepEqual(ids(shownPacks(PACKS, { ...ALL, sort: "caros" }, 0, NONE)), [1, 3, 2]);
  assert.deepEqual(ids(shownPacks(PACKS, { ...ALL, sort: "faltam" }, 0, NONE)), [3, 1, 2]);
  assert.deepEqual(ids(PACKS), [1, 2, 3]);
});

test("a busca acha o pacote pelo nome, sem acento nem maiúscula, ou pela carta que ele tem", () => {
  const cards = [
    { id: 7, name: "Dark Magician", name_pt: "Mago Negro" },
    { id: 8, name: "Blue-Eyes White Dragon", name_pt: "Dragão Branco de Olhos Azuis" },
    { id: 9, name: "Pot of Greed", name_pt: "Pote da Ganância" },
  ] as CardSummary[];
  const pack = (id: number, name: string, card_ids?: number[]): Pack => ({
    id,
    name,
    era: "gx",
    position: id,
    card_count: card_ids?.length ?? 1,
    card_ids,
  });
  const packs = [
    pack(1, "Legend of Blue Eyes", [8, 9]),
    pack(2, "Pharaoh's Servant", [7]),
    pack(3, "Dark Crisis"),
  ];
  const everything = pack(4, "Tudo", [9, 8, 7]);

  const byCard = cardsByPack("ganancia", cards, packs, "pt");
  assert.deepEqual([...byCard], [[1, ["Pote da Ganância"]]]);
  assert.deepEqual(ids(shownPacks(PACKS, { ...ALL, q: "ganancia" }, 0, byCard)), [1]);
  assert.deepEqual(ids(shownPacks(PACKS, { ...ALL, q: "PHARAOH" }, 0, NONE)), [2]);
  assert.deepEqual([...cardsByPack("dark", cards, packs, "en")], [[2, ["Dark Magician"]]]);
  assert.deepEqual(
    ids(shownPacks(PACKS, { ...ALL, q: "dark" }, 0, cardsByPack("dark", cards, packs, "en"))),
    [2, 3],
  );
  assert.equal(cardsByPack("d", cards, packs, "pt").size, 0);
  assert.deepEqual(cardsByPack("ag", cards, [everything], "pt").get(4), [
    "Dragão Branco de Olhos Azuis",
    "Mago Negro",
  ]);
});

test("a aba da época deixa só os pacotes dela", () => {
  const eras = [
    shopPack(1, "Antigo", { era: "gx" }),
    shopPack(2, "Novo", { era: "5ds" }),
    shopPack(3, "Outro", { era: "5ds", available: false }),
  ];
  assert.deepEqual(ids(shownPacks(eras, { ...ALL, era: "5ds" }, 0, NONE)), [2, 3]);
  assert.deepEqual(
    ids(shownPacks(eras, { ...ALL, era: "5ds", status: "liberados" }, 0, NONE)),
    [2],
  );
  assert.deepEqual(ids(shownPacks(eras, { ...ALL, era: "dm" }, 0, NONE)), []);
});

test("os filtros vão e voltam do endereço, e o que não existe vira o padrão", () => {
  const filters = packFilters(
    new URLSearchParams("busca=mago&epoca=zexal&situacao=comprar&faltam=1&ordem=caros"),
  );
  assert.deepEqual(filters, {
    q: "mago",
    era: "zexal",
    status: "comprar",
    missing: true,
    sort: "caros",
  });
  assert.deepEqual(packQuery(filters), {
    busca: "mago",
    epoca: "zexal",
    situacao: "comprar",
    faltam: "1",
    ordem: "caros",
  });
  assert.deepEqual(
    packFilters(new URLSearchParams("epoca=vrains&situacao=tudo&ordem=nome&faltam=sim")),
    ALL,
  );
  assert.deepEqual(packQuery(ALL), {
    busca: "",
    epoca: "",
    situacao: "",
    faltam: "",
    ordem: "",
  });
});
