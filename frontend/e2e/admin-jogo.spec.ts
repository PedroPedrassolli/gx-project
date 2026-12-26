import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, mockCatalog, mockSession, apiError } from "./support.ts";

const SWITCH = { enabled: true, message: "" };
const WEIGHTS = { common: 75, rare: 18, super_rare: 5, ultra_rare: 2 };
const ERA_BONUS = { percent: 50 };
const FARM = { short_turns: 3, short_minutes: 2, short_dp: 10, daily_cap: 15000 };

const VALUES: Record<string, object> = {
  rarity_weights: WEIGHTS,
  anti_farm: FARM,
  era_bonus: ERA_BONUS,
};

const setting = (key: string, value: object, extra: object = {}) => ({
  key,
  value,
  default: VALUES[key] ?? SWITCH,
  version: 0,
  changed_by: null,
  changed_at: null,
  ...extra,
});

const DEFAULTS = [
  setting("rarity_weights", WEIGHTS),
  setting("anti_farm", FARM),
  ...["shop", "characters", "rooms", "sign_up"].map((key) => setting(key, SWITCH)),
  setting("era_bonus", ERA_BONUS),
];

const CHANGED = { version: 1, changed_by: "Crowler", changed_at: "2026-11-28T15:00:00Z" };

async function mockSettings(page: Page, answer: (method: string, body: unknown) => unknown) {
  const sent: { method: string; path: string; body: unknown }[] = [];
  let list: unknown = DEFAULTS;
  await page.route("**/api/admin/settings**", (route) => {
    const request = route.request();
    const body = request.method() === "GET" ? null : request.postDataJSON();
    sent.push({ method: request.method(), path: new URL(request.url()).pathname, body });
    if (request.method() === "GET") return route.fulfill({ json: { data: list } });
    const result = answer(request.method(), body) as { status?: number; list?: unknown };
    if (result.list) list = result.list;
    if (result.status) {
      return route.fulfill({
        status: result.status,
        json: {
          error: {
            status: result.status,
            message: "Outro admin mudou este valor. Confira o valor de agora.",
          },
        },
      });
    }
    return route.fulfill({ json: { data: list } });
  });
  return sent;
}

test("muda os pesos com motivo, a soma diferente de 100 trava o Salvar, e volta ao padrão", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true, admin: true });
  const weights = { common: 76, rare: 17, super_rare: 5, ultra_rare: 2 };
  const sent = await mockSettings(page, (method) =>
    method === "PUT"
      ? { list: [setting("rarity_weights", weights, CHANGED), ...DEFAULTS.slice(1)] }
      : { list: DEFAULTS },
  );
  await page.goto("/admin/jogo");

  const section = page.getByRole("region", { name: "Pesos de raridade" });
  await expect(section).toContainText("Padrão do código.");
  await expect(section).toContainText(
    "Na última carta (rara ou melhor): Rara 72%, Super rara 20%, Ultra rara 8%.",
  );
  await section.getByLabel("Comum").fill("76");
  await expect(section).toContainText("Soma: 101. Precisa dar 100.");
  await expect(section.getByRole("button", { name: "Salvar" })).toBeDisabled();
  await section.getByLabel("Rara", { exact: true }).fill("17");
  await section.getByLabel("Motivo").fill("Evento de fim de ano");
  await expectAccessible(page);
  await section.getByRole("button", { name: "Salvar" }).click();

  await expect(section).toContainText("Mudado por Crowler em");
  await section.getByLabel("Motivo").fill("Fim do evento");
  await section.getByRole("button", { name: "Voltar ao padrão" }).click();
  await expect(section).toContainText("Padrão do código.");
  expect(sent.filter((item) => item.method !== "GET")).toEqual([
    {
      method: "PUT",
      path: "/api/admin/settings/rarity_weights",
      body: { value: weights, reason: "Evento de fim de ano", version: 0 },
    },
    {
      method: "DELETE",
      path: "/api/admin/settings/rarity_weights",
      body: { reason: "Fim do evento", version: 1 },
    },
  ]);
});

test("se outro admin mudou antes, avisa e mostra o valor de agora", async ({ page }) => {
  await mockSession(page, { loggedIn: true, admin: true });
  const now = { ...FARM, short_turns: 5 };
  await mockSettings(page, () => ({
    status: 409,
    list: [DEFAULTS[0], setting("anti_farm", now, CHANGED), ...DEFAULTS.slice(2)],
  }));
  await page.goto("/admin/jogo");

  const section = page.getByRole("region", { name: "Anti-farm" });
  await section.getByLabel("Duelo curto: menos de quantos turnos").fill("4");
  await section.getByLabel("Motivo").fill("Teste");
  await section.getByRole("button", { name: "Salvar" }).click();

  await expect(section.getByRole("alert")).toHaveText(
    "Outro admin mudou este valor. Confira o valor de agora. O valor abaixo é o de agora.",
  );
  await expect(section.getByLabel("Duelo curto: menos de quantos turnos")).toHaveValue("5");
});

