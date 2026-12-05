import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, mockSession } from "./support.ts";

const character = (
  id: string,
  name: string,
  position: number,
  group: [string, string],
  extra: Record<string, unknown>,
) => ({
  id,
  name,
  position,
  description: `O deck de ${name}.`,
  group: { id: group[0], name: group[1] },
  deck: `Deck de ${name}`,
  bonus: 60 * position,
  wins: 0,
  ...extra,
});

const ALUNOS: [string, string] = ["alunos", "Alunos da Academia"];
const LENDAS: [string, string] = ["lendas", "Lendas de Duel Monsters"];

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
    route.fulfill({ json: { data: { characters: CHARACTERS } } }),
  );
  await page.route("**/api/decks", (route) => route.fulfill({ json: { data: decks } }));
}

test("o deck do personagem vencido vira receita: cria o deck e diz o que falta, com o pacote", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  await mockCharacters(page);
  await page.route("**/api/cards", (route) =>
    route.fulfill({
      json: {
        data: [
          { id: 1, name: "Big Koala", card_type: "Monster" },
          { id: 2, name: "Des Koala", card_type: "Monster" },
        ],
      },
    }),
  );
  await page.route("**/api/packs", (route) => route.fulfill({ json: { data: [] } }));
  // Faltam 1 Big Koala, que sai num pacote, e 2 Des Koala, que não sai em nenhum (GXP-154).
  const recipe = {
    deck_id: 7,
    name: "Deck de Chumley (Chumley)",
    missing: [
      { card_id: 1, quantity: 1, packs: [{ id: 10, name: "Pacote dos Coalas" }] },
      { card_id: 2, quantity: 2, packs: [] },
    ],
  };
  const created = page.waitForRequest("**/api/characters/chumley/recipe");
  await page.route("**/api/characters/chumley/recipe", (route) =>
    route.fulfill({ status: 201, json: { data: recipe } }),
  );
  await page.goto("/personagens");

  // Só o vencido tem a receita.
  await expect(page.getByRole("button", { name: /Usar como receita/ })).toHaveCount(1);
  await page.getByRole("button", { name: "Usar como receita o deck de Chumley" }).click();
  const dialog = page.getByRole("dialog", { name: "Receita: Deck de Chumley" });
  await dialog.getByRole("button", { name: "Criar o deck" }).click();
  await created;

  await expect(dialog.getByRole("status")).toHaveText("Deck criado: Deck de Chumley (Chumley).");
  await expect(
    dialog.getByRole("list", { name: "Faltam 3 cartas" }).getByRole("listitem"),
  ).toHaveText([
    "Big Koala (1 cópia, sai em Pacote dos Coalas)",
    "Des Koala (2 cópias, não sai em pacote)",
  ]);
  await expect(dialog.getByRole("link", { name: "Abrir no Deck Edit" })).toHaveAttribute(
    "href",
    "/decks/7",
  );
  await expectAccessible(page);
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

test("sem login, pede para entrar", async ({ page }) => {
  await mockSession(page);
  await page.goto("/personagens");

  await expect(page.getByRole("link", { name: "Entre na sua conta" })).toBeVisible();
});

test("a lista em grupos, na ordem: vencido, liberado e bloqueado com a dica", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await mockCharacters(page);
  await page.goto("/personagens");

  await expect(page.getByRole("heading", { level: 2 })).toHaveText([
    "Alunos da Academia",
    "Lendas de Duel Monsters",
  ]);
  const items = page.locator("ol.characters > li");
  await expect(items).toHaveCount(3);
  await expect(items.nth(0)).toContainText("Vencido 2 vezes");
  await expect(items.nth(0)).toContainText("Primeira vitória: a carta Master of Oz.");
  await expect(items.nth(1)).toContainText("Toda vitória: +120 DP.");
  // A escada destaca o próximo a vencer.
  await expect(items.nth(1)).toHaveClass(/next/);
  await expect(items.nth(1)).toContainText("Próximo desafio");
  await expect(items.nth(0)).not.toContainText("Próximo desafio");
  await expect(page.getByRole("button", { name: "Duelar contra Syrus" })).toBeVisible();
  await expect(items.nth(2)).toContainText("Vença Kaiba para liberar.");
  await expect(page.getByRole("button", { name: "Duelar contra Yugi" })).toHaveCount(0);
  // O Yugi é o 14º da lista, mesmo no grupo dele.
  await expect(page.locator("ol.characters").nth(1)).toHaveAttribute("start", "14");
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
  await page.route("**/api/matches/77", (route) =>
    route.fulfill({ status: 404, json: { error: { status: 404, message: "Não encontrado." } } }),
  );
  await page.goto("/personagens");

  await page.getByRole("button", { name: "Duelar contra Syrus" }).click();
  const dialog = page.getByRole("dialog", { name: "Duelar contra Syrus" });
  await expect(dialog).toContainText("Deck dele: Deck de Syrus.");
  await expect(page).toHaveURL(/duelar=syrus/);
  await expectAccessible(page);
  await dialog.getByLabel("Seu deck").selectOption("Heróis");
  await dialog.getByRole("button", { name: "Começar o duelo" }).click();

  await expect(page).toHaveURL(/\/duelo\/77$/);
  expect(body).toEqual({ deck_id: "4" });
  // O deck fica lembrado para a próxima vez.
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
  // O aviso do topo (o mesmo de todas as páginas) aparece uma vez só.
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
  await page.route("**/api/matches/77", (route) =>
    route.fulfill({ status: 404, json: { error: { status: 404, message: "Não encontrado." } } }),
  );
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
