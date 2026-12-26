import { expect, test, type Page } from "@playwright/test";
import {
  expectAccessible,
  mockSession,
  PLAYER,
  apiError,
  mockCatalog,
  withoutRealtime,
} from "./support.ts";

type Room = {
  code: string;
  public: boolean;
  mode: string;
  banlist: boolean;
  destiny_draw: boolean;
  decision_seconds: number | null;
  duel_minutes: number | null;
  max_era?: string | null;
  status: string;
  owner_id: number;
  seats: number;
  players: Record<string, unknown>[];
  match_id?: number;
  opening?: Record<string, unknown>;
  expires_at?: string;
};

const ME = { seat: 0, user_id: PLAYER.id, nickname: "JadenYuki", ready: false, deck_chosen: false };
const ROOM: Room = {
  code: "ABC234",
  public: true,
  mode: "1x1",
  banlist: true,
  destiny_draw: true,
  decision_seconds: 90,
  duel_minutes: 60,
  status: "waiting",
  owner_id: PLAYER.id,
  seats: 2,
  players: [ME],
};
const DECKS = [
  {
    id: 7,
    name: "Heróis",
    updated_at: "2026-11-14T12:00:00Z",
    counts: { main: 40, extra: 0 },
  },
  {
    id: 8,
    name: "Vazio",
    updated_at: "2026-11-14T12:00:00Z",
    counts: { main: 3, extra: 0 },
  },
  {
    id: 9,
    name: "Proibidas",
    updated_at: "2026-11-14T12:00:00Z",
    counts: { main: 40, extra: 0 },
  },
];

async function mockRoom(page: Page, room: Room = ROOM) {
  let current: Room = structuredClone(room);
  await withoutRealtime(page);
  await page.route("**/api/decks", (route) => route.fulfill({ json: { data: DECKS } }));
  await page.route("**/api/rooms/ABC234", (route) => route.fulfill({ json: { data: current } }));
  await page.route("**/api/rooms/ABC234/join", (route) => {
    current = { ...current, players: [...current.players, { ...ME, seat: 1 }] };
    return route.fulfill({ json: { data: current } });
  });
  await page.route("**/api/rooms/ABC234/ready", (route) => {
    const body = route.request().postDataJSON();
    if (body.deck_id === "9") {
      return route.fulfill({
        status: 422,
        json: {
          error: {
            status: 422,
            message: "Este deck não vale nesta sala.",
            fields: { deck: ["Pot of Greed está proibida."] },
          },
        },
      });
    }
    current = {
      ...current,
      players: [{ ...ME, ready: body.ready, deck_chosen: true, deck_id: Number(body.deck_id) }],
    };
    return route.fulfill({ json: { data: current } });
  });
  await page.route("**/api/rooms/ABC234/leave", (route) => route.fulfill({ status: 204 }));
  return { set: (next: Room) => (current = next) };
}

async function pickDeck(page: Page, name: RegExp) {
  await page.getByRole("button", { name: "Trocar deck" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("radio", { name }).check();
  await dialog.getByRole("button", { name: "Usar este deck" }).click();
  await expect(dialog).toHaveCount(0);
}

test.beforeEach(async ({ page }) => mockSession(page, { loggedIn: true }));

test("mostra os lugares e as opções, e fica pronto com um deck", async ({ page }) => {
  await mockRoom(page);
  const catalog = page.waitForRequest("**/api/cards");
  await mockCatalog(page);
  await page.goto("/salas/abc234");
  await catalog;

  await expect(page.getByRole("heading", { level: 1, name: "Sala ABC234" })).toBeVisible();
  const seats = page.getByRole("list", { name: "Lugares" });
  await expect(seats.getByRole("listitem").first()).toContainText("JadenYuki");
  await expect(seats.getByRole("listitem").first()).toContainText("Criou a sala");
  await expect(seats.getByRole("listitem").nth(1)).toHaveText("Vaga livre");
  await expect(page.getByText("Banlist do jogo")).toBeVisible();
  await expect(page.getByText("1 min 30 s por resposta")).toBeVisible();
  await expect(page.getByText("Duelo de 60 min")).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "a cada 2 segundos" })).toBeVisible();

  const mine = page.getByRole("region", { name: "Seu deck Heróis" });
  await expect(mine).toContainText("✓ Válido40 no MainGX");
  await page.getByRole("button", { name: "Estou pronto" }).click();
  await expect(seats.getByRole("listitem").first()).toContainText("Pronto");
  await expect(page.getByRole("button", { name: "Não estou pronto" })).toBeVisible();
  const change = mine.getByRole("button", { name: "Trocar deck" });
  await expect(change).toBeDisabled();
  await expect(change).toHaveAccessibleDescription(/toque antes em “Não estou pronto”/);

  await expectAccessible(page);
});

