import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, mockSession, apiError, mockCatalog } from "./support.ts";
import { spinnerProblems } from "./layoutCheck.ts";

const cards = [
  {
    id: 1,
    name: "Dark Magician",
    name_pt: "Mago Negro",
    card_type: "Monster",
    monster_types: ["Normal"],
    level: 7,
    atk: 2500,
    def: 2100,
  },
  {
    id: 2,
    name: "Pot of Greed",
    name_pt: "Pote da Ganância",
    card_type: "Spell",
    property: "Normal",
    banlist: "forbidden",
  },
  {
    id: 3,
    name: "Elemental HERO Flame Wingman",
    card_type: "Monster",
    monster_types: ["Fusion", "Effect"],
    level: 6,
    atk: 2100,
    def: 1200,
  },
  { id: 4, name: "Mirror Force", name_pt: "Força Espelho", card_type: "Trap", property: "Normal" },
];
const deck = {
  id: 7,
  name: "Heróis",
  updated_at: "2026-11-08T12:00:00.000-03:00",
  cards: [
    { card_id: 1, section: "main", quantity: 2, destiny: false },
    { card_id: 2, section: "main", quantity: 1, destiny: false },
    { card_id: 3, section: "extra", quantity: 1, destiny: false },
  ],
  valid: false,
  errors: [],
};
const collection = {
  data: [1, 2, 3].map((card_id) => ({
    card_id,
    quantity: card_id === 1 ? 3 : 1,
    obtained_at: card_id === 3 ? "2026-11-20T21:00:00.000-03:00" : "2026-11-08T12:00:00.000-03:00",
    new: card_id === 3,
  })),
  meta: { total: { owned: 3, cards: 3, percent: 100 }, packs: [], eras: [] },
};

async function mockDeckApi(page: Page) {
  await mockSession(page, { loggedIn: true });
  await mockCatalog(page, { cards });
  await page.route("**/api/collection", (route) => route.fulfill({ json: collection }));
  await page.route("**/api/decks/7", (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: { data: deck } });
    if (route.request().method() === "DELETE") return route.fulfill({ status: 204 });
    const body = route.request().postDataJSON();
    return route.fulfill({
      json: { data: { ...deck, name: body.name, cards: body.cards, sleeve: body.sleeve } },
    });
  });
  await page.route("**/api/decks", (route) => {
    if (route.request().method() === "GET") {
      return route.fulfill({
        json: {
          data: [
            {
              id: 7,
              name: "Heróis",
              updated_at: deck.updated_at,
              last_used_at: "2026-12-19T12:00:00.000-03:00",
              counts: { main: 3, extra: 1 },
              valid: false,
              cover: [46986414, 89631139, 55144522],
            },
            {
              id: 8,
              name: "Lendas",
              updated_at: deck.updated_at,
              last_used_at: "2026-12-18T20:00:00.000-03:00",
              counts: { main: 40, extra: 2 },
              valid: true,
              cover: [],
            },
          ],
        },
      });
    }
    return route.fulfill({ status: 201, json: { data: deck } });
  });
  await page.route("**/api/decks/import", (route) =>
    route.fulfill({
      status: 201,
      json: { data: deck, meta: { warnings: ["O código 12345 não está no pool."] } },
    }),
  );
  await page.route("**/api/cards/1", (route) =>
    route.fulfill({
      json: {
        data: { ...cards[0], text: "The ultimate wizard.", source: "https://yugipedia.com" },
      },
    }),
  );
  await page.route("**/api/decks/99", (route) => route.fulfill(apiError(404, "Não encontrado.")));
}

test.beforeEach(async ({ page }) => mockDeckApi(page));

async function rename(page: Page, name: string) {
  await page.getByRole("button", { name: "Renomear o deck" }).click();
  await page.getByLabel("Nome do deck").fill(name);
  await page.getByLabel("Nome do deck").press("Enter");
}

const cardPanel = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