test("desligar a loja manda o interruptor com a mensagem", async ({ page }) => {
  await mockSession(page, { loggedIn: true, admin: true });
  const sent = await mockSettings(page, () => ({
    list: [
      ...DEFAULTS.slice(0, 2),
      setting("shop", { enabled: false, message: "Arrumando a loja" }, CHANGED),
      ...DEFAULTS.slice(3),
    ],
  }));
  await page.goto("/admin/jogo");

  const shop = page.getByRole("region", { name: "Loja" });
  await shop.getByLabel("Ligado", { exact: true }).uncheck();
  await shop.getByLabel("Mensagem quando estiver desligado").fill("Arrumando a loja");
  await shop.getByLabel("Motivo").fill("Troca de pacotes");
  await shop.getByRole("button", { name: "Salvar" }).click();

  await expect(shop.getByLabel("Ligado", { exact: true })).not.toBeChecked();
  expect(sent.find((item) => item.method === "PUT")?.body).toEqual({
    value: { enabled: false, message: "Arrumando a loja" },
    reason: "Troca de pacotes",
    version: 0,
  });
  await expect(page.getByRole("region", { name: "Banlist" }).getByRole("link")).toHaveAttribute(
    "href",
    /PedroPedrassolli\/duel-project\/.*banlist\.yml$/,
  );
});

test("a banlist mostra as cartas em português, em ordem alfabética", async ({ page }) => {
  await mockSession(page, { loggedIn: true, admin: true });
  await mockSettings(page, () => ({}));
  await mockCatalog(page, {
    cards: [
      { id: 1, name: "Magician of Faith", name_pt: "Mágico da Fé", banlist: "forbidden" },
      { id: 2, name: "Pot of Greed", name_pt: "Pote da Ganância", banlist: "forbidden" },
      { id: 3, name: "Witch of the Black Forest", name_pt: "Bruxa", banlist: "forbidden" },
      { id: 4, name: "Kuriboh", name_pt: "Kuriboh" },
    ],
  });
  await page.goto("/admin/jogo");

  const banlist = page.getByRole("region", { name: "Banlist" });
  await banlist.getByText("Proibidas (3)").click();
  await expect(banlist.locator("details[open]").getByRole("listitem")).toHaveText([
    "Bruxa",
    "Mágico da Fé",
    "Pote da Ganância",
  ]);
});

test("o prêmio por época mostra a porcentagem de hoje e manda a nova", async ({ page }) => {
  await mockSession(page, { loggedIn: true, admin: true });
  const sent = await mockSettings(page, () => ({
    list: [...DEFAULTS.slice(0, -1), setting("era_bonus", { percent: 40 }, CHANGED)],
  }));
  await page.goto("/admin/jogo");

  const bonus = page.getByRole("region", { name: "Prêmio por época" });
  const percent = bonus.getByLabel("Prêmio a mais por época de diferença (%)");
  await expect(percent).toHaveValue("50");
  await percent.fill("40");
  await bonus.getByLabel("Motivo").fill("Prêmio menor");
  await expectAccessible(page);
  await bonus.getByRole("button", { name: "Salvar" }).click();

  await expect(bonus).toContainText("Mudado por Crowler em");
  await expect(percent).toHaveValue("40");
  expect(sent.find((item) => item.method === "PUT")).toEqual({
    method: "PUT",
    path: "/api/admin/settings/era_bonus",
    body: { value: { percent: 40 }, reason: "Prêmio menor", version: 0 },
  });
});

test("com o interruptor desligado, a loja, os personagens e o cadastro mostram a manutenção", async ({
  page,
}) => {
  await mockSession(page, {
    loggedIn: true,
    maintenance: { shop: "Arrumando a loja", characters: "Personagens em revisão" },
  });
  await page.goto("/loja");
  await expect(page.getByRole("heading", { level: 1, name: "Loja" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("status")).toHaveText("Em manutenção.");
  await expect(page.getByText("Arrumando a loja")).toBeVisible();
  await expectAccessible(page);

  await page.goto("/personagens");
  await expect(page.getByText("Personagens em revisão")).toBeVisible();
});

test("o cadastro desligado mostra a manutenção para quem não entrou", async ({ page }) => {
  await mockSession(page, { maintenance: { sign_up: "Cadastro fechado por hoje" } });
  await page.goto("/cadastro");

  await expect(page.getByRole("heading", { level: 1, name: "Criar conta" })).toBeVisible();
  await expect(page.getByText("Cadastro fechado por hoje")).toBeVisible();
});

test("o 503 da API atualiza a sessão e a criação de sala mostra a manutenção", async ({ page }) => {
  const session = await mockSession(page, { loggedIn: true });
  await page.route("**/api/rooms", (route) => {
    if (route.request().method() !== "POST") return route.fulfill({ json: { data: [] } });
    session.setMaintenance({ rooms: "Salas em manutenção até as 20h" });
    return route.fulfill(apiError(503, "Salas em manutenção até as 20h"));
  });
  await page.goto("/salas");
  await page.getByRole("button", { name: "Criar sala" }).click();

  const create = page.getByRole("region", { name: "Criar sala" });
  await expect(create.getByRole("status")).toHaveText(
    "Em manutenção. Salas em manutenção até as 20h",
  );
  await expect(create.getByRole("button", { name: "Criar sala" })).toHaveCount(0);
});
