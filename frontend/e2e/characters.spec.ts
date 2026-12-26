import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, mockSession, apiError, mockCatalog } from "./support.ts";

const character = (
  id: string,
  name: string,
  position: number,
  group: [string, string, string],
  extra: Record<string, unknown>,
) => ({
  id,
  name,
  position,
  era: "gx",
  era_bonus: 50,
  description: `O deck de ${name}.`,
  group: { id: group[0], name: group[1], short: group[2] },
  deck: `Deck de ${name}`,
  level: position < 3 ? position + 1 : 10,
  bonus: 60 * position,
  wins: 0,
  ...extra,
});

const ALUNOS: [string, string, string] = ["alunos", "Alunos da Academia", "Alunos"];
const LENDAS: [string, string, string] = ["lendas", "Lendas de Duel Monsters", "Lendas"];

const CHARACTERS = [
  character("chumley", "Chumley", 1, ALUNOS, {
    status: "beaten",
    wins: 2,
    signature: { id: 9, name: "Master of Oz", image: 27134689 },
  }),
  character("syrus", "Syrus", 2, ALUNOS, { status: "unlocked" }),
  character("yugi", "Yugi", 14, LENDAS, {
    status: "locked",
    unlock_hint: "Vença Kaiba para liberar.",
    signature: { id: 10, name: "Dark Magician", name_pt: "Mago Negro", image: 46986414 },
  }),
];

const DECKS = [
  {
    id: 3,
    name: "Deck inicial",
    updated_at: "2026-11-21T12:00:00Z",
    counts: { main: 40, extra: 0 },
  },
  {
    id: 4,
    name: "Heróis",
    updated_at: "2026-11-21T12:00:00Z",
    counts: { main: 40, extra: 5 },
  },
];

async function mockCharacters(page: Page, { decks = DECKS } = {}) {
  await page.route("**/api/characters", (route) =>
    route.fulfill({ json: { data: { characters: CHARACTERS, starters: [] } } }),
  );
  await page.route("**/api/decks", (route) => route.fulfill({ json: { data: decks } }));
}

test("o deck do personagem vencido vira receita: diz o que falta antes de criar, com o pacote", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  await mockCharacters(page);
  await mockCatalog(page, {
    cards: [
      { id: 1, name: "Big Koala", card_type: "Monster" },
      { id: 2, name: "Des Koala", card_type: "Monster" },
    ],
  });
  const missing = [
    { card_id: 1, quantity: 1, packs: [{ id: 10, name: "Pacote dos Coalas" }] },
    { card_id: 2, quantity: 2, packs: [] },
  ];
  let posted = false;
  await page.route("**/api/characters/chumley/recipe", (route) => {
    if (route.request().method() === "GET") {
      return route.fulfill({ json: { data: { cards: 45, owned: 42, missing } } });
    }
    posted = true;
    return route.fulfill({
      status: 201,
      json: { data: { deck_id: 7, name: "Deck de Chumley (Chumley)", missing } },
    });
  });
  await page.goto("/personagens");

  await expect(page.getByRole("button", { name: /Usar como receita/ })).toHaveCount(1);
  await page.getByRole("button", { name: "Usar como receita o deck de Chumley" }).click();
  const dialog = page.getByRole("dialog", { name: "Copiar o deck de Chumley" });
  await expect(dialog).toContainText("Deck de Chumley. O deck novo leva as cartas");
  await expect(dialog.getByRole("radio")).toHaveCount(0);
  await expect(dialog.getByRole("status")).toHaveText("Você tem 42 de 45 cartas desse deck.");
  await expect(
    dialog.getByRole("list", { name: "Faltam 3 cartas" }).getByRole("listitem"),
  ).toHaveText([
    "Big Koala (1 cópia, sai em Pacote dos Coalas)",
    "Des Koala (2 cópias, não sai em pacote)",
  ]);
  expect(posted).toBe(false);
  await expectAccessible(page);

  await dialog.getByRole("button", { name: "Criar o deck" }).click();
  await expect(dialog.getByRole("status")).toHaveText("Deck criado: Deck de Chumley (Chumley).");
  expect(posted).toBe(true);
  await expect(dialog.getByRole("list", { name: "Faltam 3 cartas" })).toBeVisible();
  await expect(dialog.getByRole("link", { name: "Abrir no Deck Edit" })).toHaveAttribute(
    "href",
    "/decks/7",
  );
});

