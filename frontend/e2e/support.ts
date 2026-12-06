import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

export const PLAYER = {
  id: 1,
  email: "jaden@example.com",
  email_verified: false,
  nickname: "JadenYuki",
  age_group: "13-17",
  role: "player",
  level: 2,
  dp: 1234,
};
export const PASSWORD = "duelista123";
const TOKEN = "token-de-teste";

type Duel = { match_id: number; room_code: string | null };
export type SessionRoom = { code: string; owner: boolean; status: "waiting" | "dueling" };

// API de sessão falsa: lembra quem está logado e confere o token CSRF, como o Rails. duel é
// o duelo em andamento que o GET /api/session devolve.
export async function mockSession(
  page: Page,
  {
    loggedIn = false,
    duel = null,
    room = null,
    admin = false,
    maintenance = {},
  }: {
    loggedIn?: boolean;
    duel?: Duel | null;
    room?: SessionRoom | null;
    admin?: boolean;
    maintenance?: Record<string, string>;
  } = {},
) {
  const account = admin ? { ...PLAYER, role: "admin" } : PLAYER;
  let user: typeof PLAYER | null = loggedIn ? account : null;
  let currentRoom = room;
  let currentMaintenance = maintenance;

  await page.route("**/api/session", async (route) => {
    const request = route.request();
    if (request.method() === "GET") {
      return route.fulfill({
        json: {
          user,
          csrf_token: TOKEN,
          duel: user ? duel : null,
          room: user ? currentRoom : null,
          maintenance: currentMaintenance,
        },
      });
    }
    if (request.headers()["x-csrf-token"] !== TOKEN) {
      return route.fulfill(apiError(403, "Página velha."));
    }
    if (request.method() === "DELETE") {
      user = null;
      return route.fulfill({ status: 204 });
    }
    if (request.postDataJSON().password !== PASSWORD) {
      return route.fulfill(apiError(401, "E-mail ou senha incorretos."));
    }
    user = account;
    return route.fulfill({ status: 201, json: { user } });
  });
  return {
    setRoom: (next: SessionRoom | null) => (currentRoom = next),
    setMaintenance: (next: Record<string, string>) => (currentMaintenance = next),
  };
}

export function apiError(status: number, message?: string) {
  return { status, json: { error: { status, message } } };
}

export async function mockCatalog(
  page: Page,
  {
    cards = [],
    packs = [],
    details,
  }: { cards?: unknown[]; packs?: unknown[]; details?: Record<string, unknown> } = {},
) {
  await page.route("**/api/cards", (route) => route.fulfill({ json: { data: cards } }));
  await page.route("**/api/packs", (route) => route.fulfill({ json: { data: packs } }));
  if (details) {
    await page.route("**/api/cards/details", (route) => route.fulfill({ json: { data: details } }));
  }
}

export async function withoutRealtime(page: Page) {
  await page.route("**/api/realtime/token", (route) =>
    route.fulfill(apiError(503, "O tempo real está desligado.")),
  );
}

export async function mockApiDown(page: Page) {
  await page.route("**/api/**", (route) => {
    if (new URL(route.request().url()).pathname === "/api/session") return route.fallback();
    return route.fulfill(apiError(503, "Desligado."));
  });
}

const WCAG_22_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

export async function expectAccessible(page: Page, only?: string) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity)
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  );
  const builder = new AxeBuilder({ page }).withTags(WCAG_22_AA);
  const results = await (only ? builder.include(only) : builder).analyze();
  expect(results.violations).toEqual([]);
}
