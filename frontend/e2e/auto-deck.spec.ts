import { expect, test, type Page } from "@playwright/test";
import { apiError, expectAccessible, mockCatalog, mockSession } from "./support.ts";

const cards = [
  { id: 1, name: "Dark Magician", name_pt: "Mago Negro", card_type: "Monster" },
  { id: 2, name: "Pot of Greed", card_type: "Spell", banlist: "forbidden" },
  { id: 3, name: "Dark Paladin", card_type: "Monster", monster_types: ["Fusion"] },
  { id: 4, name: "Buster Blader", name_pt: "Caçador de Dragões", card_type: "Monster" },
  { id: 5, name: "Mirror Force", name_pt: "Força Espelho", card_type: "Trap" },
  { id: 6, name: "Kuriboh", card_type: "Monster" },
];
const row = (card_id: number, quantity: number, section = "main") => ({
  card_id,
  quantity,
  section,
  destiny: false,
});
const strong = {
  cards: [row(1, 3), row(5, 37)],
  matching: 20,
  weak: false,
  stuck: [],
  missing: [],
};
const deck = {
  id: 7,
  name: "Deck de Mago Negro",
  updated_at: "2026-12-23T12:00:00Z",
  cards: [row(1, 2)],
  valid: false,
  errors: [],
};

test.beforeEach(async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await mockCatalog(page, { cards });
  await page.route("**/api/collection", (route) =>
    route.fulfill({
      json: {
        data: [1, 2, 3, 5].map((card_id) => ({ card_id, quantity: 3 })),
        meta: { total: { owned: 4, cards: 6, percent: 66 }, packs: [], eras: [] },
      },
    }),
  );
  await page.route("**/api/cards/*", (route) =>
    route.fulfill({ json: { data: { ...cards[0], text: "The ultimate wizard.", source: "" } } }),
  );
  await page.route("**/api/decks/7", (route) => route.fulfill({ json: { data: deck } }));
});

async function mockBuild(page: Page, built: unknown) {
  const asked: unknown[] = [];
  await page.route("**/api/decks/build", (route) => {
    asked.push(route.request().postDataJSON().cards);
    return route.fulfill({ json: { data: built } });
  });
  return asked;
}

const dialog = (page: Page) => page.getByRole("dialog", { name: "Montar deck automático" });

test("escolhe uma carta da coleção, vê o deck montado em volta dela e cria", async ({ page }) => {
  const asked = await mockBuild(page, strong);
  let created: { name: string; cards: unknown[] } | undefined;
  await page.route("**/api/decks", (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: { data: [] } });
    created = route.request().postDataJSON();
    return route.fulfill({ status: 201, json: { data: deck } });
  });
  await page.goto("/decks");
  await page.getByRole("button", { name: "Montar deck automático" }).click();

  const mine = dialog(page).getByRole("list", { name: "Suas cartas" });
  await expect(mine.getByRole("button")).toHaveText([
    "Dark Paladin",
    "Força Espelho",
    "Mago Negro",
  ]);
  await expectAccessible(page);
  await dialog(page).getByLabel("Nome da carta").fill("mago");
  await expect(dialog(page).getByRole("status")).toHaveText("1 carta");
  await mine.getByRole("button", { name: "Mago Negro" }).click();

  await expect(dialog(page).getByText("Deck montado em volta de Mago Negro.")).toBeVisible();
  expect(asked).toEqual([[row(1, 3)]]);
  await expect(dialog(page).getByRole("list", { name: "Monstros 3" })).toBeVisible();
  await expect(dialog(page).getByRole("list", { name: "O que saber deste deck" })).toHaveCount(0);
  await expectAccessible(page);
  await dialog(page).getByRole("button", { name: "Mago Negro (3 cópias)" }).click();
  await expect(page.getByText("The ultimate wizard.")).toBeVisible();
  await page.getByRole("dialog").last().getByRole("button", { name: "Fechar" }).click();
  await expect(page.getByText("The ultimate wizard.")).toBeHidden();
  await dialog(page).getByRole("button", { name: "Criar este deck" }).click();

  await expect(page).toHaveURL(/\/decks\/7$/);
  expect(created).toEqual({ name: "Deck de Mago Negro", cards: strong.cards });
});