test("sem conexão, os personagens dizem o que houve e tentam de novo", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await mockCharacters(page);
  let offline = true;
  await page.route("**/api/characters", (route) =>
    offline ? route.abort("internetdisconnected") : route.fallback(),
  );
  await page.goto("/personagens");
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Não deu para carregar os personagens. Sem conexão com o servidor.",
  );
  offline = false;
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page.locator("ol.characters > li").first()).toBeVisible();
});

test("um grupo por vez: abre no do próximo desafio e a aba escolhida fica no endereço", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  await mockCharacters(page);
  await page.goto("/personagens");

  const tabs = page.getByRole("group", { name: "Grupos de personagens" });
  await expect(
    tabs.getByRole("button", {
      name: "Alunos 1 de 2 vencidos, com o próximo desafio",
      pressed: true,
    }),
  ).toBeVisible();
  await expect(
    tabs.getByRole("button", { name: "Lendas 0 de 1 vencidos", pressed: false }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Alunos da Academia"]);
  const items = page.locator("ol.characters > li");
  await expect(items).toHaveCount(2);
  await expect(items.nth(0)).toContainText("Vencido 2 vezes");
  await expect(items.nth(0)).toContainText("Primeira vitória: a carta Master of Oz.");
  await expect(items.nth(1)).toContainText("Toda vitória: +120 DP.");
  await expect(items.nth(1)).toHaveClass(/next/);
  await expect(items.nth(1)).toContainText("Próximo desafio");
  await expect(items.nth(0)).not.toContainText("Próximo desafio");
  await expect(page.getByRole("button", { name: "Duelar contra Syrus" })).toBeVisible();
  await expectAccessible(page);

  await tabs.getByRole("button", { name: "Lendas 0 de 1 vencidos" }).click();
  await expect(page).toHaveURL(/\/personagens\?grupo=lendas$/);
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Lendas de Duel Monsters"]);
  await expect(items).toHaveCount(1);
  await expect(items.first()).toContainText("Vença Kaiba para liberar.");
  await expect(page.getByRole("button", { name: "Duelar contra Yugi" })).toHaveCount(0);
  await expect(page.locator("ol.characters")).toHaveAttribute("start", "14");

  await page.reload();
  await expect(
    tabs.getByRole("button", { name: "Lendas 0 de 1 vencidos", pressed: true }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Lendas de Duel Monsters"]);
});

test("cada personagem é uma carta com a arte em cima, a etiqueta do andamento, o nome e as estrelas do deck, 2 por linha no celular", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  await mockCharacters(page);
  await page.goto("/personagens");

  const items = page.locator("ol.characters > li");
  await expect(items.nth(0).getByRole("heading", { level: 3 })).toHaveText("Chumley");
  await expect(items.nth(0).getByRole("img", { name: "Deck de nível 2" })).toHaveText("★★");
  await expect(items.nth(1).getByRole("img", { name: "Deck de nível 3" })).toHaveText("★★★");
  await expect(items.locator(".character-lock-icon")).toHaveCount(0);
  await expect(items.nth(0).locator(".character-tag")).toHaveText("✓ Vencido 2 vezes");
  await expect(items.nth(1).locator(".character-tag")).toHaveText("Próximo desafio");

  await page.setViewportSize({ width: 390, height: 844 });
  const tops = await items.evaluateAll((list) => list.map((li) => li.getBoundingClientRect().top));
  expect(new Set(tops).size).toBe(1);
  const tabTops = await page
    .getByRole("group", { name: "Grupos de personagens" })
    .getByRole("button")
    .evaluateAll((list) => list.map((button) => button.getBoundingClientRect().top));
  expect(new Set(tabTops).size).toBe(1);

  await page.goto("/personagens?grupo=lendas");
  await expect(items.first().getByRole("img", { name: "Deck de nível 10" })).toHaveText(
    "★".repeat(10),
  );
  await expect(items.first().locator(".character-tag")).toHaveText("Trancado");
  await expect(items.first().locator(".character-lock-icon")).toBeVisible();
  expect(
    await items
      .first()
      .locator(".character-art img")
      .evaluate((img) => getComputedStyle(img).filter),
  ).toContain("brightness");
  await expectAccessible(page);
});

test("duelar abre o modal do deck e começa o duelo com o deck escolhido", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await mockCharacters(page);
  let body: unknown = null;
  await page.route("**/api/characters/syrus/duels", (route) => {
    body = route.request().postDataJSON();
    return route.fulfill({ status: 201, json: { data: { match_id: 77 } } });
  });
  await page.route("**/api/matches/77", (route) => route.fulfill(apiError(404, "Não encontrado.")));
  await page.goto("/personagens");

  await page.getByRole("button", { name: "Duelar contra Syrus" }).click();
  const dialog = page.getByRole("dialog", { name: "Duelar contra Syrus" });
  await expect(dialog).toContainText("Syrus joga com “Deck de Syrus”.");
  await expect(page).toHaveURL(/duelar=syrus/);
  await expectAccessible(page);
  await expect(dialog.locator(".art-head-image")).toHaveCount(0);
  await expect(dialog.getByRole("group", { name: "Seu deck" }).getByRole("radio")).toHaveCount(2);
  await expect(dialog.getByRole("radio", { name: /^Heróis/ })).toBeVisible();
  await expect(dialog.getByText("✓ Válido")).toHaveCount(2);
  await dialog.getByRole("radio", { name: /^Heróis/ }).check();
  await dialog.getByRole("button", { name: "Começar o duelo" }).click();

  await expect(page).toHaveURL(/\/duelo\/77$/);
  expect(body).toEqual({ deck_id: "4" });
  expect(await page.evaluate(() => localStorage.getItem("gx-deck-contra-personagens"))).toBe("4");
});

test("o motivo da recusa aparece no modal, e Cancelar fecha", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await mockCharacters(page);
  await page.route("**/api/characters/chumley/duels", (route) =>
    route.fulfill({
      status: 422,
      json: {
        error: {
          status: 422,
          message: "Termine o duelo que está em andamento antes de começar outro.",
        },
      },
    }),
  );
  await page.goto("/personagens?duelar=chumley");

  const dialog = page.getByRole("dialog", { name: "Duelar contra Chumley" });
  await expect(dialog.locator(".art-head-image img")).toHaveAttribute(
    "src",
    /\/cards\/m\/27134689\.webp$/,
  );
  await dialog.getByRole("button", { name: "Começar o duelo" }).click();
  await expect(dialog.getByRole("alert")).toHaveText(
    "Termine o duelo que está em andamento antes de começar outro.",
  );
  await dialog.getByRole("button", { name: "Cancelar" }).click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/personagens$/);
});

