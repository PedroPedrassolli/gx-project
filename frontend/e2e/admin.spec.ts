import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, mockSession } from "./support.ts";

const JADEN = {
  id: 2,
  nickname: "Jaden",
  email: "jaden@example.com",
  role: "player",
  level: 3,
  dp: 1234,
  created_at: "2026-11-01T15:00:00Z",
  last_login_at: "2026-11-28T15:00:00Z",
  email_verified: true,
  banned: null as null | { at: string; until: string | null; reason: string },
};
const DETAIL = {
  user: JADEN,
  decks: [{ id: 7, name: "Heróis", updated_at: "2026-11-20T15:00:00Z" }],
  collection: { cards: 120, copies: 300 },
  matches: [
    {
      id: 77,
      status: "dueling",
      finish_reason: null as string | null,
      started_at: "2026-11-28T14:00:00Z",
      finished_at: null,
      won: null,
      opponent: "Chumley",
    },
  ],
  dp: [
    {
      amount: 154,
      balance_after: 1234,
      reason: "duel",
      note: null,
      created_at: "2026-11-27T15:00:00Z",
    },
  ],
  characters: [{ name: "Chumley", wins: 2, first_win_at: "2026-11-20T15:00:00Z" }],
  actions: [] as unknown[],
};

type Sent = { method: string; path: string; body: unknown };

async function mockAdmin(page: Page, { stalePassword = false } = {}) {
  const sent: Sent[] = [];
  let detail = structuredClone(DETAIL);
  let confirmed = !stalePassword;
  await page.route("**/api/admin/**", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const body = request.method() === "POST" ? request.postDataJSON() : null;
    sent.push({ method: request.method(), path: url.pathname + url.search, body });
    if (url.pathname === "/api/admin/users") return route.fulfill({ json: { data: [JADEN] } });
    if (url.pathname === "/api/admin/users/2") return route.fulfill({ json: { data: detail } });
    if (url.pathname === "/api/admin/confirmation") {
      if (body.password !== "duelista123") {
        return route.fulfill({
          status: 422,
          json: { error: { status: 422, message: "Senha incorreta." } },
        });
      }
      confirmed = true;
      return route.fulfill({ status: 204 });
    }
    if (!confirmed) {
      return route.fulfill({
        status: 428,
        json: { error: { status: 428, message: "Confirme sua senha para continuar." } },
      });
    }
    if (url.pathname === "/api/admin/users/2/ban") {
      detail = {
        ...detail,
        user: {
          ...JADEN,
          banned: {
            at: "2026-11-28T15:00:00Z",
            until: "2026-12-31T02:59:59Z",
            reason: body.reason,
          },
        },
      };
      return route.fulfill({ json: { data: detail } });
    }
    if (url.pathname === "/api/admin/users/2/unban") {
      detail = { ...detail, user: { ...JADEN, banned: null } };
      return route.fulfill({ json: { data: detail } });
    }
    if (url.pathname === "/api/admin/users/2/dp") {
      if (body.amount < -1234) {
        return route.fulfill({
          status: 422,
          json: { error: { status: 422, message: "O saldo não pode ficar negativo." } },
        });
      }
      detail = { ...detail, user: { ...detail.user, dp: detail.user.dp + body.amount } };
      return route.fulfill({ json: { data: detail } });
    }
    if (url.pathname === "/api/admin/matches/77/finish") {
      detail = {
        ...detail,
        matches: detail.matches.map((match) => ({
          ...match,
          status: "finished",
          finish_reason: "admin",
        })),
      };
      return route.fulfill({ status: 204 });
    }
    return route.fulfill({
      status: 404,
      json: { error: { status: 404, message: "Não encontrado." } },
    });
  });
  return sent;
}

test("só quem é admin vê o item Admin; o jogador que abre o endereço vê o aviso", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  await page.goto("/admin");
  await expect(page.getByRole("alert")).toHaveText("Esta área é só para quem é admin.");
  await expect(
    page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Admin" }),
  ).toHaveCount(0);
});