test("mostra o deck em cartas pequenas por tipo, com o resumo, e valida ao vivo", async ({
  page,
}) => {
  await page.goto("/decks/7");

  await expect(page.getByRole("heading", { level: 1, name: "Heróis" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Main Deck 3 · Extra Deck 1" })).toBeVisible();
  const monsters = page.getByRole("list", { name: "Monstros 2" });
  const spells = page.getByRole("list", { name: "Magias 1" });
  await expect(monsters.getByRole("listitem")).toHaveCount(1);
  await expect(monsters.getByRole("button", { name: "Mago Negro (2 cópias)" })).toBeVisible();
  await expect(spells).toContainText("Pote da Ganância");
  const summary = page.getByRole("list", { name: "Monstros, magias e armadilhas" });
  await expect(summary.getByRole("listitem")).toHaveText([
    "2 monstros",
    "1 magia",
    "0 armadilhas",
    "1 no Extra",
  ]);
  const levels = page.getByRole("list", { name: "Monstros do Main por nível" });
  await expect(levels.getByRole("listitem")).toHaveText(["Nível 7 ou mais: 2"]);
  const top = (list: typeof spells) => list.evaluate((item) => item.getBoundingClientRect().top);
  expect(await top(spells)).toBeGreaterThan(await top(monsters));
  await expect(page.getByText("2 problemas", { exact: true })).toBeVisible();
  const problems = page.getByRole("list", { name: "Problemas do deck" });
  await expect(problems).toContainText("O Main Deck precisa ter de 40 a 60 cartas (tem 3).");
  await expect(problems).toContainText("Pote da Ganância está proibida.");

  await monsters.getByRole("button", { name: /^Mago Negro/ }).click();
  const panel = cardPanel(page, "Mago Negro");
  await expect(panel).toContainText("Nível 7 · ATK 2500 / DEF 2100.");
  await expect(panel).toContainText("Você tem 3. No deck: 2.");
  await panel.getByRole("button", { name: "Pôr mais uma" }).click();
  await expect(page.getByRole("heading", { name: "Main Deck 4 · Extra Deck 1" })).toBeVisible();
  await expect(summary.getByRole("listitem").first()).toHaveText("3 monstros");
  await expect(levels.getByRole("listitem")).toHaveText(["Nível 7 ou mais: 3"]);
  await expect(problems).toContainText("(tem 4)");
  await expect(panel.getByRole("button", { name: "Pôr mais uma" })).toBeDisabled();
  await expect(panel).toContainText("Já tem 3 no deck.");

  await expect(page.getByRole("list", { name: "Fusão 1" })).toContainText(
    "Elemental HERO Flame Wingman",
  );
  await expectAccessible(page);
});

test("renomeia, marca Destiny, tira uma cópia e salva; o Salvo não parece clicável", async ({
  page,
}) => {
  let saved: { name: string; cards: unknown[] } | undefined;
  page.on("request", (request) => {
    if (request.method() === "PATCH") saved = request.postDataJSON();
  });
  await page.goto("/decks/7");
  await rename(page, "Heróis do Jaden");
  await expect(page.getByRole("heading", { level: 1, name: "Heróis do Jaden" })).toBeVisible();
  await page
    .getByRole("region", { name: "Deck", exact: true })
    .getByRole("button", { name: /^Mago Negro/ })
    .click();
  const panel = cardPanel(page, "Mago Negro");
  await panel.getByLabel("Destiny").check();
  await expect(page.getByRole("button", { name: "Mago Negro (2 cópias, Destiny)" })).toBeVisible();
  await panel.getByRole("button", { name: "Tirar uma" }).click();
  await page.getByRole("button", { name: "Salvar" }).click();

  const done = page.getByRole("button", { name: "Salvo" });
  await expect(done).toBeDisabled();
  expect(await done.evaluate((button) => getComputedStyle(button).backgroundImage)).toBe("none");
  await expect(page.getByRole("status").filter({ hasText: "Deck salvo." })).toBeAttached();
  expect(saved?.name).toBe("Heróis do Jaden");
  expect(saved?.cards).toEqual([
    { card_id: 1, section: "main", quantity: 1, destiny: true },
    { card_id: 2, section: "main", quantity: 1, destiny: false },
    { card_id: 3, section: "extra", quantity: 1, destiny: false },
  ]);
});

test("escolhe o verso do deck: cores livres, personagem só depois de vencido (GXP-284)", async ({
  page,
}) => {
  const character = (id: string, name: string, status: string, image: number) => ({
    id,
    name,
    position: 1,
    description: "",
    group: { id: "alunos", name: "Alunos da Academia", short: "Alunos" },
    deck: "Deck",
    bonus: 40,
    wins: status === "beaten" ? 1 : 0,
    status,
    signature: { id: 1, name, image },
  });
  await page.route("**/api/characters", (route) =>
    route.fulfill({
      json: {
        data: {
          characters: [
            character("chumley", "Chumley", "beaten", 11111111),
            character("syrus", "Syrus", "unlocked", 22222222),
          ],
        },
      },
    }),
  );
  let saved: { sleeve?: string } | undefined;
  page.on("request", (request) => {
    if (request.method() === "PATCH") saved = request.postDataJSON();
  });
  await page.goto("/decks/7");
  await page.getByRole("button", { name: "Verso" }).click();

  const dialog = page.getByRole("dialog", { name: "Verso do deck" });
  await expect(dialog.getByRole("radio", { name: "Original" })).toBeChecked();
  await expect(dialog.getByRole("radio", { name: /Syrus/ })).toBeDisabled();
  await expect(dialog.getByText("Vença para liberar")).toHaveCount(1);
  await expect(dialog.locator(".sleeve-art").first()).toHaveAttribute("style", /11111111/);
  await expectAccessible(page);

  await dialog.getByText("Vermelho").click();
  await expect(dialog.getByRole("radio", { name: "Vermelho" })).toBeChecked();
  await dialog.getByRole("button", { name: "Fechar" }).click();
  await expect(page.locator(".sleeve-button .sleeve-preview")).toHaveClass(/sleeve-vermelho/);
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("button", { name: "Salvo" })).toBeDisabled();
  expect(saved?.sleeve).toBe("vermelho");

  await page.getByRole("button", { name: "Verso" }).click();
  await dialog.getByText("Chumley").click();
  await dialog.getByRole("button", { name: "Fechar" }).click();
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect.poll(() => saved?.sleeve).toBe("personagem:chumley");
});

test("tirar uma cópia sem querer: Desfazer volta o deck como estava", async ({ page }) => {
  await page.goto("/decks/7");
  const monsters = page.getByRole("list", { name: /^Monstros \d/ });
  await monsters.getByRole("button", { name: /^Mago Negro/ }).click();
  const panel = cardPanel(page, "Mago Negro");
  await panel.getByLabel("Destiny").check();
  await panel.getByRole("button", { name: "Tirar uma" }).click();
  await panel.getByRole("button", { name: "Tirar uma" }).click();
  await expect(monsters).toHaveCount(0);
  await expect(panel).toContainText("No deck: 0.");
  await expect(
    page.getByRole("status").filter({ hasText: "Saiu uma cópia de Mago Negro." }),
  ).toBeAttached();

  await page.getByRole("button", { name: "Desfazer: voltar Mago Negro para o deck" }).click();
  await expect(page.getByRole("button", { name: "Mago Negro (1 cópia, Destiny)" })).toBeVisible();
  await expect(panel.getByLabel("Destiny")).toBeChecked();
  await expect(page.getByRole("button", { name: /^Desfazer/ })).toHaveCount(0);
  await expectAccessible(page);
});

test("sair do deck com mudança sem salvar pergunta antes, e salvo não pergunta", async ({
  page,
}) => {
  await page.goto("/decks/7");
  await rename(page, "Heróis do Jaden");
  const topbar = page.getByRole("navigation", { name: "Principal" });
  await topbar.getByRole("link", { name: "Coleção" }).click();

  const ask = page.getByRole("dialog", { name: "Sair sem salvar?" });
  await expect(ask).toBeVisible();
  await expectAccessible(page);
  await ask.getByRole("button", { name: "Continuar editando" }).click();
  await expect(page).toHaveURL("/decks/7");
  await expect(page.getByRole("heading", { level: 1, name: "Heróis do Jaden" })).toBeVisible();

  await topbar.getByRole("link", { name: "Coleção" }).click();
  await ask.getByRole("button", { name: "Sair sem salvar" }).click();
  await expect(page).toHaveURL("/colecao");

  await page.goto("/decks/7");
  await rename(page, "Heróis do Jaden");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("button", { name: "Salvo" })).toBeDisabled();
  await topbar.getByRole("link", { name: "Coleção" }).click();
  await expect(page).toHaveURL("/colecao");
});

test("renomear com o nome vazio volta para o nome salvo", async ({ page }) => {
  await page.goto("/decks/7");
  await rename(page, "   ");

  await expect(page.getByRole("heading", { level: 1, name: "Heróis" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Salvo" })).toBeDisabled();
});

test("avisa do deck que não existe", async ({ page }) => {
  await page.goto("/decks/99");

  await expect(page.getByRole("heading", { level: 1, name: "Deck não encontrado" })).toBeVisible();
});

test("lista os decks pela barra do topo e cria um novo", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Principal" })
    .getByRole("link", { name: "Decks" })
    .click();

  const decks = page.getByRole("list", { name: "Seus decks" });
  const heroes = decks.getByRole("listitem").filter({ hasText: "Heróis" });
  const legends = decks.getByRole("listitem").filter({ hasText: "Lendas" });
  await expect(heroes).toContainText("Faltam 37 cartas · 3 no Main · 1 no Extra");
  await expect(heroes).toContainText("Último usado");
  await expect(legends).toContainText("✓ Válido · 40 no Main · 2 no Extra");
  await expect(legends).not.toContainText("Último usado");
  await expect(heroes.locator("img")).toHaveCount(3);
  await expect(heroes.locator("img").first()).toHaveAttribute("src", /\/cards\/m\/46986414\.webp$/);
  await expect(legends.locator("img")).toHaveCount(0);
  await expect(heroes.getByRole("link", { name: "Editar Heróis" })).toHaveAttribute(
    "href",
    "/decks/7",
  );
  await expect(heroes.getByRole("link", { name: "Exportar Heróis (.ydk)" })).toHaveAttribute(
    "href",
    "/api/decks/7/export.ydk",
  );
  await expect(decks.getByRole("button", { name: "Novo deck" })).toBeVisible();
  await expectAccessible(page);

  await page.getByRole("button", { name: "Criar deck novo" }).click();
  await expect(page).toHaveURL("/decks/7");
});

test("no celular, os decks ficam um embaixo do outro e o Novo deck tracejado cria um", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/decks");
  const tiles = page.getByRole("list", { name: "Seus decks" }).getByRole("listitem");
  await expect(tiles).toHaveCount(3);
  const [first, second] = await tiles.evaluateAll((items) =>
    items.slice(0, 2).map((item) => item.getBoundingClientRect()),
  );
  expect(second?.top ?? 0).toBeGreaterThan(first?.bottom ?? 0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  await page.getByRole("button", { name: "Novo deck" }).click();
  await expect(page).toHaveURL("/decks/7");
});

async function mockBeaten(page: Page) {
  const character = (id: string, name: string, deckName: string, status: string) => ({
    id,
    position: 1,
    name,
    era: "gx",
    era_bonus: 50,
    description: "",
    group: { id: "alunos", name: "Alunos da Academia", short: "Alunos" },
    deck: deckName,
    level: 1,
    bonus: 60,
    wins: status === "beaten" ? 1 : 0,
    status,
  });
  const characters = [
    character("chumley", "Chumley", "Oz Show", "beaten"),
    character("syrus", "Syrus", "Roid Rush", "unlocked"),
    character("zane", "Zane", "Cyberdark", "beaten"),
  ];
  await page.route("**/api/characters", (route) =>
    route.fulfill({ json: { data: { characters, starters: [] } } }),
  );
  const missing = [{ card_id: 1, quantity: 2, packs: [{ id: 10, name: "Pacote dos Magos" }] }];
  const recipes = [
    { id: "chumley", cards: 45, owned: 43, missing, name: "Oz Show (Chumley)" },
    { id: "zane", cards: 40, owned: 40, missing: [], name: "Cyberdark (Zane)" },
  ];
  await page.route("**/api/characters/recipes", (route) =>
    route.fulfill({
      json: { data: recipes.map(({ id, cards, owned }) => ({ id, cards, owned })) },
    }),
  );
  for (const { id, cards, owned, missing, name } of recipes) {
    await page.route(`**/api/characters/${id}/recipe`, (route) =>
      route.request().method() === "GET"
        ? route.fulfill({ json: { data: { cards, owned, missing } } })
        : route.fulfill({ status: 201, json: { data: { deck_id: 8, name, missing } } }),
    );
  }
}

test("copia o deck de um personagem vencido pela tela de decks, com o que falta antes de criar", async ({
  page,
}) => {
  await mockBeaten(page);
  await page.goto("/decks");

  await page.getByRole("button", { name: "Copiar deck de personagem" }).click();
  const dialog = page.getByRole("dialog", { name: "Copiar o deck de Chumley" });
  const choice = dialog.getByRole("group", { name: "Personagem vencido" });
  await expect(choice.getByRole("radio")).toHaveCount(2);
  await expect(choice.getByRole("radio", { checked: true })).toHaveAccessibleName(
    "Chumley Oz Show 43 de 45 cartas Faltam 2 cartas",
  );
  await expect(choice.getByRole("radio", { name: /^Zane/ })).toHaveAccessibleName(
    "Zane Cyberdark 40 de 40 cartas ✓ Completo",
  );
  await expect(
    dialog.getByRole("group", { name: "Época" }).getByRole("button", { name: "GX 2 de 3" }),
  ).toHaveAttribute("aria-pressed", "true");
  const missingList = dialog.getByRole("list", { name: "Faltam 2 cartas" });
  await expect(missingList).toBeHidden();
  await dialog.getByText("Faltam 2 cartas", { exact: true }).last().click();
  await expect(missingList).toContainText("2 cópias, sai em Pacote dos Magos");
  await expectAccessible(page);
  await dialog.getByRole("button", { name: "Criar o deck" }).click();

  await expect(dialog.getByRole("status")).toHaveText("Deck criado: Oz Show (Chumley).");
  await expect(choice).toHaveCount(0);
  await expect(missingList).toBeVisible();
  await expect(dialog.getByRole("link", { name: "Abrir no Deck Edit" })).toHaveAttribute(
    "href",
    "/decks/8",
  );
});

test("com a lista comprida, o botão de criar fica à vista, encostado no fim da janela", async ({
  page,
}) => {
  await mockBeaten(page);
  await page.setViewportSize({ width: 360, height: 480 });
  await page.goto("/decks");
  await page.getByRole("button", { name: "Copiar deck de personagem" }).click();
  const create = page.getByRole("button", { name: "Criar o deck" });
  await expect(create).toBeInViewport({ ratio: 1 });
  const dialog = page.getByRole("dialog");
  expect(await dialog.evaluate((box) => box.scrollHeight - box.clientHeight)).toBeGreaterThan(0);
  const gap = () =>
    dialog.evaluate((box) => {
      const foot = box.querySelector(".picker-foot")!.getBoundingClientRect();
      return box.getBoundingClientRect().bottom - foot.bottom;
    });
  expect(Math.abs(await gap())).toBeLessThan(1);
  await dialog.evaluate((box) => box.scrollTo(0, box.scrollHeight));
  expect(Math.abs(await gap())).toBeLessThan(1);
});

test("trocar de personagem na lista troca o nome, o que falta e o deck que vai ser criado", async ({
  page,
}) => {
  await mockBeaten(page);
  await page.goto("/decks");
  await page.getByRole("button", { name: "Copiar deck de personagem" }).click();
  await page.getByRole("radio", { name: /^Zane/ }).check();

  const dialog = page.getByRole("dialog", { name: "Copiar o deck de Zane" });
  await expect(dialog.getByText(/^Falta/)).toHaveCount(1);
  const created = page.waitForRequest(
    (request) => request.method() === "POST" && request.url().endsWith("/characters/zane/recipe"),
  );
  await dialog.getByRole("button", { name: "Criar o deck" }).click();
  await created;
  await expect(dialog.getByRole("status")).toHaveText("Deck criado: Cyberdark (Zane).");
});

test("sem personagem vencido, o diálogo diz como liberar a cópia", async ({ page }) => {
  await page.route("**/api/characters", (route) =>
    route.fulfill({ json: { data: { characters: [], starters: [] } } }),
  );
  await page.goto("/decks");

  await page.getByRole("button", { name: "Copiar deck de personagem" }).click();
  const dialog = page.getByRole("dialog", { name: "Copiar o deck de um personagem" });
  await expect(dialog).toContainText("Você ainda não venceu nenhum personagem da época DM.");
  await expect(dialog.getByRole("button", { name: "Criar o deck" })).toHaveCount(0);
  await expect(dialog.getByRole("link", { name: "Personagens" })).toHaveAttribute(
    "href",
    "/personagens?epoca=dm",
  );
});

test("importa uma lista e mostra o que ficou de fora", async ({ page }) => {
  await page.goto("/decks");
  await page.getByRole("button", { name: "Importar deck" }).click();
  const dialog = page.getByRole("dialog", { name: "Importar deck" });
  await expect(dialog.getByRole("button", { name: "Importar", exact: true })).toBeDisabled();
  await expectAccessible(page);
  await dialog.getByLabel("Formato").selectOption("ydk");
  await dialog.getByLabel("Lista do deck").fill("#main\n46986414\n12345\n");
  await dialog.getByRole("button", { name: "Importar", exact: true }).click();

  await expect(page.getByRole("region", { name: "Ficou de fora da importação" })).toContainText(
    "O código 12345 não está no pool.",
  );
});

test("exporta o deck salvo, pede para salvar antes se mudou, e apaga depois de confirmar", async ({
  page,
}) => {
  await page.goto("/decks/7");
  await page.getByRole("button", { name: "Exportar" }).click();
  const dialog = page.getByRole("dialog", { name: "Exportar o deck" });
  await expect(dialog.getByRole("link", { name: "Exportar .ydk" })).toHaveAttribute(
    "href",
    "/api/decks/7/export.ydk",
  );
  await expect(dialog.getByRole("link", { name: "Exportar texto" })).toHaveAttribute(
    "href",
    "/api/decks/7/export.txt",
  );
  await expectAccessible(page);
  await dialog.getByRole("button", { name: "Fechar" }).click();

  await rename(page, "Heróis 2");
  await page.getByRole("button", { name: "Exportar" }).click();
  await expect(dialog).toContainText("Salve o deck antes de exportar");
  await expect(dialog.getByRole("link")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Fechar" }).click();
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("button", { name: "Salvo" })).toBeDisabled();

  await page.getByRole("button", { name: "Apagar deck" }).click();
  await page.getByRole("button", { name: "Confirmar: apagar o deck" }).click();
  await expect(page).toHaveURL("/decks");
});

test("Testar mão sorteia 5 cartas do Main Deck, de novo quando pedir; com menos de 5, diz por quê", async ({
  page,
}) => {
  await page.goto("/decks/7");
  const test = page.getByRole("button", { name: "Testar mão" });
  await expect(test).toBeDisabled();
  await expect(test).toHaveAccessibleDescription(
    "Para testar a mão, ponha pelo menos 5 cartas no Main Deck.",
  );

  await page.route("**/api/decks/7", (route) =>
    route.fulfill({
      json: {
        data: {
          ...deck,
          cards: [
            { card_id: 1, section: "main", quantity: 3, destiny: false },
            { card_id: 2, section: "main", quantity: 1, destiny: false },
            { card_id: 4, section: "main", quantity: 2, destiny: false },
            { card_id: 3, section: "extra", quantity: 1, destiny: false },
          ],
        },
      },
    }),
  );
  await page.reload();
  await test.click();
  const dialog = page.getByRole("dialog", { name: "Testar mão" });
  const names = ["Mago Negro", "Pote da Ganância", "Força Espelho"];
  const first = dialog.getByRole("list", { name: "Mão 1" }).getByRole("listitem");
  await expect(first).toHaveCount(5);
  for (const text of await first.allTextContents()) {
    expect(names.some((name) => text.startsWith(name))).toBe(true);
  }
  await expectAccessible(page);

  await dialog.getByRole("button", { name: "Sortear de novo" }).click();
  const second = dialog.getByRole("list", { name: "Mão 2" }).getByRole("listitem");
  await expect(second).toHaveCount(5);
  for (const text of await second.allTextContents()) {
    expect(names.some((name) => text.startsWith(name))).toBe(true);
  }
});

test("toca nas cartas do baú para pôr no deck, até 3 cópias, e lê a carta inteira", async ({
  page,
}) => {
  await page.goto("/decks/7");
  const chest = page.getByRole("region", { name: "Baú" });
  await expect(chest.getByRole("status")).toHaveText("3 cartas");

  await chest.getByRole("button", { name: /^Mago Negro/ }).click();
  const magician = cardPanel(page, "Mago Negro");
  await magician.getByRole("button", { name: "Pôr mais uma" }).click();
  await expect(page.getByRole("heading", { name: "Main Deck 4 · Extra Deck 1" })).toBeVisible();
  await expect(
    chest.getByRole("button", { name: "Mago Negro (você tem 3, 3 no deck)" }),
  ).toBeVisible();
  await expect(magician.getByRole("button", { name: "Pôr mais uma" })).toBeDisabled();
  await expect(magician).toContainText("Já tem 3 no deck.");

  await chest.getByRole("button", { name: /^Elemental HERO Flame Wingman/ }).click();
  const wingman = cardPanel(page, "Elemental HERO Flame Wingman");
  await wingman.getByRole("button", { name: "Pôr mais uma" }).click();
  await expect(page.getByRole("heading", { name: "Main Deck 4 · Extra Deck 2" })).toBeVisible();

  await chest.getByRole("button", { name: /^Mago Negro/ }).click();
  await magician.getByRole("button", { name: "Ler a carta" }).click();
  const detail = page.getByRole("dialog", { name: "Mago Negro" });
  await expect(detail.getByRole("heading", { level: 2, name: "Mago Negro" })).toBeVisible();
  await expect(detail).toContainText("The ultimate wizard.");
  await detail.getByRole("button", { name: "Fechar" }).click();

  await magician.getByRole("button", { name: "Tirar uma" }).click();
  await expect(magician).toContainText("Você tem 3. No deck: 2.");
  await expect(magician.getByRole("button", { name: "Pôr mais uma" })).toBeEnabled();
  await magician.getByLabel("Destiny").check();
  await expect(page.getByRole("button", { name: "Mago Negro (2 cópias, Destiny)" })).toBeVisible();

  await expectAccessible(page);
});

test("a carta nova aparece marcada, dá para ver só as novas, e ela deixa de ser nova ao abrir", async ({
  page,
}) => {
  const seen: unknown[] = [];
  await page.route("**/api/collection/seen", (route) => {
    seen.push(route.request().postDataJSON());
    return route.fulfill({ status: 204 });
  });
  await page.goto("/decks/7");
  const chest = page.getByRole("region", { name: "Baú" });
  await expect(chest.locator(".chest-new")).toContainText("Você tem 1 carta nova.");

  await chest.getByRole("button", { name: "Ver só as novas" }).click();
  await expect(chest.getByRole("status")).toHaveText("1 carta");
  const wingman = chest.getByRole("listitem").filter({ hasText: "Elemental HERO Flame Wingman" });
  await expect(wingman).toContainText("Nova");
  await chest.getByRole("button", { name: /^Elemental HERO Flame Wingman/ }).click();
  await cardPanel(page, "Elemental HERO Flame Wingman")
    .getByRole("button", { name: "Fechar" })
    .click();
  await expect(wingman).not.toContainText("Nova");
  await expect(chest.getByRole("status")).toHaveText("1 carta");
  expect(seen).toEqual([{ card_ids: [3] }]);

  await chest.getByRole("button", { name: "Ver todas" }).click();
  await chest.getByRole("button", { name: /^Filtros/ }).click();
  await chest.getByLabel("Mais recentes primeiro").check();
  await page
    .getByRole("dialog", { name: "Filtros" })
    .getByRole("button", { name: /^Ver / })
    .click();
  await expect(chest.locator(".chest-item").first()).toContainText("Elemental HERO Flame Wingman");
});

test("o baú mostra também as cartas que o jogador não tem, se pedir", async ({ page }) => {
  await page.goto("/decks/7");
  const chest = page.getByRole("region", { name: "Baú" });
  await chest.getByRole("button", { name: /^Filtros/ }).click();
  await chest.getByLabel("Só as que tenho").uncheck();
  await page
    .getByRole("dialog", { name: "Filtros" })
    .getByRole("button", { name: /^Ver / })
    .click();

  await expect(chest.getByRole("status")).toHaveText("4 cartas");
  const mirror = chest.getByRole("listitem").filter({ hasText: "Força Espelho" });
  await expect(mirror).toContainText("você tem 0");
  await expect(mirror).not.toContainText("no deck");
});

test("arrasta carta do baú para o Main e uma linha do deck de volta para o baú", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 1100 });
  await page.goto("/decks/7");
  const chest = page.getByRole("region", { name: "Baú" });

  const deckPanel = page.getByRole("region", { name: "Deck", exact: true });

  await chest.getByRole("listitem").filter({ hasText: "Mago Negro" }).dragTo(deckPanel);
  await expect(page.getByRole("heading", { name: "Main Deck 4 · Extra Deck 1" })).toBeVisible();
  await chest
    .getByRole("listitem")
    .filter({ hasText: "Elemental HERO Flame Wingman" })
    .dragTo(deckPanel);
  await expect(page.getByRole("heading", { name: "Main Deck 4 · Extra Deck 2" })).toBeVisible();

  await page
    .getByRole("list", { name: /^Magias \d/ })
    .getByRole("listitem")
    .filter({ hasText: "Pote da Ganância" })
    .dragTo(chest);
  await expect(page.getByRole("heading", { name: "Main Deck 3 · Extra Deck 2" })).toBeVisible();
});

