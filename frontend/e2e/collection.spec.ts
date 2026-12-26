import { expect, test, type Page } from "@playwright/test";
import { apiError, expectAccessible, mockSession, mockCatalog } from "./support.ts";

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
    eras: [{ id: "dm", owned: 2, cards: 3, percent: 66.7 }],
  },
};

test("vindo da loja, a coleção abre no pacote e em Todas, com as que faltam apagadas", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  await mockCatalog(page, { cards, packs: [{ id: 10, name: "Pack A", era: "dm" }] });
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
  await mockCatalog(page, {
    cards,
    packs: [
      { id: 10, name: "Pack A", era: "dm" },
      { id: 11, name: "Pack B", era: "dm" },
    ],
  });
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
  const shown = page.getByRole("group", { name: "Quais cartas mostrar" });
  const results = page.getByRole("region", { name: "Cartas da coleção" });
  await expect(results.getByRole("status")).toHaveText("2 cartas");
  await expect(results.getByRole("button", { name: /Mago Negro/ })).toContainText("2 cópias");
  await expect(results.getByRole("button", { name: /Força Espelho/ })).toContainText("1 cópia");
  await expect(results.getByRole("button", { name: /Pote da Ganância/ })).toHaveCount(0);

  await shown.getByRole("button", { name: "Todas" }).click();
  await expect(results.getByRole("status")).toHaveText("3 cartas");
  await expect(page).toHaveURL("/colecao?ver=todas");
  await page.reload();
  await expect(shown.getByRole("button", { name: "Todas" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(results.getByRole("status")).toHaveText("3 cartas");
  const missing = results.getByRole("button", { name: /Pote da Ganância/ });
  await expect(missing).toHaveClass(/missing/);
  await expect(missing).not.toContainText("cópia");
  await page.getByRole("button", { name: "Tenho" }).click();
  await expect(results.getByRole("status")).toHaveText("2 cartas");

  await page.getByRole("button", { name: "Faltam" }).click();
  await expect(results.getByRole("status")).toHaveText("1 carta");
  await expect(missing).not.toHaveClass(/missing/);
  await expect(page).toHaveURL("/colecao?ver=faltam");

  await expectAccessible(page);
});

async function mockPacks(page: Page) {
  await mockSession(page, { loggedIn: true });
  await mockCatalog(page, {
    cards,
    packs: [
      { id: 10, name: "Pacote Alfa", era: "dm", position: 1 },
      { id: 11, name: "Pacote Beta", era: "dm", position: 2 },
      { id: 12, name: "Pacote Ômega", era: "dm", position: 3 },
    ],
  });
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
  await page.route("**/api/collection", (route) =>
    route.fulfill({
      json: {
        ...collection,
        meta: {
          ...collection.meta,
          packs: [
            { id: 10, owned: 1, cards: 2, percent: 50.0 },
            { id: 11, owned: 0, cards: 1, percent: 0.0 },
            { id: 12, owned: 1, cards: 1, percent: 100.0 },
          ],
        },
      },
    }),
  );
}

test("Por pacote abre a estante, com o que falta em cada um e os completos no fim (GXP-362)", async ({
  page,
}) => {
  await mockPacks(page);
  await page.goto("/colecao");
  await page.getByRole("link", { name: "Por pacote" }).click();

  await expect(page).toHaveURL("/colecao/pacotes");
  await expect(page).toHaveTitle(/^Coleção por pacote/);
  const shelf = page.locator(".pack-shelf").getByRole("link");
  await expect(shelf).toHaveCount(3);
  await expect(shelf.nth(0)).toHaveAccessibleName(/^Pacote Alfa Falta 1\s?, 1 de 2 cartas$/);
  await expect(shelf.nth(1)).toHaveAccessibleName(/^Pacote Beta Falta 1/);
  await expect(shelf.nth(2)).toHaveAccessibleName(/^Pacote Ômega Completo/);
  await expect(shelf.nth(0).locator("progress")).toHaveAttribute("value", "1");
  const status = page.getByRole("search").getByRole("status");
  await expect(status).toHaveText("3 pacotes, 1 completo");
  await expectAccessible(page);

  await page.getByLabel("Ordenar").selectOption("Ordem do jogo");
  await expect(page).toHaveURL("/colecao/pacotes?ordem=jogo");
  await page.getByLabel("Buscar pacote").fill("omega");
  await expect(shelf).toHaveCount(1);
  await expect(status).toHaveText("1 pacote, 1 completo");
  await page.getByLabel("Buscar pacote").fill("dragão");
  await expect(shelf).toHaveCount(0);
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(shelf).toHaveCount(3);
  await expect(page).toHaveURL("/colecao/pacotes");
});

test("o pacote aberto diz qual é e quanto falta, e o Faltam mostra só as cartas que faltam (GXP-362)", async ({
  page,
}) => {
  await mockPacks(page);
  await page.goto("/colecao/pacotes");
  await page.getByRole("link", { name: /^Pacote Alfa/ }).click();

  await expect(page).toHaveURL("/colecao?pacote=10&ver=todas");
  const open = page.getByRole("region", { name: "Pacote Alfa" });
  await expect(open).toContainText("Você tem 1 de 2 (50%)");
  await expect(open).toContainText("Falta 1");
  await expect(open.getByRole("link", { name: "Ver na loja" })).toHaveAttribute(
    "href",
    "/loja?busca=Pacote%20Alfa",
  );
  const results = page.getByRole("region", { name: "Cartas da coleção" });
  await expect(results.getByRole("status")).toHaveText("2 cartas");
  await page.getByRole("button", { name: "Faltam" }).click();
  await expect(results.getByRole("status")).toHaveText("1 carta");
  await expect(results.getByRole("button", { name: /Pote da Ganância/ })).toBeVisible();
  await expectAccessible(page);

  await page.getByRole("link", { name: "Cartas", exact: true }).click();
  await expect(page).toHaveURL("/colecao");
  await expect(open).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Tenho" })).toHaveAttribute("aria-pressed", "true");
  await expect(results.getByRole("status")).toHaveText("2 cartas");
});

test("quem volta para a estante cai no pacote que tinha aberto (GXP-362)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 400 });
  await mockPacks(page);
  await page.goto("/colecao/pacotes?ordem=jogo");
  const omega = page.getByRole("link", { name: /^Pacote Ômega/ });
  await omega.click();
  await page.getByRole("link", { name: "Todos os pacotes" }).click();
  await expect(omega).toBeFocused();
  await expect(omega).toBeInViewport();

  await omega.click();
  await expect(page).toHaveURL(/pacote=12/);
  await page.goBack();
  await expect(page).toHaveURL("/colecao/pacotes?epoca=dm#pacote-12");
  await expect(omega).toBeFocused();
});

test("sem conexão, a estante avisa e deixa tentar de novo", async ({ page }) => {
  await mockPacks(page);
  await page.route("**/api/collection", (route) => route.fulfill(apiError(500, "Falhou.")));
  await page.goto("/colecao/pacotes");
  await expect(page.getByRole("alert")).toContainText("Não deu para carregar a coleção.");
  await expect(page.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
  await expect(page.getByRole("search").getByRole("status")).toHaveCount(0);
});
