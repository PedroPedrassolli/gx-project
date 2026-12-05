import { expect, test, type Page } from "@playwright/test";
import { mockSession } from "./support.ts";

const TOTAL = 3500;
const CARDS = Array.from({ length: TOTAL }, (_, index) => ({
  id: index + 1,
  code: 10_000_000 + index,
  name: `Card number ${index}`,
  name_pt: `Carta número ${index}`,
  image: 10_000_000 + index,
  ...(index % 3 === 0
    ? {
        card_type: "Monster",
        monster_types: ["Normal"],
        attribute: "DARK",
        race: "Spellcaster",
        level: 1 + (index % 12),
        atk: (index * 7) % 3000,
        def: (index * 5) % 2500,
      }
    : { card_type: index % 3 === 1 ? "Spell" : "Trap", property: "Normal" }),
}));
const TEXT = "Um texto de efeito comprido, como o das cartas de verdade. ".repeat(8);
const DETAILS = Object.fromEntries(
  CARDS.map((card) => [card.id, { text: TEXT, text_pt: TEXT, packs: [], source: "" }]),
);

async function mockBigCatalog(page: Page) {
  await page.route(/\/cards\/[pmg]\/\d+\.webp/, (route) => route.fulfill({ status: 404 }));
  await page.route("**/api/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/cards") {
      return route.fulfill({ json: { data: CARDS, meta: { total: TOTAL, version: "grande" } } });
    }
    if (path === "/api/cards/details") return route.fulfill({ json: { data: DETAILS } });
    if (path === "/api/packs") return route.fulfill({ json: { data: [] } });
    return route.fulfill({ status: 404, json: { error: { status: 404 } } });
  });
}

function watchMainThread(page: Page) {
  return page.addInitScript(() => {
    const seen = { longest: 0, slowest: 0 };
    Object.assign(window, { seen });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) seen.longest = Math.max(seen.longest, entry.duration);
    }).observe({ type: "longtask", buffered: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as PerformanceEventTiming[]) {
        if (entry.interactionId) seen.slowest = Math.max(seen.slowest, entry.duration);
      }
    }).observe({ type: "event", durationThreshold: 16 } as PerformanceObserverInit);
  });
}

const seen = (page: Page) =>
  page.evaluate(() => (window as unknown as { seen: { longest: number; slowest: number } }).seen);

const reset = (page: Page) =>
  page.evaluate(() =>
    Object.assign((window as unknown as { seen: object }).seen, { longest: 0, slowest: 0 }),
  );

test.beforeEach(async ({ page }) => {
  await mockSession(page);
  await mockBigCatalog(page);
  await watchMainThread(page);
});

test("com 3.500 cartas, digitar na busca e pedir mais cartas não trava a tela", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/cartas");
  await expect(page.getByRole("status").filter({ hasText: `${TOTAL} cartas` })).toBeVisible();
  await page.waitForTimeout(2500);
  await reset(page);

  await page.getByLabel("Nome").pressSequentially("carta numero 12", { delay: 80 });
  await expect(page.getByRole("status").filter({ hasText: "111 cartas" })).toBeVisible();
  await page.getByLabel("Nome").fill("");
  await page.getByRole("button", { name: "Mostrar mais" }).click();
  await expect(page.locator("ul.card-grid > li")).toHaveCount(120);
  await page.waitForTimeout(500);

  const { longest, slowest } = await seen(page);
  expect(longest, "tarefa mais longa (ms)").toBeLessThan(200);
  expect(slowest, "toque ou tecla mais lenta (ms)").toBeLessThan(200);
});