test("no celular, Deck e Baú ficam em abas, a do deck conta o Main e a carta abre por baixo", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/decks/7");
  const deckPanel = page.getByRole("region", { name: "Deck", exact: true });
  const chest = page.getByRole("region", { name: "Baú" });
  const tabs = page.getByRole("group", { name: "Deck ou baú" });

  await expect(deckPanel).toBeVisible();
  await expect(chest).toBeHidden();
  await tabs.getByRole("button", { name: "Baú" }).click();
  await expect(chest).toBeVisible();
  await expect(deckPanel).toBeHidden();

  await chest.getByRole("button", { name: /^Mago Negro/ }).click();
  const panel = cardPanel(page, "Mago Negro");
  await expect(panel).toBeInViewport();
  const sheet = await panel.boundingBox();
  const tabbar = await page.getByRole("navigation", { name: "Principal" }).boundingBox();
  expect((sheet?.y ?? 0) + (sheet?.height ?? 0)).toBeCloseTo(tabbar?.y ?? 0, 0);
  const report = await page.getByRole("button", { name: "Reportar problema" }).boundingBox();
  const covered = await page.evaluate(
    ({ x, y }) => Boolean(document.elementFromPoint(x, y)?.closest(".deck-card-panel")),
    {
      x: (report?.x ?? 0) + (report?.width ?? 0) / 2,
      y: (report?.y ?? 0) + (report?.height ?? 0) / 2,
    },
  );
  expect(covered).toBe(true);
  await panel.getByRole("button", { name: "Pôr mais uma" }).click();
  await expect(tabs.getByRole("button", { name: "Deck 4" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await tabs.getByRole("button", { name: "Deck 4" }).click();
  await expect(deckPanel.getByRole("button", { name: "Mago Negro (3 cópias)" })).toBeVisible();
  const columns = await deckPanel
    .getByRole("list", { name: /^Monstros/ })
    .evaluate((list) => getComputedStyle(list).gridTemplateColumns.split(" ").length);
  expect(columns).toBe(5);

  await expectAccessible(page);
});

for (const [width, height] of [
  [320, 568],
  [360, 739],
  [1280, 800],
] as const) {
  test(`enquanto salva, o giro fica dentro do botão, que não muda de tamanho, em ${width}x${height} (report 15)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.route("**/api/decks/7", (route) =>
      route.request().method() === "PATCH" ? undefined : route.fallback(),
    );
    await page.goto("/decks/7");
    await rename(page, "Heróis do Jaden");
    const save = page.locator(".deck-tools .cta");
    const before = await save.boundingBox();
    await save.click();

    await expect(save).toHaveAttribute("aria-busy", "true");
    await expect(save).toHaveAccessibleName("Salvando…");
    await expect(save.locator(".spinner")).toBeVisible();
    expect(await spinnerProblems(page)).toEqual([]);
    const after = await save.boundingBox();
    expect(after?.height).toBe(before?.height);
    if (width < 960) expect(after?.width).toBe(before?.width);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(save.locator(".spinner")).toBeHidden();
    const text = await save.evaluate((button) => button.scrollWidth - button.clientWidth);
    expect(text, "Salvando… dentro do botão").toBeLessThanOrEqual(0);
  });
}

for (const name of ["Mago Negro", "Elemental HERO Flame Wingman", "Pote da Ganância"]) {
  test(`com ${name} escolhida, o painel encosta no menu e acaba logo depois da última opção (report 15)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 739 });
    await page.goto("/decks/7");
    await page
      .getByRole("region", { name: "Deck", exact: true })
      .getByRole("button", { name: new RegExp(`^${name}`) })
      .click();
    const gaps = await cardPanel(page, name).evaluate((panel) => {
      const options = [...panel.querySelectorAll("button, .hint, .destiny")];
      const last = Math.max(...options.map((option) => option.getBoundingClientRect().bottom));
      const box = panel.getBoundingClientRect();
      const menu = document.querySelector(".mainnav")!.getBoundingClientRect();
      const padding = parseFloat(getComputedStyle(panel).paddingBottom);
      return { inside: box.bottom - last - padding, below: menu.top - box.bottom };
    });
    expect(gaps.inside, "vão dentro do painel").toBeCloseTo(0, 0);
    expect(gaps.below, "vão entre o painel e o menu").toBeCloseTo(0, 0);
  });
}

test("no limite de 50 decks, criar e importar desativam e a página diz por quê", async ({
  page,
}) => {
  await mockDeckApi(page);
  const many = Array.from({ length: 50 }, (_, i) => ({
    id: 100 + i,
    name: `Deck ${i + 1}`,
    updated_at: deck.updated_at,
    counts: { main: 40, extra: 0 },
  }));
  await page.route("**/api/decks", (route) => route.fulfill({ json: { data: many } }));
  await page.goto("/decks");

  await expect(page.getByRole("button", { name: "Criar deck novo" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Copiar deck de personagem" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Importar deck" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Importar deck" })).toHaveAccessibleDescription(
    /limite de 50 decks/,
  );
  await expect(page.getByText("Você chegou ao limite de 50 decks")).toBeVisible();
  await expect(page.getByRole("button", { name: "Novo deck" })).toHaveCount(0);
});