test("deck incompleto não começa o duelo: o modal diz o que falta e leva ao Deck Edit", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  await mockCharacters(page, {
    decks: [
      {
        id: 5,
        name: "Rascunho",
        updated_at: "2026-11-21T12:00:00Z",
        counts: { main: 12, extra: 0 },
      },
    ],
  });
  await page.goto("/personagens?duelar=syrus");

  const dialog = page.getByRole("dialog", { name: "Duelar contra Syrus" });
  await expect(dialog.getByRole("button", { name: "Começar o duelo" })).toBeDisabled();
  await expect(dialog).toContainText("O Main Deck tem 12 cartas: precisa ter de 40 a 60.");
  await expect(dialog.getByRole("link", { name: "Abrir no Deck Edit" })).toHaveAttribute(
    "href",
    "/decks/5",
  );
});

test("bloqueado não abre pelo endereço; sem deck, manda montar um", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await mockCharacters(page, { decks: [] });
  await page.goto("/personagens?duelar=yugi");
  await expect(page.getByRole("heading", { name: "Personagens" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.getByRole("button", { name: "Duelar contra Syrus" }).click();
  await expect(
    page.getByRole("dialog").getByRole("link", { name: "Monte um deck" }),
  ).toHaveAttribute("href", "/decks");
});

test("sem conseguir ler os decks, a janela avisa e deixa tentar de novo (GXP-357)", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  await mockCharacters(page);
  let down = true;
  await page.route("**/api/decks", (route) =>
    down ? route.fulfill(apiError(422, "Tente mais tarde.")) : route.fallback(),
  );
  await page.goto("/personagens?duelar=syrus");
  const dialog = page.getByRole("dialog", { name: "Duelar contra Syrus" });
  await expect(dialog.getByRole("alert")).toContainText("Não deu para carregar os seus decks.");
  await expect(dialog.getByRole("button", { name: "Começar o duelo" })).toHaveCount(0);

  down = false;
  await dialog.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(dialog.getByRole("radio", { name: /^Deck inicial/ })).toBeChecked();
});

test("enquanto o jogador escolhe, o catálogo que a mesa usa já é buscado", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await mockCharacters(page);
  const catalog = page.waitForRequest(
    (request) => new URL(request.url()).pathname === "/api/cards",
  );
  await page.goto("/personagens");
  await catalog;
});

