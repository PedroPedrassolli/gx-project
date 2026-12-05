import { expect, test } from "@playwright/test";
import { expectAccessible, mockSession } from "./support.ts";

const cards = [
  {
    id: 1,
    name: "Dark Magician",
    name_pt: "Mago Negro",
    card_type: "Monster",
    attribute: "DARK",
    race: "Spellcaster",
    monster_types: ["Normal"],
    level: 7,
    atk: 2500,
    def: 2100,
  },
  {
    id: 2,
    name: "Pot of Greed",
    name_pt: "Pote da Ganância",
    card_type: "Spell",
    property: "Normal",
  },
  { id: 3, name: "Mirror Force", name_pt: "Força Espelho", card_type: "Trap", property: "Normal" },
];
const collection = {
  data: [
    { card_id: 1, quantity: 2, obtained_at: "2026-11-08T12:00:00.000-03:00" },
    { card_id: 3, quantity: 1, obtained_at: "2026-11-08T12:00:00.000-03:00" },
  ],
  meta: {
    total: { owned: 2, cards: 3, percent: 66.7 },
    packs: [
      { id: 10, owned: 1, cards: 2, percent: 50.0 },
      { id: 11, owned: 0, cards: 1, percent: 0.0 },
    ],
  },
};

test("sem login, pede para entrar", async ({ page }) => {
  await mockSession(page);
  await page.goto("/colecao");

  await expect(page.getByRole("link", { name: "Entre na sua conta" })).toHaveAttribute(
    "href",
    "/entrar",
  );
});

test("vindo da loja, a coleção abre no pacote e em Todas, com as que faltam apagadas", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  await page.route("**/api/cards", (route) =>
    route.fulfill({ json: { data: cards, meta: { total: 3 } } }),
  );
  // As cartas do Pack A: o Mago Negro, que o jogador tem, e o Pote da Ganância, que falta.
  await page.route(/\/api\/cards\?pack=10$/, (route) =>
    route.fulfill({
      json: {
        data: [
          { ...cards[0], rarity: "ultra_rare" },
          { ...cards[1], rarity: "common" },
        ],
      },
    }),
  );
  await page.route("**/api/packs", (route) =>
    route.fulfill({ json: { data: [{ id: 10, name: "Pack A" }] } }),
  );
  await page.route("**/api/collection", (route) => route.fulfill({ json: collection }));
  await page.goto("/colecao?pacote=10&ver=todas");

  await expect(page.getByRole("button", { name: "Todas" })).toHaveAttribute("aria-pressed", "true");
  const results = page.getByRole("region", { name: "Cartas da coleção" });
  await expect(results.getByRole("status")).toHaveText("2 cartas");
  await expect(results.getByRole("button", { name: /Pote da Ganância/ })).toHaveClass(/missing/);
  await expect(results.getByRole("button", { name: /Mago Negro/ })).not.toHaveClass(/missing/);
  await expect(results.getByRole("button", { name: /Força Espelho/ })).toHaveCount(0);
});

test("mostra só as cartas do jogador, com as cópias e o progresso", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await page.route("**/api/cards", (route) =>
    route.fulfill({ json: { data: cards, meta: { total: 3 } } }),
  );
  await page.route("**/api/packs", (route) =>
    route.fulfill({
      json: {
        data: [
          { id: 10, name: "Pack A" },
          { id: 11, name: "Pack B" },
        ],
      },
    }),
  );
  await page.route("**/api/collection", (route) => route.fulfill({ json: collection }));
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Principal" })
    .getByRole("link", { name: "Coleção" })
    .click();

  await expect(
    page.getByRole("heading", { level: 2, name: "Você tem 2 de 3 (66,7%) cartas do jogo" }),
  ).toBeVisible();
  const bar = page.getByRole("progressbar", { name: "Você tem 2 de 3 (66,7%) cartas do jogo" });
  await expect(bar).toHaveAttribute("value", "2");
  await expect(bar).toHaveAttribute("max", "3");
  const results = page.getByRole("region", { name: "Cartas da coleção" });
  await expect(results.getByRole("status")).toHaveText("2 cartas");
  await expect(results.getByRole("button", { name: /Mago Negro/ })).toContainText("2 cópias");
  await expect(results.getByRole("button", { name: /Força Espelho/ })).toContainText("1 cópia");
  await expect(results.getByRole("button", { name: /Pote da Ganância/ })).toHaveCount(0);

  // "Todas" mostra o pool inteiro, com a carta que falta apagada e sem o número de cópias.
  await page.getByRole("button", { name: "Todas" }).click();
  await expect(results.getByRole("status")).toHaveText("3 cartas");
  await expect(page).toHaveURL("/colecao?ver=todas");
  await page.reload();
  await expect(page.getByRole("button", { name: "Todas" })).toHaveAttribute("aria-pressed", "true");
  await expect(results.getByRole("status")).toHaveText("3 cartas");
  const missing = results.getByRole("button", { name: /Pote da Ganância/ });
  await expect(missing).toHaveClass(/missing/);
  await expect(missing).not.toContainText("cópia");
  await page.getByRole("button", { name: "Tenho" }).click();
  await expect(results.getByRole("status")).toHaveText("2 cartas");

  await page.getByText("Por pacote").click();
  await expect(page.getByRole("listitem").filter({ hasText: "Pack A" })).toHaveText(
    "Pack A 1 de 2 (50%)",
  );
  // Um pacote embaixo do outro, cada um com a barra na linha de baixo (a barra da loja usava a
  // mesma classe e deixava tudo numa linha só).
  const packs = page.locator("details").getByRole("listitem");
  const first = await packs.nth(0).boundingBox();
  const second = await packs.nth(1).boundingBox();
  expect(second?.y ?? 0).toBeGreaterThan((first?.y ?? 0) + (first?.height ?? 0) - 1);

  await expectAccessible(page);
});
