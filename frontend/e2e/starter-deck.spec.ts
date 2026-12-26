import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, mockSession } from "./support.ts";
import { DECK, mockApi } from "./layoutMocks.ts";
import { ERA_DATA, STARTERS } from "./eraMocks.ts";
import { FULL, receiveDeck, refuseDeck } from "./starterMocks.ts";

const invite = (page: Page) => page.getByRole("region", { name: /^Deck inicial/ });
const deck = (id: number, name: string, era: string) => ({
  ...DECK,
  id,
  name,
  era,
  counts: { main: 40, extra: 7 },
  valid: true,
});

async function openTrail(page: Page, era: string) {
  await mockSession(page, { loggedIn: true });
  await mockApi(page, 0, ERA_DATA);
  await page.goto(`/personagens?epoca=${era}`);
  await expect(page.getByRole("heading", { name: "Personagens" })).toBeVisible();
}

test("a aba da época oferece o deck inicial dela, e a de um deck já recebido não oferece nada", async ({
  page,
}) => {
  await openTrail(page, "5ds");
  await expect(invite(page)).toContainText("O deck do Yusei, pronto para duelar.");
  await expectAccessible(page);

  await page.getByRole("button", { name: /^GX/ }).click();
  await expect(page.getByRole("heading", { name: "Chumley" })).toBeVisible();
  await expect(invite(page)).toHaveCount(0);
});

test("receber entrega o deck uma vez, explica em três passos e leva ao duelo com ele escolhido", async ({
  page,
}) => {
  await openTrail(page, "5ds");
  let received = 0;
  await page.route("**/api/starter_decks", (route) => {
    received += 1;
    expect(route.request().postDataJSON()).toEqual({ era: "5ds" });
    return route.fulfill({ json: { data: { deck_id: 9 } } });
  });
  await page.route("**/api/characters", (route) => {
    const starters = STARTERS.map((each) => ({ ...each, received: each.received || received > 0 }));
    const { characters } = ERA_DATA["/api/characters"];
    return route.fulfill({ json: { data: { characters, starters } } });
  });
  await page.route("**/api/decks", (route) =>
    route.fulfill({
      json: { data: [deck(3, "Mago e Cavaleiro", "dm"), deck(9, "Sucata e Sincro", "5ds")] },
    }),
  );

  await receiveDeck(page);
  const dialog = page.getByRole("dialog", { name: "Deck recebido" });
  await expect(dialog.getByRole("listitem")).toHaveCount(3);
  await expect(dialog).toContainText("As cartas do Sucata e Sincro entraram na sua coleção");
  await expect(invite(page)).toHaveCount(0);
  await expectAccessible(page);

  await dialog.getByRole("button", { name: "Duelar contra Leo" }).click();
  const picker = page.getByRole("dialog", { name: /Leo/ });
  await expect(picker.getByRole("radio", { name: /Sucata e Sincro/ })).toBeChecked();
  expect(received).toBe(1);

  await page.reload();
  await expect(page.getByRole("heading", { name: "Personagens" })).toBeVisible();
  await expect(invite(page)).toHaveCount(0);
});

test("com os decks cheios, o convite diz o motivo e continua lá", async ({ page }) => {
  await openTrail(page, "arcv");
  await refuseDeck(page);

  await expect(invite(page).getByRole("alert")).toHaveText(FULL);
  await expect(page.getByRole("button", { name: "Receber o deck" })).toBeEnabled();
});