test("busca o jogador pelo apelido e abre o detalhe", async ({ page }) => {
  await mockSession(page, { loggedIn: true, admin: true });
  const sent = await mockAdmin(page);
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Principal" })
    .getByRole("link", { name: "Admin" })
    .click();

  await page.getByLabel("Buscar por apelido ou e-mail").fill("ja");
  await page.getByRole("button", { name: "Buscar" }).click();
  await expect(page).toHaveURL("/admin?q=ja");
  await expect.poll(() => sent.map((item) => item.path)).toContain("/api/admin/users?q=ja");
  const item = page
    .getByRole("list")
    .filter({ hasText: "jaden@example.com" })
    .getByRole("listitem")
    .first();
  await expect(item).toContainText("1.234 DP");
  await expect(item).toContainText("E-mail confirmado");
  await expectAccessible(page);

  await page.getByRole("link", { name: "Jaden", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Jaden", exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Extrato de DP" })).toContainText("+154 DP: Duelo");
  await expect(page.getByRole("region", { name: "Decks e coleção" })).toContainText(
    "120 cartas diferentes, 300 cópias.",
  );
  await expect(page.getByRole("region", { name: "Vitórias contra personagens" })).toContainText(
    "Chumley",
  );
});

test("banir pede a senha quando o login é antigo, bane com motivo e prazo, e desbane", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true, admin: true });
  const sent = await mockAdmin(page, { stalePassword: true });
  await page.goto("/admin/jogadores/2");

  await page.getByRole("button", { name: "Banir" }).click();
  const dialog = page.getByRole("dialog", { name: "Banir Jaden" });
  await dialog.getByLabel("Motivo").fill("Spam no chat");
  await dialog.getByLabel("Banido até").fill("2026-12-30");
  await dialog.getByRole("button", { name: "Banir" }).click();

  await expect(dialog.getByText("Faz mais de 15 minutos que você digitou a senha.")).toBeVisible();
  await expectAccessible(page);
  await dialog.getByLabel("Sua senha").fill("errada");
  await dialog.getByRole("button", { name: "Confirmar a senha" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Senha incorreta.");
  await dialog.getByLabel("Sua senha").fill("duelista123");
  await dialog.getByRole("button", { name: "Confirmar a senha" }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByText("Motivo do banimento: Spam no chat")).toBeVisible();
  await expect(page.getByRole("button", { name: "Desbanir" })).toBeVisible();
  await page.getByRole("button", { name: "Desbanir" }).click();
  const unban = page.getByRole("dialog", { name: "Desbanir Jaden" });
  await unban.getByLabel("Motivo").fill("Engano");
  await unban.getByRole("button", { name: "Desbanir" }).click();
  await expect(page.getByRole("button", { name: "Banir", exact: true })).toBeVisible();
  const bans = sent.filter((item) => item.path === "/api/admin/users/2/ban");
  expect(bans.map((item) => item.body)).toEqual([
    { reason: "Spam no chat", until: "2026-12-30" },
    { reason: "Spam no chat", until: "2026-12-30" },
  ]);
});