test("com um duelo em andamento, o modal não começa outro e leva de volta à mesa", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true, duel: { match_id: 31, room_code: null } });
  await mockCharacters(page);
  await page.goto("/personagens");
  await expect(page.getByRole("link", { name: "Voltar para a mesa" })).toHaveAttribute(
    "href",
    "/duelo/31",
  );

  await page.getByRole("button", { name: "Duelar contra Chumley" }).click();
  const dialog = page.getByRole("dialog", { name: "Duelar contra Chumley" });
  const start = dialog.getByRole("button", { name: "Começar o duelo" });
  await expect(start).toBeDisabled();
  await expect(start).toHaveAccessibleDescription(/Termine o duelo em andamento/);
  await expect(dialog.getByRole("link", { name: "Voltar para a mesa" })).toHaveAttribute(
    "href",
    "/duelo/31",
  );
});

test("com uma sala aberta, duelar pergunta antes do modal do deck e manda trocar", async ({
  page,
}) => {
  await mockSession(page, {
    loggedIn: true,
    room: { code: "ABC234", owner: true, status: "waiting" },
  });
  await mockCharacters(page);
  let body: unknown = null;
  await page.route("**/api/characters/syrus/duels", (route) => {
    body = route.request().postDataJSON();
    return route.fulfill({ status: 201, json: { data: { match_id: 77 } } });
  });
  await page.route("**/api/matches/77", (route) => route.fulfill(apiError(404, "Não encontrado.")));
  await page.goto("/personagens");

  await page.getByRole("button", { name: "Duelar contra Syrus" }).click();
  const question = page.getByRole("dialog", { name: "Você já está na sala ABC234" });
  await expect(question).toContainText("Apagar essa sala e duelar contra Syrus?");
  await expectAccessible(page);
  await question.getByRole("button", { name: "Cancelar" }).click();
  await expect(question).toBeHidden();
  await expect(page).not.toHaveURL(/duelar=/);

  await page.getByRole("button", { name: "Duelar contra Syrus" }).click();
  await question.getByRole("button", { name: "Apagar e duelar" }).click();
  const deck = page.getByRole("dialog", { name: "Duelar contra Syrus" });
  await deck.getByRole("button", { name: "Começar o duelo" }).click();

  await expect(page).toHaveURL(/\/duelo\/77$/);
  expect(body).toEqual({ deck_id: "3", replace: true });
});
