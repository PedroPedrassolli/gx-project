import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, mockSession, PLAYER } from "./support.ts";

const side = (wins: number, losses: number, draws: number) => ({ wins, losses, draws });

const AVATARS = [
  { key: "red", label: "Dormitório vermelho", unlocked: true },
  { key: "yellow", label: "Dormitório amarelo", unlocked: true },
  { key: "blue", label: "Dormitório azul", unlocked: true },
  { key: "character:chumley", label: "Chumley", image: 81866673, unlocked: true },
  { key: "character:syrus", label: "Syrus", image: 41230939, unlocked: false },
];

const PROFILE = {
  nickname: "JadenYuki",
  avatar: null,
  member_since: "2026-11-08T12:00:00Z",
  level: 2,
  dp: 1234,
  next_level: { earned: 450, from: 300, to: 600 },
  record: {
    player: side(3, 1, 1),
    character: side(2, 2, 0),
    surrenders: 1,
    streak: 2,
    best_streak: 3,
  },
  characters: { beaten: 1, total: 14, cards: [{ name: "Master of Oz", image: 81866673 }] },
  challenges: { done: 5, total: 102 },
  collection: { owned: 120, cards: 3548, percent: 3.4 },
  decks: 4,
  avatars: AVATARS,
};

const EMPTY = {
  ...PROFILE,
  record: {
    player: side(0, 0, 0),
    character: side(0, 0, 0),
    surrenders: 0,
    streak: 0,
    best_streak: 0,
  },
  characters: { beaten: 0, total: 14, cards: [] },
};

const movement = (id: number, amount: number, reason: string, note: string | null = null) => ({
  id,
  amount,
  balance_after: 1000 + id,
  reason,
  note,
  created_at: "2026-11-28T15:00:00Z",
});

async function mockProfile(page: Page, profile: unknown, empty = false) {
  const avatars: unknown[] = [];
  await page.route("**/api/me/profile", (route) => route.fulfill({ json: { data: profile } }));
  await page.route("**/api/me/dp**", (route) => {
    const before = new URL(route.request().url()).searchParams.get("before");
    if (empty) return route.fulfill({ json: { data: [], meta: { next: null } } });
    return route.fulfill({
      json: before
        ? { data: [movement(1, 100, "level_up")], meta: { next: null } }
        : {
            data: [movement(3, -50, "pack"), movement(2, 25, "admin", "Compensação")],
            meta: { next: 2 },
          },
    });
  });
  await page.route("**/api/me/avatar", (route) => {
    const avatar = route.request().postDataJSON().avatar as string;
    avatars.push(avatar);
    const image = AVATARS.find((choice) => choice.key === avatar)?.image;
    return route.fulfill({ json: { user: { ...PLAYER, avatar: { key: avatar, image } } } });
  });
  return avatars;
}

test("o perfil mostra o nível, os duelos, o progresso, o extrato e a conta", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await mockProfile(page, PROFILE);
  await page.goto("/");
  await page.getByRole("banner").getByRole("link", { name: "JadenYuki" }).click();

  await expect(page).toHaveURL("/perfil");
  await expect(page.getByRole("heading", { level: 1, name: "Meu perfil" })).toBeVisible();
  await expect(page.getByText("Membro desde 08/11/2026")).toBeVisible();
  await expect(page.getByText("150 DP de duelos para o nível 3")).toBeVisible();

  const duels = page.getByRole("region", { name: "Duelos" });
  await expect(duels.getByText("56%")).toBeVisible();
  await expect(duels.getByText("Contra jogadores: 3 vitórias, 1 derrota e 1 empate")).toBeVisible();
  await expect(
    duels.getByText("Contra personagens: 2 vitórias, 2 derrotas e 0 empates"),
  ).toBeVisible();
  await expect(
    duels.getByRole("link", { name: "Ver os replays dos últimos 7 dias" }),
  ).toHaveAttribute("href", "/replays");

  const progress = page.getByRole("region", { name: "Progresso" });
  await expect(progress.getByText("Personagens vencidos: 1 de 14")).toBeVisible();
  await expect(progress.getByRole("img", { name: "Master of Oz" })).toBeAttached();
  await expect(progress.getByText("Coleção: 120 de 3.548 cartas (3,4%)")).toBeVisible();
  await expect(progress.getByRole("link", { name: "Desafios" })).toHaveAttribute(
    "href",
    "/desafios",
  );

  const history = page.getByRole("region", { name: "Extrato de DP" });
  await expect(history.getByText("-50 DP: Pacotes")).toBeVisible();
  await expect(history.getByText("+25 DP: Ajuste do admin (Compensação)")).toBeVisible();
  await history.getByRole("button", { name: "Carregar mais" }).click();
  await expect(history.getByText("+100 DP: Subida de nível")).toBeVisible();
  await expect(history.getByRole("button", { name: "Carregar mais" })).toHaveCount(0);

  await expect(page.getByRole("region", { name: "Conta" }).getByText("13 a 17 anos")).toBeVisible();
  await expectAccessible(page);
});

test("sem conexão, o perfil e o extrato dizem o que houve e tentam de novo", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await mockProfile(page, PROFILE);
  const offline = new Set(["profile", "dp"]);
  await page.route(/\/api\/me\/(profile|dp)/, (route) => {
    const part = new URL(route.request().url()).pathname.endsWith("/profile") ? "profile" : "dp";
    return offline.has(part) ? route.abort("internetdisconnected") : route.fallback();
  });
  await page.goto("/perfil");

  const alert = page.getByRole("main").getByRole("alert");
  await expect(alert).toContainText(
    "Não deu para carregar o perfil. Sem conexão com o servidor. Confira a internet e tente de novo.",
  );
  await expectAccessible(page);

  offline.delete("profile");
  await alert.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(alert).toContainText("Não deu para carregar o extrato.");
  offline.delete("dp");
  await alert.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(alert).toHaveCount(0);
  await expect(page.getByText("Compensação")).toBeVisible();
});

test("conta nova: convida para o primeiro duelo e o extrato vazio avisa", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await mockProfile(page, EMPTY, true);
  await page.goto("/conta");

  await expect(page).toHaveURL("/perfil");
  await expect(page.getByRole("link", { name: "Jogue seu primeiro duelo" })).toHaveAttribute(
    "href",
    "/jogar",
  );
  await expect(page.getByText("Nenhuma movimentação ainda.")).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Progresso" }).getByRole("list", { name: "Cartas ganhas" }),
  ).toHaveCount(0);
});

test("troca o avatar entre os liberados, e o topo muda na hora", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  const chosen = await mockProfile(page, PROFILE);
  await page.goto("/perfil");
  await page.getByRole("button", { name: "Trocar avatar" }).click();

  const dialog = page.getByRole("dialog", { name: "Trocar avatar" });
  await expect(dialog.getByRole("button", { name: "Syrus" })).toBeDisabled();
  await expect(dialog.getByRole("button", { name: "Syrus" })).toHaveAccessibleDescription(
    "Vença Syrus para liberar",
  );
  await expectAccessible(page, "dialog[open]");

  await dialog.getByRole("button", { name: "Dormitório azul" }).click();
  await expect(dialog.getByRole("status")).toHaveText("Avatar trocado.");
  await expect(page.getByRole("banner").locator(".avatar-initial")).toHaveClass(/avatar-blue/);
  await dialog.getByRole("button", { name: "Chumley" }).click();
  await expect(page.getByRole("banner").locator("img.avatar-card")).toHaveAttribute(
    "src",
    /\/cards\/p\/81866673\.webp$/,
  );
  expect(chosen).toEqual(["blue", "character:chumley"]);
});