test("o deck da sala é escolhido na mesma janela das outras telas (GXP-357)", async ({ page }) => {
  await mockRoom(page);
  await page.route("**/api/decks", (route) =>
    route.fulfill({
      json: {
        data: DECKS.map((deck) =>
          deck.id === 9 ? { ...deck, cover: [46986414], last_used_at: "2026-12-20" } : deck,
        ),
      },
    }),
  );
  await page.goto("/salas/ABC234");
  const mine = page.getByRole("region", { name: /^Seu deck/ });
  await expect(mine).toHaveAccessibleName("Seu deck Proibidas");
  await expect(mine.locator(".art-head-image img")).toHaveAttribute("src", /46986414/);
  await expect(mine.getByRole("radio")).toHaveCount(0);

  await mine.getByRole("button", { name: "Trocar deck" }).click();
  const dialog = page.getByRole("dialog", { name: "Duelar com Proibidas" });
  await expect(dialog.getByText("Vale a banlist do jogo.")).toBeVisible();
  const decks = dialog.getByRole("group", { name: "Seu deck" });
  await expect(decks.locator(".deck-option").first()).toHaveText("Heróis40 no MainGX✓ Válido");
  await expect(decks.getByRole("radio")).toHaveCount(3);
  await expect(decks.getByRole("radio", { checked: true })).toHaveAccessibleName(/^Proibidas/);
  await expectAccessible(page);

  await decks.getByRole("radio", { name: /^Heróis/ }).check();
  await page.getByRole("dialog").getByRole("button", { name: "Cancelar" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(mine).toHaveAccessibleName("Seu deck Proibidas");

  await pickDeck(page, /^Heróis/);
  await expect(mine).toHaveAccessibleName("Seu deck Heróis");
  await expect(mine.getByRole("button", { name: "Trocar deck" })).toBeFocused();
  const sent = page.waitForRequest("**/api/rooms/ABC234/ready");
  await page.getByRole("button", { name: "Estou pronto" }).click();
  expect((await sent).postDataJSON()).toEqual({ deck_id: "7", ready: true });
});

test("deck incompleto: a janela não deixa usar, e a sala diz o que falta", async ({ page }) => {
  await mockRoom(page);
  await page.goto("/salas/ABC234");
  await page.getByRole("button", { name: "Trocar deck" }).click();
  const dialog = page.getByRole("dialog");
  const empty = dialog.getByRole("radio", { name: /^Vazio/ });
  await expect(empty).toHaveAccessibleName("Vazio 3 no Main GX Faltam 37 cartas");
  await empty.check();
  const use = dialog.getByRole("button", { name: "Usar este deck" });
  await expect(use).toBeDisabled();
  await expect(use).toHaveAccessibleDescription(
    "O Main Deck tem 3 cartas: precisa ter de 40 a 60.",
  );

  await page.route("**/api/decks", (route) =>
    route.fulfill({ json: { data: DECKS.filter((deck) => deck.id === 8) } }),
  );
  await page.reload();
  await expect(page.getByRole("button", { name: "Estou pronto" })).toBeDisabled();
  await expect(page.getByText("O Main Deck tem 3 cartas: precisa ter de 40 a 60.")).toBeVisible();
});

test("sem nenhum deck, a sala leva para montar um", async ({ page }) => {
  await mockRoom(page);
  await page.route("**/api/decks", (route) => route.fulfill({ json: { data: [] } }));
  await page.goto("/salas/ABC234");
  const mine = page.getByRole("region", { name: "Seu deck Nenhum deck" });
  await expect(mine.getByRole("link", { name: "Monte um deck" })).toHaveAttribute("href", "/decks");
  await expect(mine.getByRole("button", { name: "Estou pronto" })).toBeDisabled();
  await expect(mine.getByRole("button", { name: "Trocar deck" })).toHaveCount(0);
});

test("deck que o servidor recusa na sala mostra o que falta", async ({ page }) => {
  await mockRoom(page);
  await page.goto("/salas/ABC234");
  await pickDeck(page, /^Proibidas/);
  await page.getByRole("button", { name: "Estou pronto" }).click();

  const alert = page.getByRole("alert");
  await expect(alert).toContainText("Este deck não vale nesta sala.");
  await expect(alert).toContainText("Pot of Greed está proibida.");
});

test("sala cheia: quem chega pelo link não tem como entrar, e a sala diz por quê", async ({
  page,
}) => {
  await mockRoom(page, {
    ...ROOM,
    owner_id: 2,
    players: [
      { ...ME, user_id: 2, nickname: "Syrus" },
      { ...ME, seat: 1, user_id: 3, nickname: "Chumley" },
    ],
  });
  await page.goto("/salas/ABC234");

  await expect(page.getByRole("button", { name: "Entrar na sala" })).toBeDisabled();
  await expect(page.getByText("A sala está cheia.")).toBeVisible();
});

test("cada lugar da sala mostra o avatar que o jogador escolheu no perfil", async ({ page }) => {
  await mockRoom(page, {
    ...ROOM,
    players: [
      { ...ME, avatar: { key: "red" } },
      {
        ...ME,
        seat: 1,
        user_id: 2,
        nickname: "Syrus",
        avatar: { key: "character:chumley", image: 81866673 },
      },
    ],
  });
  await page.goto("/salas/ABC234");

  const seats = page.locator(".seat");
  await expect(seats.first().locator(".avatar-initial.avatar-red")).toHaveText("J");
  await expect(seats.nth(1).locator(".avatar-card img")).toHaveAttribute("src", /81866673/);
  await expectAccessible(page);
});

test("sem tempo real, quem chega aparece na próxima consulta", async ({ page }) => {
  const room = await mockRoom(page);
  await page.goto("/salas/ABC234");
  await expect(page.getByText("Vaga livre")).toBeVisible();

  room.set({
    ...ROOM,
    players: [ME, { seat: 1, user_id: 2, nickname: "Syrus", ready: true, deck_chosen: true }],
  });
  const seats = page.getByRole("list", { name: "Lugares" });
  await expect(seats.getByRole("listitem").nth(1)).toContainText("Syrus", { timeout: 5000 });
  await expect(seats.getByRole("listitem").nth(1)).toContainText("Pronto");
  await expect(seats.getByRole("button", { name: "Tirar da sala" })).toBeVisible();
});

test("o dono tira o outro jogador da sala, e a vaga fica livre", async ({ page }) => {
  const room = await mockRoom(page, {
    ...ROOM,
    players: [ME, { seat: 1, user_id: 2, nickname: "Syrus", ready: true, deck_chosen: true }],
  });
  const kicked: unknown[] = [];
  await page.route("**/api/rooms/ABC234/kick", (route) => {
    kicked.push(route.request().postDataJSON());
    room.set(ROOM);
    return route.fulfill({ status: 204 });
  });
  await page.goto("/salas/ABC234");
  const seats = page.getByRole("list", { name: "Lugares" });
  await seats.getByRole("button", { name: "Tirar da sala" }).click();
  await expect(seats.getByRole("listitem").nth(1)).toContainText("Vaga livre");
  expect(kicked).toEqual([{ user_id: 2 }]);
  await expect(seats.getByRole("button", { name: "Tirar da sala" })).toHaveCount(0);
});

test("sem tempo real, quem foi tirado da sala volta para a lista com o aviso", async ({ page }) => {
  const room = await mockRoom(page, {
    ...ROOM,
    owner_id: 2,
    players: [
      { seat: 0, user_id: 2, nickname: "Syrus", ready: false, deck_chosen: false },
      { ...ME, seat: 1 },
    ],
  });
  await page.route("**/api/rooms?*", (route) => route.fulfill({ json: { data: [] } }));
  await page.route("**/api/rooms", (route) => route.fulfill({ json: { data: [] } }));
  await page.goto("/salas/ABC234");
  await expect(page.getByRole("button", { name: "Sair da sala" })).toBeVisible();

  room.set({
    ...ROOM,
    owner_id: 2,
    players: [{ seat: 0, user_id: 2, nickname: "Syrus", ready: false, deck_chosen: false }],
  });
  await expect(page).toHaveURL(/\/salas$/, { timeout: 6000 });
  await expect(page.getByText("Quem criou a sala tirou você dela.")).toBeVisible();
});

test("quem abre o link de uma sala entra nela", async ({ page }) => {
  await mockRoom(page, {
    ...ROOM,
    owner_id: 2,
    players: [{ ...ME, user_id: 2, nickname: "Syrus" }],
  });
  await page.goto("/salas/ABC234");
  await page.getByRole("button", { name: "Entrar na sala" }).click();

  await expect(page.getByRole("heading", { name: "Seu deck" })).toBeVisible();
  await page.getByRole("button", { name: "Sair da sala" }).click();
  await expect(page).toHaveURL("/salas");
});

test("sala que não existe avisa", async ({ page }) => {
  await mockRoom(page);
  await page.route("**/api/rooms/ZZZ999", (route) =>
    route.fulfill(apiError(404, "Não encontrado.")),
  );
  await page.goto("/salas/ZZZ999");

  await expect(page.getByRole("alert")).toHaveText(
    "Não achamos esta sala. Confira o código ou crie outra.",
  );
});

test("cria a sala com as opções escolhidas e abre a sala de espera", async ({ page }) => {
  await mockRoom(page);
  let sent: unknown;
  await page.route("**/api/rooms", (route) => {
    if (route.request().method() !== "POST") return route.fulfill({ json: { data: [] } });
    sent = route.request().postDataJSON();
    return route.fulfill({ status: 201, json: { data: ROOM } });
  });
  await page.goto("/salas");
  await expect(page.getByText("Nenhuma sala aberta agora.")).toBeVisible();

  await page.getByLabel("Saque do Destino").uncheck();
  await page.getByLabel("Tempo de resposta").selectOption("30 s");
  await page.getByLabel("Tempo do duelo").selectOption("Sem limite");
  await page.getByRole("button", { name: "Criar sala" }).click();
  await expect(page).toHaveURL("/salas/ABC234");
  expect(sent).toEqual({
    public: true,
    banlist: true,
    destiny_draw: false,
    decision_seconds: 30,
    duel_minutes: null,
    max_era: null,
  });
});

const ERA_DECKS = ["gx", "5ds", "arcv"].map((era, index) => ({
  ...DECKS[0],
  id: 20 + index,
  name: ["Heróis", "Sincro", "Olhos Ímpares"][index],
  era,
}));

test("o nome da sala não vira uma coluna de letras ao lado das regras", async ({ page }) => {
  await mockRoom(page);
  const room = { ...OPEN, owner: "WWWWWWWWWWWWWWWWWWWW", max_era: "gx" };
  await page.route("**/api/rooms", (route) => route.fulfill({ json: { data: [room] } }));
  for (const width of [768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/salas");
    const name = await page.getByRole("heading", { name: /^Sala de/ }).boundingBox();
    expect(name?.height, `${width}px`).toBeLessThan(110);
  }
});

test("na tela larga, nenhuma regra da sala com limite sobra sozinha numa linha", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await mockRoom(page, { ...ROOM, max_era: "gx", destiny_draw: false });
  await page.goto("/salas/ABC234");
  const rules = page.locator(".room-options span");
  await expect(rules).toHaveCount(6);
  const tops = await rules.evaluateAll((items) =>
    items.map((item) => Math.round(item.getBoundingClientRect().top)),
  );
  expect(tops.filter((top) => top === tops.at(-1)).length).toBeGreaterThan(1);
});

test("quem cria a sala limita até qual delas os decks vão", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await mockRoom(page, { ...ROOM, max_era: "5ds" });
  const created: Record<string, unknown>[] = [];
  await page.route("**/api/rooms", (route) => {
    if (route.request().method() !== "POST") return route.fulfill({ json: { data: [] } });
    created.push(route.request().postDataJSON());
    return route.fulfill({ status: 201, json: { data: { ...ROOM, max_era: "5ds" } } });
  });
  await page.goto("/salas");
  const limit = page.getByLabel("Limite de época");
  await expect(limit).toHaveValue("");
  await expect(limit.locator("option")).toHaveText([
    "Decks só de DM",
    "Decks só de DM e GX",
    "Decks até o 5D's",
    "Decks até o ZEXAL",
    "Sem limite",
  ]);
  await expectAccessible(page);

  await limit.selectOption("Decks até o ZEXAL");
  await limit.selectOption("Sem limite");
  await page.getByRole("button", { name: "Criar sala" }).click();
  await expect(page).toHaveURL("/salas/ABC234");
  await page.goBack();
  await limit.selectOption("Decks até o 5D's");
  await page.getByRole("button", { name: "Criar sala" }).click();
  await expect(page.getByText("Decks até o 5D's", { exact: true })).toBeVisible();
  expect(created.map((body) => body.max_era)).toEqual([null, "5ds"]);
});

test("quem vai entrar vê o limite de época na lista e na sala, antes de escolher o deck", async ({
  page,
}) => {
  await mockRoom(page, { ...SYRUS_ROOM, max_era: "gx" });
  await page.route("**/api/rooms", (route) =>
    route.fulfill({
      json: { data: [{ ...OPEN, code: "ABC234", max_era: "gx" }, OPEN], mine: null },
    }),
  );
  await page.goto("/salas");
  const rules = page.getByRole("list", { name: "Regras" });
  await expect(rules.first().getByRole("listitem").first()).toHaveText("Decks só de DM e GX");
  await expect(rules.nth(1)).not.toContainText("Decks");
  await page.getByRole("link", { name: "Entrar na sala de Syrus" }).first().click();

  await expect(page.getByRole("button", { name: "Entrar na sala" })).toBeVisible();
  await expect(page.getByText("Decks só de DM e GX")).toBeVisible();
});

test("na sala com limite, a janela separa os decks por época e diz quais passam dele", async ({
  page,
}) => {
  await mockRoom(page, { ...ROOM, max_era: "5ds" });
  await page.route("**/api/decks", (route) => route.fulfill({ json: { data: ERA_DECKS } }));
  await page.goto("/salas/ABC234");
  const mine = page.getByRole("region", { name: /^Seu deck/ });
  await expect(mine).toContainText("✓ Válido40 no MainGX");

  await mine.getByRole("button", { name: "Trocar deck" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Decks até o 5D's. Vale a banlist do jogo.")).toBeVisible();
  const eras = dialog.getByRole("group", { name: "Época" });
  await expect(eras.getByRole("button")).toHaveText([
    /0 decks$/,
    /1 deck$/,
    /1 deck$/,
    /0 decks$/,
    /1 deck$/,
  ]);
  await expect(dialog.locator(".deck-option")).toHaveText([/^Heróis.*GX✓ Válido$/]);

  await eras.getByRole("button", { name: "Arc-V 1 deck" }).click();
  await expect(dialog.locator(".deck-option")).toHaveText([
    /^Olhos Ímpares.*Arc-VPassa do limite$/,
  ]);
  const use = dialog.getByRole("button", { name: "Usar este deck" });
  await expect(use).toBeDisabled();
  await expect(use).toHaveAccessibleDescription(
    "Este deck tem carta do Arc-V, e a sala só aceita até o 5D's.",
  );
  await expectAccessible(page);

  await eras.getByRole("button", { name: "ZEXAL 0 decks" }).click();
  await expect(dialog.getByRole("radio")).toHaveCount(0);
  await expect(use).toHaveCount(0);
  await expect(dialog.getByText("Você não tem deck da época ZEXAL.")).toBeVisible();

  await eras.getByRole("button", { name: "5D's 1 deck" }).click();
  await expect(dialog).toHaveAccessibleName("Duelar com Sincro");
  await use.click();
  await expect(mine).toHaveAccessibleName("Seu deck Sincro");
  await page.getByRole("button", { name: "Estou pronto" }).click();
  await expect(page.getByRole("button", { name: "Não estou pronto" })).toBeVisible();
  await expect(page.getByText("Nenhum dos seus decks vale aqui.")).toHaveCount(0);
});

for (const [width, height] of [
  [360, 739],
  [1280, 800],
] as const) {
  test(`em ${width}px, trocar de época não tira as abas do lugar (GXP-357)`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await mockRoom(page);
    const many = Array.from({ length: 12 }, (_, id) => ({ ...ERA_DECKS[0], id: id + 40 }));
    await page.route("**/api/decks", (route) =>
      route.fulfill({ json: { data: [...many, ERA_DECKS[1]] } }),
    );
    await page.goto("/salas/ABC234");
    await page.getByRole("button", { name: "Trocar deck" }).click();
    const eras = page.getByRole("dialog").getByRole("group", { name: "Época" });
    const top = async () => Math.round((await eras.boundingBox())?.y ?? 0);
    await expect(eras.getByRole("button", { name: "GX 12 decks" })).toBeVisible();
    const start = await top();
    for (const name of ["5D's 1 deck", "ZEXAL 0 decks", "GX 12 decks"]) {
      await eras.getByRole("button", { name }).click();
      expect(await top(), name).toBe(start);
    }
  });
}

test("sem nenhum deck dentro do limite, a sala avisa e leva para os decks", async ({ page }) => {
  await mockRoom(page, { ...ROOM, max_era: "gx" });
  await page.route("**/api/decks", (route) =>
    route.fulfill({ json: { data: ERA_DECKS.slice(1) } }),
  );
  await page.goto("/salas/ABC234");

  await expect(page.getByText("Nenhum dos seus decks vale aqui.")).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("link", { name: "Montar outro deck" }).click();
  await expect(page).toHaveURL("/decks");
});

test("lista as salas abertas e vai para uma pelo código", async ({ page }) => {
  await mockRoom(page);
  await page.route("**/api/rooms", (route) =>
    route.fulfill({
      json: {
        data: [
          {
            code: "ABC234",
            owner: "Syrus",
            players: 1,
            seats: 2,
            banlist: true,
            destiny_draw: true,
            decision_seconds: null,
            duel_minutes: 40,
          },
        ],
      },
    }),
  );
  await page.goto("/salas");
  await expect(page.getByRole("link", { name: "Sala de Syrus", exact: true })).toHaveAttribute(
    "href",
    "/salas/ABC234",
  );
  await expect(page.getByText("Resposta sem limite")).toBeVisible();
  await expect(page.getByText("Duelo de 40 min")).toBeVisible();
  await expect(page.getByRole("link", { name: "Entrar na sala de Syrus" })).toHaveAttribute(
    "href",
    "/salas/ABC234",
  );
  const [create, code] = await Promise.all(
    ["Criar sala", "Entrar com o código"].map((name) =>
      page.getByRole("region", { name }).boundingBox(),
    ),
  );
  expect(Math.abs((create?.y ?? 0) - (code?.y ?? 0))).toBeLessThan(2);
  expect(code?.x ?? 0).toBeGreaterThan((create?.x ?? 0) + (create?.width ?? 0) - 1);
  await expectAccessible(page);

  await page.getByLabel("Código da sala").fill("abc234");
  await page.getByRole("button", { name: "Ir para a sala" }).click();
  await expect(page).toHaveURL("/salas/ABC234");
});

const READY = { ...ME, ready: true, deck_chosen: true, deck_id: 7 };
const SYRUS = { seat: 1, user_id: 2, nickname: "Syrus", ready: true, deck_chosen: true };
const NO_HANDS = { hand: null, chosen: [], last: null, chooser_seat: null };

test("com os dois prontos, o pedra, papel e tesoura decide quem começa", async ({ page }) => {
  const room = await mockRoom(page, { ...ROOM, players: [READY, SYRUS], opening: NO_HANDS });
  const sent: unknown[] = [];
  await page.route("**/api/rooms/ABC234/hand", (route) => {
    sent.push(route.request().postDataJSON());
    const last = sent.length === 1 ? { "0": "rock", "1": "rock" } : { "0": "paper", "1": "rock" };
    const opening = { ...NO_HANDS, last, chooser_seat: sent.length === 1 ? null : 0 };
    return route.fulfill({
      json: { data: room.set({ ...ROOM, players: [READY, SYRUS], opening }) },
    });
  });
  await page.route("**/api/rooms/ABC234/first", (route) => {
    sent.push(route.request().postDataJSON());
    const data = { ...ROOM, status: "dueling", match_id: 5, players: [READY, SYRUS] };
    return route.fulfill({ json: { data: room.set(data) } });
  });
  await page.goto("/salas/ABC234");

  const hands = page.getByRole("group", { name: "Sua mão" });
  await hands.getByRole("button", { name: "Pedra" }).click();
  await expect(page.getByText("Empate: os dois tiraram pedra. De novo!")).toBeVisible();
  await hands.getByRole("button", { name: "Papel" }).click();
  await expect(page.getByText("Você tirou papel e Syrus, pedra: você ganhou.")).toBeVisible();
  await expectAccessible(page);

  await page.getByRole("button", { name: "Deixar Syrus começar" }).click();
  await expect(page).toHaveURL("/duelo/5");
  expect(sent).toEqual([{ hand: "rock" }, { hand: "paper" }, { first: false }]);
});

test("quem escolheu a mão espera o outro, e quem perdeu espera a escolha", async ({ page }) => {
  const room = await mockRoom(page, {
    ...ROOM,
    players: [READY, SYRUS],
    opening: { ...NO_HANDS, chosen: [1] },
  });
  await page.goto("/salas/ABC234");
  await expect(page.getByText("Syrus já escolheu. E você?")).toBeVisible();

  room.set({
    ...ROOM,
    players: [READY, SYRUS],
    opening: { ...NO_HANDS, hand: "rock", chosen: [0] },
  });
  await expect(
    page.getByRole("status").filter({ hasText: "Você tirou pedra. Esperando Syrus…" }),
  ).toBeVisible();

  const opening = { ...NO_HANDS, last: { "0": "rock", "1": "paper" }, chooser_seat: 1 };
  room.set({ ...ROOM, players: [READY, SYRUS], opening });
  await expect(page.getByText("Você tirou pedra e Syrus, papel: Syrus ganhou.")).toBeVisible();
  await expect(
    page.getByRole("status").filter({ hasText: "Syrus está escolhendo quem começa…" }),
  ).toBeVisible();
});

const SYRUS_ROOM = { ...ROOM, owner_id: 2, players: [{ ...ME, user_id: 2, nickname: "Syrus" }] };
const OPEN = {
  code: "XYZ789",
  owner: "Syrus",
  players: 1,
  seats: 2,
  banlist: true,
  destiny_draw: true,
  decision_seconds: 90,
  duel_minutes: 60,
};

async function mockList(page: Page, mine: Room | null, created: unknown[] = []) {
  await page.route("**/api/rooms", (route) => {
    if (route.request().method() !== "POST") {
      return route.fulfill({ json: { data: [OPEN], mine } });
    }
    created.push(route.request().postDataJSON());
    return route.fulfill({ status: 201, json: { data: { ...ROOM, code: "NEW234" } } });
  });
}

test("o dono fecha a sala pela lista, e quem só entrou sai dela", async ({ page }) => {
  await mockSession(page, {
    loggedIn: true,
    room: { code: "ABC234", owner: true, status: "waiting" },
  });
  let mine: Room | null = ROOM;
  const left: string[] = [];
  await page.route("**/api/rooms", (route) => route.fulfill({ json: { data: [OPEN], mine } }));
  await page.route("**/api/rooms/*/leave", (route) => {
    left.push(new URL(route.request().url()).pathname);
    mine = null;
    return route.fulfill({ status: 204 });
  });
  await page.goto("/salas");

  const region = page.getByRole("region", { name: "Sua sala" });
  await expect(region.getByRole("button", { name: "Sair da sala" })).toHaveCount(0);
  await region.getByRole("button", { name: "Fechar a sala" }).click();
  await expect(region).toHaveCount(0);
  expect(left).toEqual(["/api/rooms/ABC234/leave"]);

  mine = { ...SYRUS_ROOM, players: [...SYRUS_ROOM.players, { ...ME, seat: 1 }] };
  await page.reload();
  await region.getByRole("button", { name: "Sair da sala" }).click();
  await expect(region).toHaveCount(0);
  expect(left).toHaveLength(2);
});

test("a sala em duelo não tem o botão de fechar na lista", async ({ page }) => {
  await mockSession(page, {
    loggedIn: true,
    room: { code: "ABC234", owner: true, status: "dueling" },
  });
  await mockList(page, { ...ROOM, status: "dueling" });
  await page.goto("/salas");

  const region = page.getByRole("region", { name: "Sua sala" });
  await expect(region.getByText("Sua sala está em duelo.")).toBeVisible();
  await expect(region.getByRole("button", { name: /^(Fechar|Sair)/ })).toHaveCount(0);
});

test("a sua sala fica no topo da lista, mesmo privada, com o código para copiar", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await mockSession(page, {
    loggedIn: true,
    room: { code: "ABC234", owner: true, status: "waiting" },
  });
  await mockList(page, { ...ROOM, public: false, expires_at: "2026-11-29T17:30:00Z" });
  await page.goto("/salas");

  const mine = page.getByRole("region", { name: "Sua sala" });
  await expect(mine.getByText("ABC234", { exact: true })).toBeVisible();
  await expect(mine.getByRole("list", { name: "Sala" }).getByRole("listitem")).toHaveText([
    "Privada",
    "Esperando",
    "1 de 2",
  ]);
  await expect(mine).toContainText("JadenYuki");
  await expect(mine).toContainText("Se ninguém mexer nela, a sala fecha sozinha em");
  await expect(mine.getByRole("link", { name: "Voltar para a sala" })).toHaveAttribute(
    "href",
    "/salas/ABC234",
  );
  await expect(
    page.getByRole("region", { name: "Salas abertas" }).getByRole("link", { name: /^Sala de/ }),
  ).toHaveText(["Sala de Syrus"]);
  await expect(mine.getByText("Sua sala está aberta. Mande o código:")).toBeVisible();
  await expect(page.getByText("Você está na sala ABC234.")).toHaveCount(0);
  await expectAccessible(page);

  await mine.getByRole("button", { name: "Copiar o código" }).click();
  await expect(mine.getByRole("status")).toHaveText("Código copiado.");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("ABC234");
});

test("criar outra sala com uma aberta pergunta antes, e só apaga a anterior se confirmar", async ({
  page,
}) => {
  await mockSession(page, {
    loggedIn: true,
    room: { code: "ABC234", owner: true, status: "waiting" },
  });
  const created: unknown[] = [];
  await mockList(page, ROOM, created);
  await page.goto("/salas");

  await page.getByRole("button", { name: "Criar sala" }).click();
  const dialog = page.getByRole("dialog", { name: "Você já está na sala ABC234" });
  await expect(dialog).toContainText(
    "Apagar essa sala e criar outra? Quem estiver nela volta para a lista de salas.",
  );
  await expect(dialog.getByRole("link", { name: "Voltar para a sala" })).toHaveAttribute(
    "href",
    "/salas/ABC234",
  );
  await expectAccessible(page);
  await dialog.getByRole("button", { name: "Cancelar" }).click();
  await expect(dialog).toBeHidden();
  expect(created).toEqual([]);

  await page.getByRole("button", { name: "Criar sala" }).click();
  await dialog.getByRole("button", { name: "Apagar e criar" }).click();
  await expect(page).toHaveURL("/salas/NEW234");
  expect(created).toEqual([
    {
      public: true,
      banlist: true,
      destiny_draw: true,
      decision_seconds: 90,
      duel_minutes: 60,
      max_era: null,
      replace: true,
    },
  ]);
});

test("entrar em outra sala estando numa pergunta antes, e a resposta manda trocar", async ({
  page,
}) => {
  await mockSession(page, {
    loggedIn: true,
    room: { code: "XYZ789", owner: false, status: "waiting" },
  });
  await mockRoom(page, SYRUS_ROOM);
  const joins: unknown[] = [];
  await page.route("**/api/rooms/ABC234/join", (route) => {
    joins.push(route.request().postDataJSON());
    return route.fallback();
  });
  await page.goto("/salas/ABC234");

  await page.getByRole("button", { name: "Entrar na sala" }).click();
  const dialog = page.getByRole("dialog", { name: "Você já está na sala XYZ789" });
  await expect(dialog).toContainText("Sair dela e entrar nesta?");
  await dialog.getByRole("button", { name: "Sair e entrar" }).click();

  await expect(page.getByRole("heading", { name: "Seu deck" })).toBeVisible();
  await expect(dialog).toBeHidden();
  expect(joins).toEqual([{ replace: true }]);
});

test("com a sala aberta em outra aba, o servidor recusa, a tela pergunta e tenta de novo", async ({
  page,
}) => {
  const session = await mockSession(page, { loggedIn: true });
  await mockRoom(page, SYRUS_ROOM);
  const joins: unknown[] = [];
  await page.route("**/api/rooms/ABC234/join", (route) => {
    const body = route.request().postDataJSON() ?? null;
    joins.push(body);
    if (body?.replace) return route.fallback();
    session.setRoom({ code: "XYZ789", owner: true, status: "waiting" });
    return route.fulfill(apiError(409, "Você já está na sala XYZ789."));
  });
  await page.goto("/salas/ABC234");

  await page.getByRole("button", { name: "Entrar na sala" }).click();
  const dialog = page.getByRole("dialog", { name: "Você já está na sala XYZ789" });
  await expect(dialog).toContainText("Apagar essa sala e entrar nesta?");
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Apagar e entrar" }).click();

  await expect(page.getByRole("heading", { name: "Seu deck" })).toBeVisible();
  expect(joins).toEqual([null, { replace: true }]);
});

test("com um duelo em andamento, criar sala não oferece apagar: leva para a mesa", async ({
  page,
}) => {
  await mockSession(page, {
    loggedIn: true,
    duel: { match_id: 5, room_code: "ABC234" },
    room: { code: "ABC234", owner: true, status: "dueling" },
  });
  await mockList(page, { ...ROOM, status: "dueling", match_id: 5 });
  await page.goto("/salas");

  await expect(page.getByRole("region", { name: "Sua sala" })).toContainText("Em duelo");
  await page.getByRole("button", { name: "Criar sala" }).click();
  const dialog = page.getByRole("dialog", { name: "Você está num duelo" });
  await expect(dialog).toContainText("Termine o duelo ou desista dele antes de criar outra.");
  await expect(dialog.getByRole("button", { name: /Apagar/ })).toHaveCount(0);
  await expect(dialog.getByRole("link", { name: "Voltar para a mesa" })).toHaveAttribute(
    "href",
    "/duelo/5",
  );
});

test("o aviso da sala aparece nas outras telas e leva de volta para ela", async ({ page }) => {
  await mockSession(page, {
    loggedIn: true,
    room: { code: "ABC234", owner: true, status: "waiting" },
  });
  await mockRoom(page);
  await page.goto("/decks");

  const banner = page.getByRole("status").filter({ hasText: "Você está na sala ABC234." });
  await expect(banner).toBeVisible();
  await expectAccessible(page);
  await banner.getByRole("link", { name: "Voltar para a sala" }).click();
  await expect(page).toHaveURL("/salas/ABC234");
  await expect(page.getByText("Você está na sala ABC234.")).toHaveCount(0);
});

test("a sala mostra quando fecha sozinha, e quem fica na sala que sumiu volta para a lista", async ({
  page,
}) => {
  await mockRoom(page, { ...ROOM, expires_at: "2026-11-29T17:30:00Z" });
  await page.goto("/salas/ABC234");

  await expect(page.getByText("Se ninguém mexer nela, a sala fecha sozinha em")).toBeVisible();
  await page.route("**/api/rooms/ABC234", (route) =>
    route.fulfill(apiError(404, "Não encontrado.")),
  );
  await expect(page).toHaveURL("/salas", { timeout: 10_000 });
  await expect(page.getByText("A sala fechou.")).toBeVisible();
});
