import { expect, test, type Page } from "@playwright/test";
import { mockSession, PLAYER } from "./support.ts";
import { DECK, MATCH, ROOM, mockApi } from "./layoutMocks.ts";

test.beforeEach(async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await mockApi(page);
});

async function heldAnswer(page: Page, url: string, first: unknown) {
  let release = () => {};
  let asked = 0;
  const held = new Promise<void>((resolve) => (release = resolve));
  const state = { current: first };
  await page.route(url, async (route) => {
    asked += 1;
    const answer = { data: state.current };
    if (asked === 2) await held;
    await route.fulfill({ json: answer }).catch(() => undefined);
  });
  return { state, release, waiting: () => expect.poll(() => asked).toBeGreaterThanOrEqual(2) };
}

test("dois cliques em Novo deck criam um deck só", async ({ page }) => {
  let created = 0;
  await page.route("**/api/decks", async (route) => {
    if (route.request().method() === "GET") return route.fallback();
    created += 1;
    await new Promise((done) => setTimeout(done, 300));
    return route.fulfill({ status: 201, json: { data: DECK } });
  });
  await page.goto("/decks");
  await page.getByRole("button", { name: "Novo deck" }).dblclick();
  await expect(page).toHaveURL(/\/decks\/7$/);
  expect(created).toBe(1);
});

test("dois cliques seguidos em Apagar deck ainda pedem a confirmação", async ({ page }) => {
  await page.goto("/decks/7");
  await page.getByRole("button", { name: "Apagar deck" }).dblclick();
  await expect(page.getByRole("button", { name: "Confirmar: apagar o deck" })).toBeVisible();
  await expect(page).toHaveURL(/\/decks\/7$/);
});

test("dois cliques seguidos em Excluir minha conta ainda pedem a confirmação", async ({ page }) => {
  let deleted = 0;
  await page.route("**/api/me", (route) => {
    deleted += 1;
    return route.fulfill({ status: 204 });
  });
  await page.goto("/perfil");
  await page.getByLabel("Senha", { exact: true }).fill("duelista123");
  await page.getByRole("button", { name: "Excluir minha conta" }).dblclick();
  await expect(page.getByRole("button", { name: "Confirmar: excluir minha conta" })).toBeVisible();
  expect(deleted).toBe(0);
});

test("a consulta antiga que chega depois da jogada não volta a mesa", async ({ page }) => {
  const table = await heldAnswer(page, "**/api/matches/5", MATCH);
  const view = { ...MATCH.view, phase: "battle", waiting_for: 1, prompt: undefined };
  const played = { ...MATCH, seq: 4, view };
  await page.route("**/api/matches/5/responses", (route) => {
    table.state.current = played;
    return route.fulfill({ json: { data: played } });
  });
  await page.goto("/duelo/5");
  await table.waiting();
  const battle = page.getByRole("button", { name: "Ir para a Batalha" });
  await battle.click();
  await expect(battle).toHaveCount(0);

  const late = page.waitForResponse("**/api/matches/5");
  table.release();
  await late;
  await page.waitForTimeout(100);
  expect(await battle.count()).toBe(0);
});

test("a consulta antiga da sala não desfaz o Estou pronto", async ({ page }) => {
  const me = { seat: 0, user_id: PLAYER.id, nickname: PLAYER.nickname, deck_chosen: true };
  const room = (ready: boolean) => ({ ...ROOM, players: [{ ...me, deck_id: 7, ready }] });
  const answers = await heldAnswer(page, "**/api/rooms/ABC234", room(false));
  await page.route("**/api/rooms/ABC234/ready", (route) => {
    answers.state.current = room(true);
    return route.fulfill({ json: { data: room(true) } });
  });
  await page.goto("/salas/ABC234");
  await answers.waiting();
  await page.getByRole("button", { name: "Estou pronto" }).click();
  const ready = page.getByRole("button", { name: "Não estou pronto" });
  await expect(ready).toBeVisible();

  answers.release();
  await page.waitForTimeout(100);
  expect(await ready.count()).toBe(1);
});

test("ao trocar o avatar, o giro aparece só no escolhido", async ({ page }) => {
  await page.route("**/api/me/avatar", () => new Promise(() => {}));
  await page.goto("/perfil");
  await page.getByRole("button", { name: "Trocar avatar" }).click();
  const choices = page.getByRole("dialog", { name: "Trocar avatar" }).getByRole("listitem");
  await choices.getByRole("button", { disabled: false }).first().click();
  await expect(choices.locator(".spinner")).toHaveCount(1);
});