test("ajusta o DP e encerra a partida em andamento, sempre com motivo", async ({ page }) => {
  await mockSession(page, { loggedIn: true, admin: true });
  const sent = await mockAdmin(page);
  await page.goto("/admin/jogadores/2");

  await page.getByRole("button", { name: "Ajustar DP" }).click();
  const dp = page.getByRole("dialog", { name: "Ajustar o DP de Jaden" });
  await dp.getByLabel("Quanto DP").fill("-5000");
  await dp.getByLabel("Motivo").fill("Correção");
  await dp.getByRole("button", { name: "Ajustar o DP" }).click();
  await expect(dp.getByRole("alert")).toHaveText("O saldo não pode ficar negativo.");
  await dp.getByLabel("Quanto DP").fill("-234");
  await dp.getByRole("button", { name: "Ajustar o DP" }).click();
  await expect(dp).toBeHidden();
  await expect(page.getByRole("list", { name: "Situação" })).toContainText("1.000 DP");

  await page
    .getByRole("region", { name: "Partidas recentes" })
    .getByRole("button", { name: "Encerrar" })
    .click();
  const end = page.getByRole("dialog", { name: "Encerrar a partida 77" });
  await end.getByLabel("Motivo").fill("Travou");
  await end.getByRole("button", { name: "Encerrar sem prêmio" }).click();
  await expect(end).toBeHidden();
  await expect(
    page
      .getByRole("region", { name: "Partidas recentes" })
      .getByRole("button", { name: "Encerrar" }),
  ).toHaveCount(0);
  expect(sent.find((item) => item.path === "/api/admin/matches/77/finish")?.body).toEqual({
    reason: "Travou",
  });
});

test("o histórico mostra quem fez o quê, filtra por tipo e carrega mais", async ({ page }) => {
  await mockSession(page, { loggedIn: true, admin: true });
  const action = (id: number, kind: string) => ({
    id,
    kind,
    reason: `Motivo ${id}`,
    before: kind === "adjust_dp" ? { dp: 0 } : {},
    after: kind === "adjust_dp" ? { dp: 50 } : {},
    created_at: "2026-11-28T15:00:00Z",
    admin: id === 1 ? null : "Crowler",
    user: "Jaden",
    user_id: 2,
  });
  const asked: string[] = [];
  await page.route("**/api/admin/actions*", (route) => {
    const url = new URL(route.request().url());
    asked.push(url.search);
    if (url.searchParams.get("kind") === "ban")
      return route.fulfill({ json: { data: [action(5, "ban")], meta: { next: null } } });
    if (url.searchParams.get("before") === "2") {
      return route.fulfill({ json: { data: [action(1, "promote")], meta: { next: null } } });
    }
    return route.fulfill({
      json: { data: [action(3, "adjust_dp"), action(2, "unban")], meta: { next: 2 } },
    });
  });
  await page.goto("/admin/historico");

  const rows = page.getByRole("main").getByRole("listitem");
  await expect(rows.first()).toContainText("Ajuste de DP: +50 DP (0 → 50) em Jaden");
  await expect(rows.first()).toContainText("Por Crowler");
  await page.getByRole("button", { name: "Carregar mais" }).click();
  await expect(rows).toHaveCount(3);
  await expect(rows.last()).toContainText("Pelo workflow do banco");
  await expectAccessible(page);

  await page.getByLabel("Tipo").selectOption("Banimento");
  await expect(rows).toHaveCount(1);
  expect(asked.at(-1)).toContain("kind=ban");
});

test("erro do servidor nas listas do admin diz o que houve e tenta de novo", async ({ page }) => {
  await mockSession(page, { loggedIn: true, admin: true });
  let broken = true;
  await page.route("**/api/admin/actions*", (route) =>
    broken
      ? route.fulfill({ status: 500, body: "<html>" })
      : route.fulfill({ json: { data: [], meta: { next: null } } }),
  );
  await page.goto("/admin/historico");

  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    "Não deu para carregar o histórico. Algo deu errado. Tente de novo em instantes.Tentar de novo",
  );
  await expectAccessible(page);
  broken = false;
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
});

test("a conta suspensa vê o prazo e o motivo ao tentar entrar", async ({ page }) => {
  await mockSession(page);
  const message = "Sua conta está suspensa até 30/12/2026. Motivo: Spam no chat.";
  await page.route("**/api/session", (route) =>
    route.request().method() === "POST"
      ? route.fulfill({ status: 403, json: { error: { status: 403, message } } })
      : route.fallback(),
  );
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill("jaden@example.com");
  await page.getByLabel("Senha", { exact: true }).fill("duelista123");
  await page.getByRole("button", { name: "Entrar" }).click();

  await expect(page.getByRole("alert")).toHaveText(message);
});
