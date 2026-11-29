import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mockSession } from "./support.ts";

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

const AGAINST_SYRUS = {
  id: 30,
  result: "loss",
  finish_reason: "surrender",
  win_reason: null,
  seconds: 750,
  deck: "Herói Elemental",
  dp: 12,
  team: 0,
  finished_at: "2026-11-28T15:00:00Z",
  opponent: { nickname: "Syrus" },
};

const AGAINST_CHUMLEY = {
  id: 29,
  result: "win",
  finish_reason: "duel",
  win_reason: 1,
  seconds: 1800,
  deck: null,
  dp: null,
  team: 0,
  finished_at: "2026-11-27T15:00:00Z",
  opponent: { nickname: "Chumley", character: "chumley", image: 81866673 },
};

async function mockMatches(page: Page, rows: unknown[] = [AGAINST_SYRUS, AGAINST_CHUMLEY]) {
  const asked: string[] = [];
  await page.route(/\/api\/matches(\?|$)/, (route) => {
    const url = new URL(route.request().url());
    asked.push(url.search);
    const before = url.searchParams.get("before");
    const data = before ? [{ ...AGAINST_SYRUS, id: 5, finished_at: "2026-11-23T15:00:00Z" }] : rows;
    return route.fulfill({
      json: { data, meta: { next: before || rows.length === 0 ? null : 29, keep_days: 7 } },
    });
  });
  return asked;
}

test("a lista mostra os duelos dos últimos 7 dias, com o que importa de cada um", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  await mockMatches(page);
  await page.goto("/jogar");
  await page.getByRole("link", { name: /^Replays/ }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Replays" })).toBeVisible();
  await expect(page.getByText("Os replays ficam 7 dias e depois somem.")).toBeVisible();
  const first = page.getByRole("listitem").filter({ hasText: "Derrota contra Syrus" });
  await expect(first.getByText("Desistência", { exact: true })).toBeVisible();
  await expect(first.getByText("13 min", { exact: true })).toBeVisible();
  await expect(first.getByText("deck Herói Elemental", { exact: true })).toBeVisible();
  await expect(first.getByText("+12 DP", { exact: true })).toBeVisible();
  await expect(first.getByRole("link", { name: "Ver replay contra Syrus" })).toHaveAttribute(
    "href",
    "/duelo/30/replay",
  );
  const second = page.getByRole("listitem").filter({ hasText: "Vitória contra Chumley" });
  await expect(second.getByText("30 min", { exact: true })).toBeVisible();
  await expect(second.getByText("No duelo", { exact: true })).toBeVisible();
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(results.violations).toEqual([]);

  await page.getByRole("button", { name: "Carregar mais" }).click();
  await expect(page.getByRole("link", { name: "Ver replay contra Syrus" })).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Carregar mais" })).toHaveCount(0);
});

test("filtra contra jogadores ou contra personagens", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  const asked = await mockMatches(page);
  await page.goto("/replays?contra=qualquer");
  await expect(page.getByRole("button", { name: "Todos" })).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => asked.at(-1)).toBe("");

  await page.getByRole("button", { name: "Contra personagens" }).click();
  await expect(page).toHaveURL("/replays?contra=character");
  await expect(page.getByRole("button", { name: "Contra personagens" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect.poll(() => asked.at(-1)).toBe("?against=character");
  await page.getByRole("button", { name: "Contra jogadores" }).click();
  await expect.poll(() => asked.at(-1)).toBe("?against=player");
  await page.getByRole("button", { name: "Todos" }).click();
  await expect.poll(() => asked.at(-1)).toBe("");
});

test("sem duelos, convida para jogar", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await mockMatches(page, []);
  await page.goto("/replays");

  await expect(page.getByText("Nenhum duelo aqui nos últimos 7 dias.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Jogar um duelo" })).toHaveAttribute(
    "href",
    "/jogar",
  );
});

test("replay que já saiu explica e leva para a lista", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await page.route("**/api/cards", (route) => route.fulfill({ json: { data: [] } }));
  await page.route("**/api/packs", (route) => route.fulfill({ json: { data: [] } }));
  await page.route("**/api/cards/details", (route) => route.fulfill({ json: { data: {} } }));
  await page.route("**/api/matches/9/replay**", (route) =>
    route.fulfill({ status: 404, json: { error: { status: 404, message: "Não encontrado." } } }),
  );
  await mockMatches(page);
  await page.goto("/duelo/9/replay");

  await expect(page.getByRole("alert")).toHaveText(
    "Este replay não existe mais: os replays ficam 7 dias e depois somem.",
  );
  await page.getByRole("link", { name: "Ver os seus replays" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Replays" })).toBeVisible();
});
