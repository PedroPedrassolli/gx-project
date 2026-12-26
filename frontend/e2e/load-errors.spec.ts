import { expect, test, type Page } from "@playwright/test";
import { apiError, expectAccessible, mockSession } from "./support.ts";
import { layoutProblems } from "./layoutCheck.ts";
import { PAGES, mockApi } from "./layoutMocks.ts";

const loading = (page: Page) => page.getByRole("status").filter({ hasText: /^Carregando/ });
const retry = (page: Page) => page.getByRole("button", { name: "Tentar de novo" });
const WITHOUT_PLAYER_DATA = ["Início com conta", "Jogar"];

async function breakable(page: Page, broken: (path: string) => boolean) {
  const server = { broken: true };
  await page.route("**/api/**", (route) => {
    const { pathname } = new URL(route.request().url());
    if (!server.broken || !broken(pathname)) return route.fallback();
    return route.fulfill(apiError(500));
  });
  return server;
}

for (const [path, name, account] of PAGES) {
  if (!account) continue;

  test(`sem a sessão, ${name} diz o que houve e volta com um toque`, async ({ page }) => {
    await mockSession(page, { loggedIn: true, admin: account === "admin" });
    await mockApi(page);
    const server = await breakable(page, (route) => route === "/api/session");
    await page.goto(path);

    if (path.startsWith("/cartas")) {
      await expect(page.getByRole("heading", { name: "Cartas", exact: true })).toBeVisible();
      return;
    }
    await expect(page.getByRole("alert")).toContainText("Não deu para carregar o jogo.");
    await expect(loading(page)).toHaveCount(0);

    server.broken = false;
    await retry(page).click();
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Duel Project" })).toHaveCount(0);
  });

  test(`com o servidor falhando, ${name} não fica presa em "Carregando"`, async ({ page }) => {
    await mockSession(page, { loggedIn: true, admin: account === "admin" });
    await mockApi(page);
    await breakable(page, (route) => route !== "/api/session");
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto(path);

    if (!WITHOUT_PLAYER_DATA.includes(name)) await expect(retry(page).first()).toBeVisible();
    await expect(loading(page)).toHaveCount(0);
    expect(await layoutProblems(page)).toEqual([]);
    await expectAccessible(page);
  });
}

for (const [path, api, message] of [
  ["/decks", "/api/decks", "os seus decks"],
  ["/decks/7", "/api/decks/7", "o deck"],
  ["/decks/7", "/api/cards", "as cartas"],
  ["/decks/7", "/api/collection", "a sua coleção"],
  ["/colecao", "/api/collection", "a coleção"],
  ["/colecao", "/api/packs", "as cartas"],
  ["/loja/conversor", "/api/cards", "as cartas"],
  ["/salas", "/api/rooms", "as salas"],
  ["/replays", "/api/matches", "os replays"],
  ["/duelo/5/replay", "/api/matches/5/replay", "o replay"],
  ["/admin/jogadores/2", "/api/admin/users/2", "o jogador"],
  ["/admin/reports/12", "/api/admin/bug_reports/12", "o report"],
] as const) {
  test(`${path} sem ${api} diz que não carregou ${message} e tenta de novo`, async ({ page }) => {
    await mockSession(page, { loggedIn: true, admin: true });
    await mockApi(page);
    const server = await breakable(page, (route) => route === api);
    await page.goto(path);
    const alert = page.getByRole("main").getByRole("alert");
    await expect(alert).toContainText(`Não deu para carregar ${message}.`);

    server.broken = false;
    await retry(page).click();
    await expect(alert).toHaveCount(0);
    await expect(loading(page)).toHaveCount(0);
  });
}

test("montar deck automático sem as cartas diz o que houve e tenta de novo", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await mockApi(page);
  const server = await breakable(page, (route) => route === "/api/cards");
  await page.goto("/decks");
  await page.getByRole("button", { name: "Montar deck automático" }).click();
  const dialog = page.getByRole("dialog", { name: "Montar deck automático" });
  await expect(dialog.getByRole("alert")).toContainText("Não deu para carregar as cartas.");
  await expect(loading(page)).toHaveCount(0);

  server.broken = false;
  await retry(page).click();
  await expect(dialog.getByRole("alert")).toHaveCount(0);
});

test("a internet volta com o servidor falhando e o deck aberto continua com as mudanças", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  await mockApi(page);
  const server = await breakable(page, (route) => route === "/api/decks/7");
  server.broken = false;
  await page.goto("/decks/7");
  await page.getByRole("button", { name: "Renomear o deck" }).click();
  await page.getByLabel("Nome do deck").fill("Deck do torneio");
  await page.getByLabel("Nome do deck").press("Enter");

  server.broken = true;
  const failed = page.waitForResponse((response) => response.status() === 500);
  await page.context().setOffline(true);
  await page.context().setOffline(false);
  await failed;

  await expect(page.getByRole("heading", { name: "Deck do torneio" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Salvar" })).toBeEnabled();
});

test("quem não entrou e abre o link de um deck vai para o login, não para um erro", async ({
  page,
}) => {
  await mockSession(page);
  await page.route("**/api/decks/7", (route) => route.fulfill(apiError(401, "Entre na conta.")));
  await page.goto("/decks/7");
  await expect(page.getByRole("link", { name: "Entre na sua conta" })).toBeVisible();
});