test("avisa o que falta e o que está fraco, e deixa escolher outra carta", async ({ page }) => {
  const asked = await mockBuild(page, {
    cards: [row(3, 1, "extra"), row(5, 3)],
    matching: 0,
    weak: true,
    stuck: [3],
    missing: [4],
  });
  await page.route("**/api/decks", (route) => route.fulfill({ json: { data: [] } }));
  await page.goto("/decks");
  await page.getByRole("button", { name: "Montar deck automático" }).click();
  await dialog(page).getByRole("button", { name: "Dark Paladin" }).click();

  const notes = dialog(page).getByRole("list", { name: "O que saber deste deck" });
  await expect(notes.getByRole("listitem")).toHaveText([
    "Falta na sua coleção: Caçador de Dragões. Dark Paladin depende disso para funcionar.",
    "Suas cartas só dão para 3 das 40 do Main Deck.",
    "Este deck ainda sai fraco. Abra mais pacotes e monte de novo.",
    "Nenhuma outra carta do deck combina com Dark Paladin. As outras são as melhores que você tem para completar.",
  ]);
  expect(asked).toEqual([[row(3, 1, "extra")]]);
  await expectAccessible(page);
  await dialog(page).getByRole("button", { name: "Escolher outra carta" }).click();
  await expect(dialog(page).getByRole("list", { name: "Suas cartas" })).toBeVisible();
});

test("se a montagem falhar, mostra o motivo e deixa tentar com outra carta", async ({ page }) => {
  await page.route("**/api/decks", (route) => route.fulfill({ json: { data: [] } }));
  await page.route("**/api/decks/build", (route) =>
    route.fulfill(apiError(422, "Escolha cartas que você tem.")),
  );
  await page.goto("/decks");
  await page.getByRole("button", { name: "Montar deck automático" }).click();
  await dialog(page).getByRole("button", { name: "Mago Negro" }).click();

  await expect(dialog(page).getByRole("alert")).toHaveText("Escolha cartas que você tem.");
  await expect(dialog(page).getByRole("button", { name: "Escolher outra carta" })).toBeVisible();
});

test("no editor, completa o deck começado, e o Desfazer volta como estava", async ({ page }) => {
  const asked = await mockBuild(page, { ...strong, matching: 3 });
  await page.goto("/decks/7");
  const complete = page.getByRole("button", { name: "Completar sozinho" });
  await complete.click();

  await expect(page.getByRole("heading", { name: "Main Deck 40 · Extra Deck 0" })).toBeVisible();
  expect(asked).toEqual([deck.cards]);
  await expect(complete).toBeDisabled();
  await expect(page.getByRole("list", { name: "O que saber deste deck" })).toHaveText(
    "Só 3 cartas do deck combinam com as que você já tinha posto. As outras são as melhores que você tem para completar.",
  );
  await expect(page.getByText("O jogo completou o deck: 40 no Main e 0 no Extra.")).toBeAttached();
  await expect(page.getByRole("button", { name: "Salvar", exact: true })).toBeEnabled();
  await expectAccessible(page);
  await page
    .getByRole("button", { name: "Desfazer: tirar as cartas que o jogo pôs", exact: true })
    .click();
  await expect(page.getByRole("heading", { name: "Main Deck 2 · Extra Deck 0" })).toBeVisible();
  await expect(page.getByRole("list", { name: "O que saber deste deck" })).toHaveCount(0);
});

test("no editor, o deck vazio diz por que não dá para completar, e a falha aparece", async ({
  page,
}) => {
  await page.route("**/api/decks/8", (route) =>
    route.fulfill({ json: { data: { ...deck, id: 8, cards: [] } } }),
  );
  await page.route("**/api/decks/build", (route) => route.abort());
  await page.goto("/decks/8");
  const complete = page.getByRole("button", { name: "Completar sozinho" });
  await expect(complete).toBeDisabled();
  await expect(complete).toHaveAccessibleDescription(
    "Para o jogo completar o deck, ponha pelo menos uma carta.",
  );
  await page.goto("/decks/7");
  await complete.click();
  await expect(page.getByRole("alert")).toHaveText("Sem conexão. Tente de novo.");
});
