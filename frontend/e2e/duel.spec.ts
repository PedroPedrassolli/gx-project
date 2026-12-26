import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import {
  expectAccessible,
  mockSession,
  apiError,
  mockCatalog,
  withoutRealtime,
} from "./support.ts";

const CARDS = [
  {
    id: 1,
    code: 46986414,
    name: "Dark Magician",
    name_pt: "Mago Negro",
    card_type: "Monster",
    image: 46986414,
  },
  { id: 2, code: 89631139, name: "Blue-Eyes White Dragon", card_type: "Monster", image: 89631139 },
  {
    id: 3,
    code: 83764718,
    name: "Monster Reborn",
    name_pt: "Renascer do Monstro",
    card_type: "Spell",
    image: 83764718,
  },
  { id: 4, code: 22702055, name: "Umi", card_type: "Spell", image: 22702055 },
];
const DETAILS = {
  1: { text: "O mago supremo.", source: "https://yugipedia.com" },
  2: { text: "Um dragão lendário.", source: "https://yugipedia.com" },
  3: { text: "Escolha 1 monstro em qualquer Cemitério.", source: "https://yugipedia.com" },
};

const STATE = {
  id: 5,
  status: "dueling",
  winner_team: null as number | null,
  seq: 3,
  you: 0,
  players: [
    { team: 0, nickname: "JadenYuki" },
    { team: 1, nickname: "Syrus" },
  ],
  view: {
    you: 0,
    turn: 3,
    turn_team: 1,
    phase: "battle",
    waiting_for: 1,
    sides: [
      {
        team: 0,
        lp: 6500,
        deck: 30,
        extra: 0,
        hand: [{ code: 46986414 }],
        monsters: [
          { code: 89631139, face_down: false, defense: false, atk: 3000, def: 2500 },
          null,
          null,
          null,
          null,
        ],
        spells: [{ code: 83764718, face_down: true, defense: false }, null, null, null, null],
        grave: [{ code: 46986414 }],
        banished: [],
        extra_cards: [],
      },
      {
        team: 1,
        lp: 8000,
        deck: 31,
        extra: 1,
        hand: [{ hidden: true }, { hidden: true }, { hidden: true }],
        monsters: [null, { face_down: true, defense: true }, null, null, null],
        spells: [null, null, null, null, null],
        grave: [],
        banished: [],
      },
    ],
  },
};

async function mockMatch(page: Page) {
  let current = structuredClone(STATE);
  await withoutRealtime(page);
  await mockCatalog(page, { cards: CARDS, details: DETAILS });
  await page.route("**/api/matches/5", (route) => route.fulfill({ json: { data: current } }));
  return { set: (next: unknown) => (current = next as typeof STATE) };
}

test.beforeEach(async ({ page }) => mockSession(page, { loggedIn: true }));

test("de qualquer página, o aviso leva de volta ao duelo em andamento", async ({ page }) => {
  await mockSession(page, { loggedIn: true, duel: { match_id: 5, room_code: "ABC234" } });
  await mockMatch(page);
  await page.goto("/cartas");

  const notice = page.getByRole("status").filter({ hasText: "Você tem um duelo em andamento." });
  await notice.getByRole("link", { name: "Voltar para a mesa" }).click();
  await expect(page).toHaveURL(/\/duelo\/5$/);
  await expect(page.getByText("Turno 3, vez de Syrus")).toBeVisible();
  await expect(notice).toHaveCount(0);
});

test("a Magia de Campo virada para cima vira o fundo da mesa; virada para baixo, não", async ({
  page,
}) => {
  const match = await mockMatch(page);
  const field = (face_down: boolean) => ({
    ...STATE,
    view: {
      ...STATE.view,
      sides: [
        STATE.view.sides[0],
        { ...STATE.view.sides[1], field_spell: { code: 22702055, face_down, defense: false } },
      ],
    },
  });
  match.set(field(false));
  await page.goto("/duelo/5");

  const terrain = page.locator(".board-terrain");
  await expect(terrain).toHaveAttribute("aria-hidden", "true");
  await expect(terrain.locator("img")).toHaveAttribute("fetchpriority", "low");
  await expect(terrain.locator("img")).toHaveAttribute(
    "src",
    "https://gx-project-imagens.pages.dev/cards/g/22702055.webp",
  );
  await expectAccessible(page);

  match.set(field(true));
  await page.reload();
  await expect(page.getByText("Turno 3, vez de Syrus")).toBeVisible();
  await expect(terrain).toHaveCount(0);
});

test("mostra os dois lados da mesa, escondendo o que é do outro", async ({ page }) => {
  await mockMatch(page);
  await page.goto("/duelo/5");

  await expect(
    page.getByRole("heading", { level: 1, name: "Duelo de JadenYuki contra Syrus" }),
  ).toBeAttached();
  await expect(page.getByText("Turno 3, vez de Syrus")).toBeVisible();
  await expect(
    page.getByRole("list", { name: "Fases do turno" }).getByText("Batalha"),
  ).toHaveAttribute("aria-current", "step");
  await expect(
    page.locator(".board .phase-row").getByRole("list", { name: "Fases do turno" }),
  ).toBeVisible();
  await expect(
    page.locator(".duel-side").getByRole("list", { name: "Fases do turno" }),
  ).toHaveCount(0);
  await expect(page.locator(".duel-side")).toContainText("Turno 3, vez de Syrus");

  const theirs = page.getByRole("region", { name: "Lado de Syrus" });
  await expect(theirs.getByText("PV 8000")).toBeVisible();
  await expect(theirs.locator(".lp-gauge rect")).toHaveAttribute("width", "100");
  await expect(theirs.locator(".side-portrait")).toHaveText("S");
  await expect(theirs.getByRole("list", { name: "Mão de Syrus" }).getByRole("img")).toHaveCount(3);
  await expect(
    theirs.getByRole("list", { name: "Monstros de Syrus" }).getByRole("img"),
  ).toHaveAccessibleName("Carta virada para baixo");

  const mine = page.getByRole("region", { name: "Lado de JadenYuki" });
  await expect(mine.getByText("PV 6500")).toBeVisible();
  await expect(mine.locator(".lp-gauge rect")).toHaveAttribute("width", "81.25");
  await expect(mine.locator(".side-portrait")).toHaveText("J");
  await expect(
    mine.getByRole("button", { name: "Blue-Eyes White Dragon, ATK 3000, DEF 2500" }),
  ).toBeVisible();
  await expect(
    mine.getByRole("button", { name: "Renascer do Monstro, virada para baixo" }),
  ).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Vez de Syrus" })).toBeVisible();

  await expectAccessible(page);
});

test("com o Deck virado (Convulsion of Nature), o monte mostra a carta do topo para os dois", async ({
  page,
}) => {
  const match = await mockMatch(page);
  const reversed = structuredClone(STATE);
  reversed.view.sides = reversed.view.sides.map((side) => ({ ...side, deck_top: 46986414 }));
  match.set(reversed);
  await page.goto("/duelo/5");

  const deck = page.getByRole("group", {
    name: "Deck de Syrus, 31 cartas, virado com a face para cima: Mago Negro no topo",
  });
  await expect(deck.locator("img")).toHaveAttribute("src", /46986414/);
  await expect(
    page.getByRole("group", {
      name: "Seu deck, 30 cartas, virado com a face para cima: Mago Negro no topo",
    }),
  ).toBeVisible();
  await expectAccessible(page);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(deck).toBeHidden();
  await expect(
    page.getByRole("img", {
      name: "Deck de Syrus, virado com a face para cima: Mago Negro no topo",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: "Seu deck, virado com a face para cima: Mago Negro no topo" }),
  ).toBeVisible();
});

test("a carta na mesa mostra ATK mudado, marcadores, dono e efeito negado", async ({ page }) => {
  const match = await mockMatch(page);
  const changed = structuredClone(STATE);
  changed.view.sides[0]!.monsters[0] = {
    ...changed.view.sides[0]!.monsters[0]!,
    atk: 3500,
    base_atk: 3000,
    counters: 2,
    owner: 1,
  } as never;
  changed.view.sides[1]!.monsters[2] = {
    code: 46986414,
    face_down: false,
    defense: false,
    atk: 2000,
    def: 2100,
    base_atk: 2500,
    disabled: true,
  } as never;
  changed.view.sides[0]!.spells[1] = {
    code: 83764718,
    face_down: false,
    defense: false,
    links: [{ team: 1, zone: "monsters", sequence: 2 }],
  } as never;
  match.set(changed);
  await page.goto("/duelo/5");

  const line = page.locator(".link-lines line");
  await expect(line).toHaveCount(1);
  const ends = await line.evaluate((element) => {
    const board = element.closest("svg")!.getBoundingClientRect();
    const inside = (place: string, x: string, y: string) => {
      const zone = document.querySelector(`[data-place="${place}"]`)!.getBoundingClientRect();
      const px = board.x + Number(element.getAttribute(x));
      const py = board.y + Number(element.getAttribute(y));
      return px > zone.left && px < zone.right && py > zone.top && py < zone.bottom;
    };
    return [inside("0-8-1", "x1", "y1"), inside("1-4-2", "x2", "y2")];
  });
  expect(ends).toEqual([true, true]);

  const mine = page.getByRole("region", { name: "Lado de JadenYuki" });
  const dragon = mine.getByRole("button", {
    name: "Blue-Eyes White Dragon, ATK 3500, DEF 2500, ATK original 3000, 2 marcadores, carta de Syrus",
  });
  await expect(dragon).toHaveClass(/borrowed/);
  await expect(mine.locator(".card-stats.up")).toHaveText("3500");
  await expect(mine.locator(".card-counters")).toHaveText("2");

  const theirs = page.getByRole("region", { name: "Lado de Syrus" });
  await expect(
    theirs.getByRole("button", {
      name: "Mago Negro, ATK 2000, DEF 2100, ATK original 2500, efeito negado",
    }),
  ).toBeVisible();
  await expect(theirs.locator(".card-stats.down")).toHaveText("2000");
  await expect(theirs.locator(".card-negated")).toHaveText("Negada");
  await expect(page.locator(".card-negated, .card-counters, .card-stats.up")).toHaveCount(3);
  await expectAccessible(page);
});

test("no computador, o título da vez cabe inteiro na coluna e o painel vazio da carta é pequeno", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await mockMatch(page);
  await page.goto("/duelo/5");

  const status = page.locator(".duel-bar .duel-status");
  await expect(status).toHaveText("Vez de Syrus…");
  expect(await status.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  const empty = page.getByRole("region", { name: "Carta" });
  await expect(empty).toContainText("Toque numa carta para ver o detalhe dela.");
  expect((await empty.boundingBox())?.height ?? 999).toBeLessThan(140);
});

test("sem carta escolhida, o painel mostra o último lance do oponente e abre a carta", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const match = await mockMatch(page);
  const played = structuredClone(STATE);
  played.view = {
    ...played.view,
    events: [
      { id: 1, type: "summon", controller: 1, code: 46986414, kind: "normal" },
      { id: 2, type: "summon", controller: 0, code: 89631139, kind: "normal" },
    ],
  } as never;
  match.set(played);
  await page.goto("/duelo/5");

  const panel = page.getByRole("region", { name: "Último lance de Syrus" });
  await expect(panel).toContainText("Syrus invocou Mago Negro.");
  await panel.getByRole("button", { name: "Ver Mago Negro" }).click();
  await expect(page.getByText("O mago supremo.")).toBeVisible();
  await expect(panel).toHaveCount(0);
});

test("cada lado mostra o verso escolhido no deck do dono (GXP-284)", async ({ page }) => {
  const match = await mockMatch(page);
  const sleeved = structuredClone(STATE);
  sleeved.players = [
    { team: 0, nickname: "JadenYuki", sleeve: "personagem:chumley", sleeve_image: 46986414 },
    { team: 1, nickname: "Syrus", sleeve: "vermelho" },
  ] as never;
  match.set(sleeved);
  await page.goto("/duelo/5");

  const theirs = page.getByRole("region", { name: "Lado de Syrus" });
  await expect(theirs).toHaveClass(/sleeve-vermelho/);
  const back = theirs.getByRole("list", { name: "Mão de Syrus" }).locator(".card.back").first();
  await expect(back).toHaveCSS("filter", /hue-rotate/);
  const mine = page.getByRole("region", { name: "Lado de JadenYuki" });
  await expect(mine).toHaveClass(/sleeve-art/);
  await expect(mine).toHaveAttribute("style", /cards\/m\/46986414/);
});

test("clicar numa carta mostra o detalhe dela", async ({ page }) => {
  await mockMatch(page);
  await page.goto("/duelo/5");
  await page
    .getByRole("list", { name: "Sua mão" })
    .getByRole("button", { name: "Mago Negro" })
    .click();

  await expect(page.getByText("O mago supremo.")).toBeVisible();
});

test("a ficha que o catálogo não tem aparece com o nome e abre o detalhe", async ({ page }) => {
  const match = await mockMatch(page);
  const token = {
    code: 46173680,
    name: "Doomsday Token",
    card_type: "Monster",
    attribute: "DARK",
    race: "Fiend",
    monster_types: ["Token"],
    level: 1,
    atk: 0,
    def: 0,
    text: 'Special Summoned with the effect of "Fires of Doomsday".',
    name_pt: "Ficha de Juízo Final",
    text_pt: 'Invocada por Invocação-Especial pelo efeito de "Fogos do Juízo Final".',
    text_pt_unofficial: true,
    image: 46173680,
  };
  const theirs = STATE.view.sides[1];
  const monsters = [
    null,
    { face_down: true, defense: true },
    { code: token.code, atk: 0, def: 0, face_down: false },
  ];
  match.set({
    ...STATE,
    view: {
      ...STATE.view,
      sides: [STATE.view.sides[0], { ...theirs, monsters: [...monsters, null, null] }],
      cards: { [token.code]: token },
    },
  });
  await page.goto("/duelo/5");
  const tokenCard = page.getByRole("button", { name: /^Ficha de Juízo Final, ATK/ });
  await expect(tokenCard).toHaveClass(/token/);
  await expect(tokenCard.locator(".token-face")).toHaveText("FichaJuízo Final");
  await expect(tokenCard.locator("img")).toHaveCount(0);
  await tokenCard.click();

  await expect(page.getByRole("heading", { name: "Ficha de Juízo Final" })).toBeVisible();
  await expect(page.getByText("Demônio / Ficha")).toBeVisible();
  await expect(page.getByText(/^Invocada por Invocação-Especial pelo efeito/)).toBeVisible();
});

test("no celular, a ficha em defesa fica deitada, e o nível mudado não cobre a palavra Ficha", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const match = await mockMatch(page);
  const sheep = {
    code: 73915052,
    name: "Sheep Token",
    card_type: "Monster",
    monster_types: ["Token"],
    level: 1,
    atk: 0,
    def: 0,
    text: "Special Summoned with the effect of Scapegoat.",
    name_pt: "Ficha de Ovelha",
    text_pt: 'Invocada por Invocação-Especial pelo efeito de "Bode Expiatório".',
    text_pt_unofficial: true,
    image: 73915052,
  };
  const mine = STATE.view.sides[0];
  const token = { code: sheep.code, atk: 0, def: 0, face_down: false };
  match.set({
    ...STATE,
    view: {
      ...STATE.view,
      sides: [
        {
          ...mine,
          monsters: [{ ...token, defense: true }, { ...token, level: 3 }, null, null, null],
        },
        STATE.view.sides[1],
      ],
      cards: { [sheep.code]: sheep },
    },
  });
  await page.goto("/duelo/5");

  const lying = page.getByRole("button", { name: /^Ficha de Ovelha, em defesa/ });
  await expect(lying).toHaveClass(/defense/);
  await expect(lying.locator(".token-face")).toBeVisible();
  const card = await lying.boundingBox();
  expect(card && card.width > card.height).toBe(true);

  const standing = page.getByRole("button", { name: /^Ficha de Ovelha, ATK.*Nível 3 agora/ });
  const badge = await page.locator(".card-level").boundingBox();
  const word = await standing.locator(".token-kind").boundingBox();
  expect(badge && word && badge.y + badge.height <= word.y).toBe(true);
});

test("o texto de todas as cartas vem num pedido só, sem esperar o toque", async ({ page }) => {
  await mockMatch(page);
  const asked: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith("/api/cards/")) asked.push(path);
  });
  await page.goto("/duelo/5");

  await expect.poll(() => asked).toEqual(["/api/cards/details"]);
  await page
    .getByRole("list", { name: "Monstros de JadenYuki" })
    .getByRole("button", { name: /Blue-Eyes White Dragon/ })
    .click();
  await expect(page.getByRole("heading", { name: "Blue-Eyes White Dragon" })).toBeVisible();
  await expect(page.getByText("Um dragão lendário.")).toBeVisible();
  expect(asked).toEqual(["/api/cards/details"]);
});

test("enquanto o texto de todas não chega, a carta tocada pede o dela", async ({ page }) => {
  await mockMatch(page);
  await page.route("**/api/cards/details?*", async (route) => {
    await new Promise((done) => setTimeout(done, 4000));
    await route.fulfill({ json: { data: DETAILS } });
  });
  await page.route("**/api/cards/2", async (route) => {
    await new Promise((done) => setTimeout(done, 1000));
    await route.fulfill({
      json: { data: { ...CARDS[1], text: "Um dragão lendário.", source: "https://yugipedia.com" } },
    });
  });
  await page.goto("/duelo/5");
  await page
    .getByRole("list", { name: "Monstros de JadenYuki" })
    .getByRole("button", { name: /Blue-Eyes White Dragon/ })
    .click();
  await expect(page.getByRole("heading", { name: "Blue-Eyes White Dragon" })).toBeVisible();
  await expect(page.getByText("Carregando o texto…")).toBeVisible();
  await expect(page.getByText("Um dragão lendário.")).toBeVisible({ timeout: 3_000 });
});

test("sem tempo real, o fim do duelo aparece na próxima consulta", async ({ page }) => {
  const match = await mockMatch(page);
  await page.goto("/duelo/5");
  await expect(page.getByText("Turno 3, vez de Syrus")).toBeVisible();

  match.set({ ...STATE, status: "finished", winner_team: 0 });
  await expect(page.getByRole("status").filter({ hasText: "Você venceu!" })).toBeVisible({
    timeout: 5000,
  });
  await expect(page.getByText("Turno 3, duelo encerrado")).toBeVisible();
  await expect(page.getByRole("list", { name: "Fases do turno" })).toHaveCount(0);
});

test("a carta ainda sem imagem mostra o nome na mesa, e não parece virada para baixo", async ({
  page,
}) => {
  await page.route(/\/cards\/p\/\d+\.webp/, (route) => route.fulfill({ status: 404 }));
  await mockMatch(page);
  await page.goto("/duelo/5");
  const mine = page.getByRole("region", { name: "Lado de JadenYuki" });
  await expect(mine.getByText("Blue-Eyes White Dragon", { exact: true })).toBeVisible();
  await expect(mine.getByText("Mago Negro", { exact: true }).first()).toBeVisible();
  const theirs = page.getByRole("region", { name: "Lado de Syrus" });
  await expect(theirs.locator(".card-placeholder-name")).toHaveCount(0);
  await expectAccessible(page);
});

test("na mesa, o monstro mostra o ATK em ataque e o DEF em defesa", async ({ page }) => {
  const match = await mockMatch(page);
  const [mine, theirs] = STATE.view.sides;
  const guard = { code: 46986414, face_down: false, defense: true, atk: 2500, def: 2100 };
  const sides = [
    { ...mine, monsters: [mine?.monsters[0] ?? null, guard, null, null, null] },
    theirs,
  ];
  match.set({ ...STATE, view: { ...STATE.view, sides } });
  await page.goto("/duelo/5");

  const monsters = page.getByRole("list", { name: "Monstros de JadenYuki" });
  await expect(
    monsters.getByRole("button", { name: "Mago Negro, em defesa, ATK 2500, DEF 2100" }),
  ).toBeVisible();
  await expect(monsters.getByText("3000", { exact: true })).toBeVisible();
  await expect(monsters.getByText("2100", { exact: true })).toBeVisible();
  await expect(monsters.getByText("2500", { exact: true })).toHaveCount(0);
});

test("o valor declarado aparece em cima da carta no campo (GXP-236)", async ({ page }) => {
  const match = await mockMatch(page);
  const [mine, theirs] = STATE.view.sides;
  const umi = {
    code: 22702055,
    face_down: false,
    defense: false,
    hint: { kind: "number", value: 3000 },
  };
  const counting = {
    code: 46986414,
    face_down: false,
    defense: false,
    atk: 2500,
    def: 2100,
    hint: { kind: "turn", value: 2 },
  };
  const sides = [
    { ...mine, spells: [mine?.spells[0] ?? null, umi, null, null, null] },
    { ...theirs, monsters: [null, null, counting, null, null] },
  ];
  match.set({ ...STATE, view: { ...STATE.view, sides } });
  await page.goto("/duelo/5");

  const spells = page.getByRole("list", { name: "Magias e armadilhas de JadenYuki" });
  await expect(spells.getByRole("button", { name: "Umi, Valor declarado: 3000" })).toBeVisible();
  await expect(spells.getByText("3000", { exact: true })).toBeVisible();
  const monsters = page.getByRole("list", { name: "Monstros de Syrus" });
  await expect(
    monsters.getByRole("button", { name: "Mago Negro, ATK 2500, DEF 2100, Contagem de turnos: 2" }),
  ).toBeVisible();
  await expect(monsters.getByText("Turno 2", { exact: true })).toBeVisible();
  await expectAccessible(page);
});

for (const { width, height } of [
  { width: 360, height: 740 },
  { width: 1280, height: 800 },
]) {
  test(`em ${width}px, a carta tomada diz quando volta para o dono (GXP-322)`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const match = await mockMatch(page);
    const [mine, theirs] = STATE.view.sides;
    const taken = {
      code: 46986414,
      face_down: false,
      defense: false,
      atk: 2500,
      def: 2100,
      owner: 1,
      control: { source: 83764718, until: "end_phase" },
    };
    const kept = {
      code: 46986414,
      face_down: false,
      defense: false,
      atk: 2500,
      def: 2100,
      owner: 1,
      control: { source: 83764718, until: "while_source" },
    };
    const sides = [{ ...mine, monsters: [null, taken, kept, null, null] }, theirs];
    match.set({ ...STATE, view: { ...STATE.view, sides } });
    await page.goto("/duelo/5");

    const monsters = page.getByRole("list", { name: "Monstros de JadenYuki" });
    await expect(
      monsters.getByRole("button", {
        name: "Mago Negro, ATK 2500, DEF 2100, carta de Syrus, volta para Syrus na Fase Final",
      }),
    ).toBeVisible();
    await expect(
      monsters.getByRole("button", {
        name: /volta para Syrus quando Renascer do Monstro sair do campo$/,
      }),
    ).toBeVisible();
    const chip = monsters.getByText("Volta na Fase Final");
    await expect(chip).toBeVisible();
    const [box, zone] = await Promise.all([
      chip.boundingBox(),
      monsters.locator('[data-place="0-4-1"]').boundingBox(),
    ]);
    expect(box && zone && box.x >= zone.x - 1 && box.x + box.width <= zone.x + zone.width + 1).toBe(
      true,
    );
  });
}

for (const { width, height } of [
  { width: 360, height: 740 },
  { width: 1280, height: 800 },
]) {
  test(`em ${width}px, a carta que conta turnos mostra quantos faltam (GXP-321)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const match = await mockMatch(page);
    const [mine, theirs] = STATE.view.sides;
    const swords = {
      code: 83764718,
      face_down: false,
      defense: false,
      hint: { kind: "turn", value: 1, limit: 3 },
    };
    const sides = [{ ...mine, spells: [null, swords, null, null, null] }, theirs];
    match.set({ ...STATE, view: { ...STATE.view, sides } });
    await page.goto("/duelo/5");

    const spells = page.getByRole("list", { name: "Magias e armadilhas de JadenYuki" });
    await expect(
      spells.getByRole("button", {
        name: "Renascer do Monstro, Contagem de turnos: 1 de 3, faltam 2 turnos",
      }),
    ).toBeVisible();
    const chip = spells.getByText("1 de 3", { exact: true });
    await expect(chip).toBeVisible();
    const [box, zone] = await Promise.all([
      chip.boundingBox(),
      spells.locator('[data-place="0-8-1"]').boundingBox(),
    ]);
    expect(box && zone && box.x >= zone.x - 1 && box.x + box.width <= zone.x + zone.width + 1).toBe(
      true,
    );
  });
}

test("a carta que joga moeda pede cara ou coroa antes de jogar (GXP-258)", async ({ page }) => {
  const sent = await mockPrompt(page, {
    type: "select_option",
    player: 0,
    hint: 552,
    options: [60, 61],
    options_text: [null, null],
  });
  await page.goto("/duelo/5");

  const dialog = page.getByRole("dialog", { name: "Cara ou coroa?" });
  await expect(dialog.getByRole("button", { name: "Cara" })).toBeVisible();
  await expectAccessible(page);
  await dialog.getByRole("button", { name: "Coroa" }).click();
  await expect.poll(() => sent).toEqual([{ seq: 3, response: { index: 1 } }]);
});

test("o resultado da moeda fica em cima da carta no campo (GXP-258)", async ({ page }) => {
  const match = await mockMatch(page);
  const [mine, theirs] = STATE.view.sides;
  const arcana = {
    code: 46986414,
    face_down: false,
    defense: false,
    atk: 2500,
    def: 2100,
    hint: { kind: "coin", value: 62 },
  };
  const sides = [{ ...mine, monsters: [arcana, null, null, null, null] }, theirs];
  match.set({ ...STATE, view: { ...STATE.view, sides } });
  await page.goto("/duelo/5");

  const monsters = page.getByRole("list", { name: "Monstros de JadenYuki" });
  await expect(
    monsters.getByRole("button", {
      name: "Mago Negro, ATK 2500, DEF 2100, Resultado da moeda: Cara",
    }),
  ).toBeVisible();
  await expect(monsters.getByText("Cara", { exact: true })).toBeVisible();
});

test("a escolha logo depois de uma carta revelada mostra a carta e o texto dela (GXP-236)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 384, height: 755 });
  const link = { code: 89631139, controller: 0, location: 4, sequence: 0, position: 1, link: 1 };
  const sent = await mockPrompt(
    page,
    {
      type: "select_option",
      player: 0,
      options: [1, 2],
      options_text: ["Deixar no topo do Deck", "Colocar no fundo do Deck"],
      revealed: [{ code: 46986414, controller: 1, location: 1, sequence: 27 }],
    },
    { status: 200 },
    { chain: [link] },
  );
  await page.goto("/duelo/5");

  const dialog = page.getByRole("dialog", { name: "Escolha uma opção" });
  await expect(dialog.getByRole("heading", { name: "Corrente" })).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "Carta revelada" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Mago Negro (deck do oponente)" })).toBeVisible();
  await expect(dialog.getByText("O mago supremo.")).toBeVisible();
  await expectAccessible(page);

  await dialog.getByRole("button", { name: "Colocar no fundo do Deck" }).click();
  await expect.poll(() => sent).toEqual([{ seq: 3, response: { index: 1 } }]);
});

test("no celular, tocar num elo da corrente na mesa abre a carta dele (GXP-287)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const match = await mockMatch(page);
  const link = { code: 46986414, controller: 1, location: 4, sequence: 0, position: 1, link: 1 };
  const negated = { ...link, code: 89631139, link: 2, negated: true };
  match.set({ ...STATE, view: { ...STATE.view, chain: [link, negated] } } as never);
  await page.goto("/duelo/5");

  const strip = page.locator(".board").getByRole("list", { name: "Corrente com 2 elos" });
  await expect(
    strip.getByRole("button", { name: "Elo 2: Blue-Eyes White Dragon, negado" }),
  ).toBeVisible();
  const first = strip.getByRole("button", { name: "Elo 1: Mago Negro" });
  const box = await first.boundingBox();
  expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
  await first.click();
  await expect(page.getByText("O mago supremo.")).toBeVisible();
});

test("na vez do oponente, o lance dele aparece no meio da mesa do celular e a carta nova brilha", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const match = await mockMatch(page);
  const theirs = STATE.view.sides[1];
  const summoned = { code: 46986414, face_down: false, defense: false, atk: 2500, def: 2100 };
  const view = {
    ...STATE.view,
    sides: [STATE.view.sides[0], { ...theirs, monsters: [null, null, summoned, null, null] }],
    events: [
      { id: 1, type: "turn", team: 1 },
      {
        id: 2,
        type: "summon",
        kind: "normal",
        controller: 1,
        code: 46986414,
        location: 4,
        sequence: 2,
      },
    ],
  };
  match.set({ ...STATE, view });
  await page.goto("/duelo/5");

  await expect(page.locator(".board .play-note")).toHaveText("Syrus invocou Mago Negro.");
  await expect(page.locator('[data-place="1-4-2"]')).toHaveAttribute("data-fresh", "true");
  await expect(page.locator("[data-fresh]")).toHaveCount(1);

  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator('[data-place="1-4-2"]')).toHaveAttribute("data-fresh", "true");
  await expect(page.locator(".board .play-note")).toHaveCount(0);

  match.set({ ...STATE, view: { ...view, turn_team: 0, waiting_for: 0 } });
  await page.reload();
  await expect(page.getByRole("region", { name: "Lado de Syrus" })).toBeVisible();
  await expect(page.locator("[data-fresh]")).toHaveCount(0);
  await expect(page.locator(".board .play-note")).toHaveCount(0);
});

for (const [label, width, height] of [
  ["no celular", 390, 844],
  ["no computador", 1280, 800],
] as const) {
  test(`${label}, a carta do campo que ativou um elo mostra o número dele`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const match = await mockMatch(page);
    const card = { controller: 0, sequence: 0, position: 1 };
    const chain = [
      { ...card, code: 89631139, location: 4, link: 1 },
      { ...card, code: 83764718, location: 8, link: 2 },
      { ...card, code: 89631139, location: 4, link: 3 },
    ];
    match.set({ ...STATE, view: { ...STATE.view, chain } } as never);
    await page.goto("/duelo/5");

    await expect(page.locator('[data-place="0-4-0"] .chain-badge')).toHaveText("Elos 1 e 3");
    await expect(page.locator('[data-place="0-8-0"] .chain-badge')).toHaveText("Elo 2");
    await expect(page.locator(".chain-badge")).toHaveCount(2);

    match.set(STATE);
    await page.reload();
    await expect(page.getByRole("region", { name: "Lado de Syrus" })).toBeVisible();
    await expect(page.locator(".chain-badge")).toHaveCount(0);
  });
}

test("a mesa não pula quando o duelo acaba, no celular (GXP-266)", async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 755 });
  const match = await mockMatch(page);
  const soon = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
  match.set({ ...STATE, deadline_at: soon(1), ends_at: soon(40) });
  await page.goto("/duelo/5");
  const board = page.locator(".board");
  await expect(page.getByRole("timer").first()).toBeVisible();
  const before = await board.boundingBox();

  match.set({ ...STATE, status: "finished", winner_team: 0 });
  await expect(page.getByText("Fim do duelo no turno 3.")).toBeVisible();
  const after = await board.boundingBox();
  expect(after?.y).toBe(before?.y);
  expect(after?.height).toBe(before?.height);
});

test("do resultado, volta para a sala reaberta sem cair de novo na mesa", async ({ page }) => {
  const match = await mockMatch(page);
  const seat = { ready: true, deck_chosen: true };
  let room: Record<string, unknown> = {
    code: "ABC234",
    public: false,
    mode: "1x1",
    banlist: true,
    destiny_draw: false,
    decision_seconds: 90,
    duel_minutes: 60,
    status: "dueling",
    owner_id: 1,
    seats: 2,
    match_id: 5,
    players: [
      { ...seat, seat: 0, user_id: 1, nickname: "JadenYuki", deck_id: 7 },
      { ...seat, seat: 1, user_id: 2, nickname: "Syrus" },
    ],
  };
  await page.route("**/api/rooms/ABC234", (route) => route.fulfill({ json: { data: room } }));
  await page.route("**/api/decks", (route) =>
    route.fulfill({
      json: {
        data: [
          {
            id: 7,
            name: "Heróis",
            updated_at: "2026-11-14T12:00:00Z",
            counts: { main: 40, extra: 0 },
          },
        ],
      },
    }),
  );
  await page.goto("/salas/ABC234");
  await expect(page).toHaveURL(/\/duelo\/5$/);

  match.set({ ...STATE, status: "finished", winner_team: 0, room_code: "ABC234" });
  room = { ...room, status: "waiting", match_id: null };
  await page.getByRole("link", { name: "Voltar para a sala" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Sala ABC234" })).toBeVisible();
  await expect(page).toHaveURL(/\/salas\/ABC234$/);
});

for (const { width, height } of [
  { width: 360, height: 740 },
  { width: 1280, height: 800 },
]) {
  test(`em ${width}px, Deixar a mesa sai da sala e volta ao início, mesmo com a sala fechada`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const match = await mockMatch(page);
    match.set({ ...STATE, status: "finished", winner_team: 1, room_code: "ABC234" });
    const left: string[] = [];
    let closed = false;
    await page.route("**/api/rooms/ABC234/leave", (route) => {
      left.push(route.request().method());
      return closed
        ? route.fulfill(apiError(404, "Não encontrado."))
        : route.fulfill({ status: 204, body: "" });
    });
    await page.goto("/duelo/5");
    const result = page.getByRole("dialog", { name: "Syrus venceu." });
    const leave = result.getByRole("button", { name: "Deixar a mesa" });
    await expect(leave).toBeVisible();
    const box = await leave.boundingBox();
    expect(box && box.x >= 0 && box.x + box.width <= width).toBe(true);
    await leave.click();
    await expect(page).toHaveURL(/\/$/);
    expect(left).toEqual(["POST"]);

    closed = true;
    await page.goto("/duelo/5");
    await page.getByRole("button", { name: "Deixar a mesa" }).click();
    await expect(page).toHaveURL(/\/$/);
    expect(left).toEqual(["POST", "POST"]);
  });
}

test("contra personagem, Deixar a mesa volta ao início", async ({ page }) => {
  const match = await mockMatch(page);
  match.set({ ...STATE, status: "finished", winner_team: 0, character: "chumley" });
  await page.goto("/duelo/5");
  await page.getByRole("link", { name: "Deixar a mesa" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("revanche: um clique deixa pronto com o mesmo deck e volta para a sala", async ({ page }) => {
  const match = await mockMatch(page);
  match.set({ ...STATE, status: "finished", winner_team: 0, room_code: "ABC234" });
  const room = {
    code: "ABC234",
    public: false,
    mode: "1x1",
    banlist: true,
    destiny_draw: false,
    decision_seconds: 90,
    duel_minutes: 60,
    status: "waiting",
    owner_id: 1,
    seats: 2,
    players: [
      { seat: 0, user_id: 1, nickname: "JadenYuki", ready: true, deck_chosen: true, deck_id: 7 },
      { seat: 1, user_id: 2, nickname: "Syrus", ready: false, deck_chosen: true },
    ],
  };
  const sent: unknown[] = [];
  let closed = false;
  await page.route("**/api/rooms/ABC234/ready", (route) => {
    sent.push(route.request().postDataJSON());
    if (closed) {
      return route.fulfill(apiError(404, "Não encontrado."));
    }
    return route.fulfill({ json: { data: room } });
  });
  await page.route("**/api/rooms/ABC234", (route) => route.fulfill({ json: { data: room } }));
  await page.route("**/api/decks", (route) =>
    route.fulfill({
      json: {
        data: [
          {
            id: 7,
            name: "Heróis",
            updated_at: "2026-11-14T12:00:00Z",
            counts: { main: 40, extra: 0 },
          },
        ],
      },
    }),
  );

  closed = true;
  await page.goto("/duelo/5");
  await page.getByRole("button", { name: "Revanche" }).click();
  await expect(page.getByRole("alert")).toHaveText("O dono fechou a sala.");

  closed = false;
  await page.getByRole("button", { name: "Revanche" }).click();
  await expect(page).toHaveURL(/\/salas\/ABC234$/);
  await expect(page.getByRole("button", { name: "Não estou pronto" })).toBeVisible();
  expect(sent).toEqual([{ ready: true }, { ready: true }]);
});

test("as frases: a sua aparece no seu nome, e a do outro chega na consulta", async ({ page }) => {
  const match = await mockMatch(page);
  const sent: unknown[] = [];
  await page.route("**/api/matches/5/emotes", (route) => {
    sent.push(route.request().postDataJSON());
    const emote_at = new Date().toISOString();
    return route.fulfill({ json: { data: { id: 5, team: 0, emote: "nice", emote_at } } });
  });
  await page.goto("/duelo/5");

  await page.getByRole("button", { name: "Frases" }).click();
  await page
    .getByRole("dialog", { name: "Frases" })
    .getByRole("button", { name: "Boa jogada!" })
    .click();
  await expect(page.getByRole("status").filter({ hasText: "Boa jogada!" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Bom duelo!" })).toBeHidden();
  expect(sent).toEqual([{ emote: "nice" }]);

  const emote_at = new Date().toISOString();
  const players = STATE.players.map((player) =>
    player.team === 1 ? { ...player, emote: "gg", emote_at } : player,
  );
  match.set({ ...STATE, players });
  await expect(page.getByRole("status").filter({ hasText: "Bom duelo!" })).toBeVisible();
  await expectAccessible(page);
});

type ChainSettings = { chain_mode: string; self_chain: boolean; choose_order: boolean };
const CHAIN_DEFAULTS = { chain_mode: "auto", self_chain: false, choose_order: false };

async function mockChainSettings(page: Page, match: { set: (state: unknown) => void }) {
  const sent: ChainSettings[] = [];
  match.set({ ...STATE, ...CHAIN_DEFAULTS });
  await page.route("**/api/matches/5/settings", (route) => {
    const body = route.request().postDataJSON() as ChainSettings;
    sent.push(body);
    match.set({ ...STATE, ...body });
    return route.fulfill({ status: 204 });
  });
  return { modes: () => sent.map((body) => body.chain_mode), sent };
}

async function openSettings(page: Page) {
  await page.getByRole("button", { name: "Ajustes", exact: true }).click();
  return page.getByRole("dialog", { name: "Ajustes da mesa" });
}

test("no computador, Espaço faz a ação principal da vez; nos Ajustes dá para desligar", async ({
  page,
}) => {
  const sent = await mockPrompt(page, IDLE);
  await page.goto("/duelo/5");
  await expect(page.getByRole("button", { name: "Ir para a Batalha" }).first()).toBeVisible();

  const settings = await openSettings(page);
  await expect(settings.getByLabel("Atalhos do teclado")).toHaveValue("on");
  await settings.getByLabel("Atalhos do teclado").selectOption("off");
  await settings.getByRole("button", { name: "Fechar" }).click();
  await expect(settings).toBeHidden();
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("Space");
  await page.waitForTimeout(300);
  expect(sent).toEqual([]);

  await page.reload();
  const again = await openSettings(page);
  await expect(again.getByLabel("Atalhos do teclado")).toHaveValue("off");
  await again.getByLabel("Atalhos do teclado").selectOption("on");
  await again.getByRole("button", { name: "Fechar" }).click();
  await expect(again).toBeHidden();
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("Space");
  await expect.poll(() => sent).toEqual([{ seq: 3, response: { command: "battle" } }]);
});

test("no computador, Esc fecha a carta aberta no painel", async ({ page }) => {
  await mockMatch(page);
  await page.goto("/duelo/5");
  await page
    .getByRole("list", { name: "Sua mão" })
    .getByRole("button", { name: "Mago Negro" })
    .click();
  await expect(page.getByText("O mago supremo.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText("O mago supremo.")).toBeHidden();
});

test("o modo da corrente fica no navegador e vai para cada duelo", async ({ page }) => {
  const match = await mockMatch(page);
  const { modes } = await mockChainSettings(page, match);
  await page.goto("/duelo/5");

  await expect(page.locator(".duel-side").getByLabel("Perguntar na corrente")).toHaveCount(0);
  let settings = await openSettings(page);
  await expect(settings.getByLabel("Perguntar na corrente")).toHaveValue("auto");
  await settings.getByLabel("Perguntar na corrente").selectOption("Sempre");
  await expect.poll(modes).toEqual(["always"]);
  await settings.getByRole("button", { name: "Fechar" }).click();
  await expect(settings).toBeHidden();

  match.set({ ...STATE, ...CHAIN_DEFAULTS });
  await page.reload();
  settings = await openSettings(page);
  await expect(settings.getByLabel("Perguntar na corrente")).toHaveValue("always");
  await expect.poll(modes).toEqual(["always", "always"]);
});

test("encadear nos próprios efeitos não pergunta por padrão e a escolha vai para a mesa", async ({
  page,
}) => {
  const match = await mockMatch(page);
  const { sent } = await mockChainSettings(page, match);
  await page.goto("/duelo/5");

  let settings = await openSettings(page);
  await expect(settings.getByLabel("Encadear nos meus efeitos")).toHaveValue("skip");
  await settings.getByLabel("Encadear nos meus efeitos").selectOption("Perguntar");
  await expect.poll(() => sent).toEqual([{ ...CHAIN_DEFAULTS, self_chain: true }]);
  await page.reload();
  settings = await openSettings(page);
  await expect(settings.getByLabel("Encadear nos meus efeitos")).toHaveValue("ask");
});

test("a ordem dos efeitos simultâneos é automática e quem quiser escolhe", async ({ page }) => {
  const match = await mockMatch(page);
  const { sent } = await mockChainSettings(page, match);
  await page.goto("/duelo/5");

  let settings = await openSettings(page);
  await expect(settings.getByLabel("Ordem dos efeitos simultâneos")).toHaveValue("auto");
  await settings.getByLabel("Ordem dos efeitos simultâneos").selectOption("Eu escolho");
  await expect.poll(() => sent).toEqual([{ ...CHAIN_DEFAULTS, choose_order: true }]);
  await page.reload();
  settings = await openSettings(page);
  await expect(settings.getByLabel("Ordem dos efeitos simultâneos")).toHaveValue("choose");
});

test("o botão da corrente troca o modo no toque e vale Sempre enquanto segura", async ({
  page,
}) => {
  const match = await mockMatch(page);
  const { modes } = await mockChainSettings(page, match);
  await page.goto("/duelo/5");
  const button = page.getByRole("button", { name: /^Corrente:/ });

  await expect(button).toContainText("Corrente: Automático");
  await button.click();
  await expect(button).toContainText("Corrente: Sempre");
  await expect.poll(modes).toEqual(["always"]);
  await button.click();
  await expect(button).toContainText("Corrente: Nunca");
  await expect.poll(modes).toEqual(["always", "never"]);
  await button.click();
  await expect.poll(modes).toEqual(["always", "never", "auto"]);

  await button.hover();
  await page.mouse.down();
  await expect(button).toContainText("Sempre (segurando)");
  await expect.poll(modes).toEqual(["always", "never", "auto", "always"]);
  await page.mouse.up();
  await expect(button).toContainText("Corrente: Automático");
  await expect.poll(modes).toEqual(["always", "never", "auto", "always", "auto"]);
});

test("o resultado mostra o DP do duelo linha por linha, com os cortes e o saldo", async ({
  page,
}) => {
  const match = await mockMatch(page);
  const line = (key: string, label: string, dp: number) => ({ key, label, dp });
  const rewards = {
    lines: [
      line("level", "Nível 1", 2),
      line("turns", "6 turnos", 12),
      line("network_win", "Vitória em rede", 50),
    ],
    cuts: [line("daily_cap", "Teto de 15.000 DP por dia em duelos", -32)],
    daily: [line("daily_mission", "Missão de hoje: Vencer 1 duelo", 100)],
    level_ups: [line("level_up", "Subiu para o nível 2", 400)],
    challenges: [{ number: 26, label: "Empatar um duelo" }],
    missions: [
      {
        name: "Torneio Slifer Vermelho",
        card: null,
        packs: ["Teste de Sorte", "Poder dos Heróis"],
      },
      { name: "Carta da semana", card: "Toon Kingdom", packs: [] },
    ],
    total: 532,
    level: 2,
    balance: 1666,
  };
  match.set({ ...STATE, status: "finished", winner_team: 0, finish_reason: "surrender", rewards });
  await page.goto("/duelo/5");

  const table = page.getByRole("table", { name: "DP do duelo" });
  await expect(table.getByRole("row")).toHaveText([
    "Nível 1+2 DP",
    "6 turnos+12 DP",
    "Vitória em rede+50 DP",
    "Teto de 15.000 DP por dia em duelos−32 DP",
    "Missão de hoje: Vencer 1 duelo+100 DP",
    "Subiu para o nível 2+400 DP",
    "Total+532 DP",
  ]);
  await expect(page.getByText("Saldo: 1.666 DP. Nível 2.")).toBeVisible();
  const result = page.getByRole("dialog", { name: "Você venceu!" });
  await expect(result.getByRole("table", { name: "DP do duelo" })).toBeInViewport();
  await expect(
    page.getByRole("link", { name: "Missão concluída: Torneio Slifer Vermelho" }),
  ).toBeVisible();
  await expect(
    page.getByText("Pacotes liberados na loja: Teste de Sorte e Poder dos Heróis."),
  ).toBeVisible();
  await expect(page.getByText("Você ganhou a carta Toon Kingdom.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Desafio concluído" })).toHaveAttribute(
    "href",
    "/desafios",
  );
  await expect(page.getByText("Empatar um duelo")).toBeVisible();
  await expectAccessible(page);

  await result.getByRole("button", { name: "Ver a mesa" }).click();
  await expect(result).toBeHidden();
  await page.getByRole("button", { name: "Ver o resultado" }).click();
  await expect(result).toBeVisible();
});

test("contra personagem: sem frases, e o resultado mostra a carta ganha e o próximo", async ({
  page,
}) => {
  const match = await mockMatch(page);
  const players = [
    { team: 0, nickname: "JadenYuki" },
    { team: 1, nickname: "Chumley" },
  ];
  match.set({ ...STATE, character: "chumley", players });
  await page.route("**/api/characters", (route) =>
    route.fulfill({
      json: {
        data: {
          characters: [
            {
              id: "chumley",
              position: 1,
              name: "Chumley",
              description: "Coalas e cangurus.",
              group: { id: "alunos", name: "Alunos da Academia", short: "Alunos" },
              deck: "Oz Show",
              bonus: 40,
              signature: { id: 9, name: "Master of Oz", image: 27134689 },
              wins: 0,
              status: "unlocked",
            },
          ],
        },
      },
    }),
  );
  await page.goto("/duelo/5");
  await expect(page.getByRole("status")).toContainText("Vez de Chumley");
  await expect(page.getByRole("button", { name: "Frases" })).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Lado de Chumley" }).locator(".side-portrait img"),
  ).toHaveAttribute("src", /\/cards\/p\/27134689\.webp$/);
  await expect(
    page.getByRole("region", { name: "Lado de JadenYuki" }).locator(".side-portrait"),
  ).toHaveText("J");

  const rewards = {
    lines: [{ key: "character", label: "Vitória contra Chumley", dp: 60 }],
    cuts: [],
    level_ups: [],
    card: { id: 1, name: "Dark Magician", name_pt: "Mago Negro", image: 46986414 },
    unlocked: { id: "syrus", name: "Syrus" },
    total: 60,
    level: 2,
    balance: 1294,
  };
  match.set({
    ...STATE,
    character: "chumley",
    players,
    status: "finished",
    winner_team: 0,
    finish_reason: "duel",
    rewards,
  });
  await page.reload();
  const result = page.getByRole("dialog", { name: "Você venceu!" });
  await expect(result.getByText(/Você ganhou a carta (Mago Negro|Dark Magician)!/)).toBeVisible();
  await expect(result.getByText("Personagem liberado: Syrus.")).toBeVisible();
  await expect(result.getByRole("link", { name: "Duelar contra Syrus" })).toHaveAttribute(
    "href",
    "/personagens?duelar=syrus",
  );
  await expect(result.getByRole("link", { name: "Duelar de novo" })).toHaveAttribute(
    "href",
    "/personagens?duelar=chumley",
  );
  await expect(result.getByRole("link", { name: "Revanche" })).toHaveCount(0);
  await expect(result.getByText("O replay fica 7 dias na lista de replays.")).toBeVisible();
  await expect(result.getByRole("link", { name: "replays", exact: true })).toHaveAttribute(
    "href",
    "/replays",
  );
  await expectAccessible(page);
});

test("o replay passa lance a lance e turno a turno, e reproduz sozinho na velocidade escolhida", async ({
  page,
}) => {
  await mockMatch(page);
  const frame = (step: number, turn: number, lp: number) => ({
    step,
    view: {
      ...STATE.view,
      turn,
      sides: [STATE.view.sides[0], { ...STATE.view.sides[1], lp }],
      events: [{ id: step, type: "lp", team: 1, kind: "damage", amount: 100 }],
    },
  });
  const turns: Record<string, unknown[]> = {
    "1": [frame(0, 1, 8000), frame(2, 1, 7900)],
    "2": [frame(5, 2, 7800)],
  };
  const asked: string[] = [];
  await page.route(/\/api\/matches\/5\/replay/, (route) => {
    const turn = new URL(route.request().url()).searchParams.get("turn") ?? "1";
    asked.push(turn);
    return route.fulfill({
      json: {
        data: {
          id: 5,
          turn: Number(turn),
          turns: 2,
          you: 0,
          players: STATE.players,
          frames: turns[turn],
        },
      },
    });
  });
  await page.goto("/duelo/5/replay");

  const theirs = page.getByRole("region", { name: "Lado de Syrus" });
  await expect(page.getByText("Turno 1 de 2")).toBeVisible();
  await expect(page.locator(".board").getByRole("list", { name: "Fases do turno" })).toBeVisible();
  await expect(
    page.locator(".duel-side").getByRole("list", { name: "Fases do turno" }),
  ).toHaveCount(0);
  await expect(page.getByText("Lance 1 de 2")).toBeVisible();
  await expect(page.getByRole("button", { name: "Anterior" })).toBeDisabled();
  await page.getByRole("button", { name: "Próximo" }).click();
  await expect(theirs.getByText("PV 7900")).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Histórico" }).getByText("Syrus perdeu 100 PV."),
  ).toHaveCount(2);

  await page.getByRole("button", { name: "Próximo" }).click();
  await expect(page.getByText("Turno 2 de 2")).toBeVisible();
  await expect(theirs.getByText("PV 7800")).toBeVisible();
  await expect(page.getByRole("button", { name: "Próximo" })).toBeDisabled();

  await page.getByRole("button", { name: "Anterior" }).click();
  await expect(page.getByText("Lance 2 de 2")).toBeVisible();
  await expect(page.getByText("Turno 1 de 2")).toBeVisible();

  await page.getByLabel("Ir para o turno").selectOption("1");
  await expect(page.getByText("Lance 1 de 2")).toBeVisible();
  await page.getByLabel("Velocidade").selectOption("Muito rápida");
  await page.getByRole("button", { name: "Reproduzir" }).click();
  await expect(page.getByRole("button", { name: "Pausar" })).toBeVisible();
  await expect(page.getByText("Turno 2 de 2")).toBeVisible({ timeout: 2000 });
  await expect(page.getByRole("button", { name: "Reproduzir" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Próximo" })).toBeDisabled();
  expect([...new Set(asked)].sort()).toEqual(["1", "2"]);
});

test("o resultado leva ao replay; antes do fim, o replay avisa que não está pronto", async ({
  page,
}) => {
  const match = await mockMatch(page);
  match.set({ ...STATE, status: "finished", winner_team: 0, finish_reason: "surrender" });
  await page.route(/\/api\/matches\/5\/replay/, (route) =>
    route.fulfill(apiError(409, "O replay fica pronto quando o duelo acaba.")),
  );
  await page.goto("/duelo/5");
  await page.getByRole("link", { name: "Ver o replay" }).click();
  await expect(page).toHaveURL(/\/duelo\/5\/replay$/);
  await expect(page.getByRole("alert")).toHaveText("O replay fica pronto quando o duelo acaba.");
  await expect(page.getByRole("link", { name: "Voltar para o duelo" })).toHaveAttribute(
    "href",
    "/duelo/5",
  );
});

test("animações: o que chega depois de abrir anima; desligadas, nada anima", async ({ page }) => {
  await page.addInitScript(() => {
    const places: string[] = [];
    Object.assign(window, { animatedPlaces: places });
    const original = Element.prototype.animate;
    Element.prototype.animate = function (this: Element, ...args: Parameters<Element["animate"]>) {
      places.push(this.closest("[data-place]")?.getAttribute("data-place") ?? "");
      return original.apply(this, args);
    };
    const arrows: string[] = [];
    Object.assign(window, { attackArrows: arrows });
    new MutationObserver((changes) => {
      for (const change of changes)
        for (const node of change.addedNodes)
          if (node instanceof SVGElement && node.classList.contains("attack-arrow"))
            arrows.push(node.querySelector(".arrow-head")?.getAttribute("d") ?? "");
    }).observe(document, { childList: true, subtree: true });
  });
  const match = await mockMatch(page);
  const old = [{ id: 1, type: "lp", team: 1, kind: "damage", amount: 300 }];
  match.set({ ...STATE, view: { ...STATE.view, events: old } });
  await page.goto("/duelo/5");
  await expect(page.getByText("Turno 3, vez de Syrus")).toBeVisible();
  await expect(page.locator(".lp-change")).toHaveCount(0);
  await expect(page.locator("main")).toHaveAttribute("data-motion", "normal");

  const attacker = { controller: 0, location: 4, sequence: 0, position: 1, code: 89631139 };
  const grave = { controller: 1, location: 16, sequence: 0, position: 1 };
  const news = [
    { id: 2, type: "attack", attacker, target: null },
    { id: 3, type: "lp", team: 1, kind: "damage", amount: 3000 },
    { id: 4, type: "move", code: 46986414, from: { ...grave, location: 2 }, to: grave, reason: 1 },
  ];
  match.set({ ...STATE, view: { ...STATE.view, events: [...old, ...news] } });
  await expect(page.locator('[data-lp="1"] .lp-change')).toHaveText("−3.000", { timeout: 5000 });
  match.set({
    ...STATE,
    view: {
      ...STATE.view,
      events: [
        ...old,
        ...news,
        { id: 5, type: "coin", team: 0, results: [1, 0] },
        { id: 6, type: "coin", team: 1, results: [1] },
      ],
    },
  });
  const toss = page.locator(".duel-page > .coin-toss");
  await expect(toss.locator(".coin")).toHaveText(["Cara"], { timeout: 5000 });
  await expect(toss.locator("strong")).toHaveText("Syrus");
  await expect(page.locator(".coin-toss")).toHaveCount(1);
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as { animatedPlaces: string[] }).animatedPlaces),
    )
    .toEqual(["0-4-0", "1-16"]);
  const arrows = () =>
    page.evaluate(() => (window as unknown as { attackArrows: string[] }).attackArrows);
  await expect.poll(arrows).toHaveLength(1);
  const [head] = await arrows();
  const tip =
    (head ?? "")
      .match(/^M(-?\d+) (-?\d+)/)
      ?.slice(1)
      .map(Number) ?? [];
  const lp = await page.locator('[data-lp="1"]').boundingBox();
  expect(Math.abs((tip[0] ?? 0) - ((lp?.x ?? 0) + (lp?.width ?? 0) / 2))).toBeLessThan(2);
  await expect(page.locator(".attack-arrow")).toHaveCount(0);

  const settings = await openSettings(page);
  await settings.getByLabel("Animações").selectOption("Desligadas");
  await settings.getByRole("button", { name: "Fechar" }).click();
  await expect(page.locator(".lp-change")).toHaveCount(0);
  await expect(page.locator(".coin-toss")).toHaveCount(0);
  await expect(page.locator("main")).toHaveAttribute("data-motion", "off");
  expect(await page.evaluate(() => localStorage.getItem("gx-animacoes-do-duelo"))).toBe("off");
});

test("as pilhas abrem a lista: cemitério, banidas e o seu Extra", async ({ page }) => {
  const match = await mockMatch(page);
  const [mine, theirs] = STATE.view.sides;
  const sides = [
    { ...mine, extra: 1, extra_cards: [{ code: 89631139 }] },
    { ...theirs, banished: [{ code: 83764718 }, { hidden: true }] },
  ];
  match.set({ ...STATE, view: { ...STATE.view, sides } });
  await page.goto("/duelo/5");

  await page.getByRole("button", { name: "Banidas 2" }).click();
  const banished = page.getByRole("dialog", { name: "Cartas banidas de Syrus (2)" });
  await expect(banished.getByText("Carta virada para baixo")).toBeVisible();
  await expect(banished.getByRole("button", { name: "Renascer do Monstro" })).toBeVisible();
  await expectAccessible(page);
  await page.keyboard.press("Escape");
  await expect(banished).toBeHidden();

  await page.getByRole("button", { name: "Seu Extra, 1 carta" }).click();
  const extra = page.getByRole("dialog", { name: "Seu Extra (1)" });
  await expect(extra.getByRole("button", { name: "Blue-Eyes White Dragon" })).toBeVisible();
  await extra.getByRole("button", { name: "Fechar" }).click();
  await expect(extra).toBeHidden();

  await page.getByRole("button", { name: "Seu cemitério, 1 carta" }).click();
  await page
    .getByRole("dialog", { name: "Seu cemitério (1)" })
    .getByRole("button", { name: "Mago Negro" })
    .click();
  await expect(page.getByText("O mago supremo.")).toBeVisible();
});

for (const [label, width] of [
  ["no celular", 390],
  ["no computador", 1280],
] as const) {
  test(`${label}, a janela das pilhas tem abas dos dois jogadores e diz como cada carta chegou`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    const match = await mockMatch(page);
    const [mine, theirs] = STATE.view.sides;
    const sides = [
      { ...mine, extra: 1, extra_cards: [{ code: 89631139 }] },
      { ...theirs, banished: [{ code: 83764718 }, { hidden: true }] },
    ];
    const destroyed = {
      id: 9,
      type: "move",
      code: 46986414,
      reason: 0x1 | 0x20,
      from: { controller: 0, location: 4, sequence: 0 },
      to: { controller: 0, location: 0x10, sequence: 0 },
    };
    const events = [{ id: 8, type: "turn", team: 1 }, destroyed];
    match.set({ ...STATE, view: { ...STATE.view, sides, events } });
    await page.goto("/duelo/5");

    await page.getByRole("button", { name: "Seu cemitério, 1 carta" }).first().click();
    const dialog = page.locator("dialog.pile-dialog[open]");
    await expect(dialog.getByRole("heading")).toHaveText("Seu cemitério (1)");
    await expect(dialog.getByRole("button", { name: /^Mago Negro/ })).toContainText(
      "destruída em batalha no turno 3",
    );
    const mineTabs = dialog.getByRole("group", { name: "Suas pilhas" });
    await expect(mineTabs.getByRole("button", { name: "Cemitério 1" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await mineTabs.getByRole("button", { name: "Extra 1" }).click();
    await expect(dialog.getByRole("heading")).toHaveText("Seu Extra (1)");

    await dialog
      .getByRole("group", { name: "Pilhas de Syrus" })
      .getByRole("button", { name: "Banidas 2" })
      .click();
    await expect(dialog.getByRole("heading")).toHaveText("Cartas banidas de Syrus (2)");
    await expect(dialog.getByText("Carta virada para baixo")).toBeVisible();
    const box = await dialog.boundingBox();
    expect(box && box.x >= 0 && box.x + box.width <= width).toBe(true);
  });
}

test("o histórico conta as jogadas e a corrente mostra os elos abertos", async ({ page }) => {
  const match = await mockMatch(page);
  const spell = { code: 83764718, controller: 0, location: 8, sequence: 0, position: 1 };
  const events = [
    { id: 7, type: "turn", team: 1 },
    { id: 8, type: "phase", phase: 0x10 },
    {
      id: 9,
      type: "summon",
      kind: "normal",
      code: 89631139,
      controller: 1,
      location: 4,
      sequence: 1,
      position: 1,
    },
    { id: 10, type: "chain", ...spell, link: 1, description: 1 },
  ];
  const chain = [
    { ...spell, link: 1, description: 1, text: "Special Summon 1 monster", negated: true },
  ];
  match.set({ ...STATE, view: { ...STATE.view, events, chain } });
  await page.goto("/duelo/5");

  await expect(page.getByRole("region", { name: "Histórico" }).getByRole("listitem")).toHaveText([
    "Elo 1: você ativou Renascer do Monstro.",
    "Syrus invocou Blue-Eyes White Dragon.",
    "Novo turno: vez de Syrus.",
  ]);
  const stack = page.getByRole("region", { name: "Corrente" });
  await expect(stack.getByRole("listitem")).toContainText("Renascer do Monstro, sua");
  await expect(stack).toContainText("negado");
  await expect(stack).toContainText("Special Summon 1 monster");
  await expectAccessible(page);
});

test("o histórico mostra o alvo do efeito e a carta alvo fica marcada na mesa", async ({
  page,
}) => {
  const match = await mockMatch(page);
  const spell = { code: 83764718, controller: 1, location: 8, sequence: 0, position: 1 };
  const blueEyes = { controller: 0, location: 4, sequence: 0, position: 1, code: 89631139 };
  const events = [
    { id: 10, type: "chain", ...spell, link: 1, description: 1 },
    { id: 11, type: "target", cards: [blueEyes] },
  ];
  const chain = [{ ...spell, link: 1, targets: [{ controller: 0, location: 4, sequence: 0 }] }];
  match.set({ ...STATE, view: { ...STATE.view, events, chain } });
  await page.goto("/duelo/5");

  const history = page.getByRole("region", { name: "Histórico" }).getByRole("listitem");
  await expect(history.first()).toHaveText("Alvo: Blue-Eyes White Dragon.");
  await expect(page.locator('[data-place="0-4-0"]')).toHaveAttribute("data-target", "true");
  await expect(page.locator("[data-target]")).toHaveCount(1);
  await expectAccessible(page);
});

test("mostra quanto falta para responder e para o fim do duelo", async ({ page }) => {
  const match = await mockMatch(page);
  const now = Date.now();
  match.set({
    ...STATE,
    deadline_at: new Date(now + 75_000).toISOString(),
    ends_at: new Date(now + 50 * 60_000).toISOString(),
  });
  await page.goto("/duelo/5");

  await expect(page.getByRole("timer").filter({ hasText: "Resposta" })).toHaveText(
    /Resposta: 1:1\d/,
  );
  await expect(page.getByRole("timer").filter({ hasText: "Duelo" })).toHaveText(/Duelo: 49:5\d/);
});

test("sala sem limite de tempo: a mesa não mostra relógio", async ({ page }) => {
  const match = await mockMatch(page);
  match.set({ ...STATE, deadline_at: null, ends_at: null });
  await page.goto("/duelo/5");

  await expect(page.getByText("Sem limite de tempo")).toBeVisible();
  await expect(page.getByRole("timer")).toHaveCount(0);
});

test("desistir pede confirmação e mostra o resultado com a volta para a sala", async ({ page }) => {
  await mockMatch(page);
  const sent: string[] = [];
  await page.route("**/api/matches/5/surrender", (route) => {
    sent.push(route.request().method());
    return route.fulfill({
      json: {
        data: {
          ...STATE,
          status: "finished",
          winner_team: 1,
          finish_reason: "surrender",
          room_code: "ABC234",
        },
      },
    });
  });
  await page.goto("/duelo/5");

  await page.getByRole("button", { name: "Desistir" }).click();
  const dialog = page.getByRole("dialog", { name: "Desistir do duelo?" });
  await expect(dialog.getByRole("button", { name: "Continuar jogando" })).toBeFocused();
  await expectAccessible(page);
  await dialog.getByRole("button", { name: "Continuar jogando" }).click();
  await expect(dialog).toBeHidden();
  expect(sent).toEqual([]);

  await page.getByRole("button", { name: "Desistir" }).click();
  await dialog.getByRole("button", { name: "Desistir" }).click();
  await expect(page.getByRole("heading", { name: "Syrus venceu." })).toBeVisible();
  await expect(page.getByText("Você desistiu.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Voltar para a sala" })).toHaveAttribute(
    "href",
    "/salas/ABC234",
  );
  expect(sent).toEqual(["POST"]);
});

test("com o prazo vencido, a tela consulta e mostra quem venceu por tempo", async ({ page }) => {
  const match = await mockMatch(page);
  match.set({ ...STATE, deadline_at: new Date(Date.now() + 1_500).toISOString() });
  await page.goto("/duelo/5");
  await expect(page.getByRole("timer").filter({ hasText: "Resposta" })).toBeVisible();

  match.set({ ...STATE, status: "finished", winner_team: 0, finish_reason: "timeout" });
  await expect(page.getByRole("heading", { name: "Você venceu!" })).toBeVisible({ timeout: 5000 });
  await expect(page.getByText("Syrus deixou o tempo acabar.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver as salas" })).toBeVisible();
});

test("com a pergunta aberta, o tempo acabando fecha a pergunta e mostra a derrota", async ({
  page,
}) => {
  const match = await mockMatch(page);
  const asking = {
    ...STATE,
    deadline_at: new Date(Date.now() + 12_000).toISOString(),
    view: {
      ...STATE.view,
      turn_team: 0,
      waiting_for: 0,
      prompt: { type: "select_yesno", player: 0, text: "Continuar?" },
    },
  };
  match.set(asking);
  await page.clock.install();
  await page.goto("/duelo/5");
  const dialog = page.getByRole("dialog", { name: "Continuar?" });
  await expect(dialog).toBeVisible();
  await expect(page.getByRole("timer").filter({ hasText: "Resposta" })).toHaveClass("urgent");

  match.set({ ...STATE, status: "finished", winner_team: 1, finish_reason: "timeout" });
  await page.clock.fastForward(13_000);
  await expect(page.getByRole("heading", { name: "Syrus venceu." })).toBeVisible();
  await expect(page.getByText("Você deixou o tempo acabar.")).toBeVisible();
  await expect(dialog).toBeHidden();
});

async function mockPrompt(
  page: Page,
  prompt: Record<string, unknown>,
  reply = { status: 200 },
  view: Record<string, unknown> = {},
) {
  const sent: unknown[] = [];
  const mine = { ...STATE, view: { ...STATE.view, turn_team: 0, waiting_for: 0, prompt, ...view } };
  await mockMatch(page);
  await page.route("**/api/matches/5", (route) => route.fulfill({ json: { data: mine } }));
  await page.route("**/api/matches/5/responses", (route) => {
    sent.push(route.request().postDataJSON());
    if (reply.status !== 200) {
      return route.fulfill(apiError(reply.status, "Essa jogada não vale agora."));
    }
    return route.fulfill({ json: { data: { ...STATE, seq: 4 } } });
  });
  return sent;
}

const IDLE = {
  type: "select_idlecmd",
  player: 0,
  summonable: [{ code: 46986414, controller: 0, location: 2, sequence: 0 }],
  spsummonable: [],
  repositionable: [],
  msetable: [],
  ssetable: [],
  activatable: [
    {
      code: 83764718,
      controller: 0,
      location: 2,
      sequence: 1,
      description: 1,
      text: "Special Summon 1 monster",
    },
  ],
  to_bp: true,
  to_ep: true,
};

test("na fase principal, a carta que brilha abre as ações dela, e a escolha vai para o servidor", async ({
  page,
}) => {
  const sent = await mockPrompt(page, IDLE);
  await page.goto("/duelo/5");

  const hand = page.getByRole("list", { name: "Sua mão" });
  await expect(hand.getByRole("listitem")).toHaveAttribute("data-actionable", "true");
  await expect(page.locator(".side.opponent [data-actionable]")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Ir para a Batalha" })).toBeInViewport();
  await expect(page.getByRole("button", { name: "Encerrar o turno" })).toBeInViewport();

  await page.getByRole("button", { name: "Todas as ações" }).click();
  const all = page.getByRole("dialog", { name: "Fase principal: o que fazer?" });
  await expect(all.getByRole("button", { name: "Ativar Renascer do Monstro (mão)" })).toContainText(
    "Special Summon 1 monster",
  );
  await all.getByRole("button", { name: "Fechar" }).click();
  await expect(all).toBeHidden();

  await hand.getByRole("button", { name: "Mago Negro" }).click();
  const actions = page.getByRole("dialog", { name: "Mago Negro" });
  await expect(actions.getByRole("button", { name: "Invocar" })).toBeVisible();
  await expect(actions.getByText("O mago supremo.")).toBeVisible();
  await expectAccessible(page);

  await actions.getByRole("button", { name: "Invocar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Vez de Syrus" })).toBeVisible();
  await expect.poll(() => sent).toEqual([{ seq: 3, response: { command: "summon", index: 0 } }]);
});

test("na fase principal, a mesa diz se a Invocação normal está livre ou já foi usada", async ({
  page,
}) => {
  const turn = { id: 1, type: "turn", team: 0 };
  const summon = {
    id: 2,
    type: "summon",
    kind: "normal",
    controller: 0,
    code: 46986414,
    location: 4,
  };
  await mockPrompt(page, IDLE, { status: 200 }, { events: [turn] });
  await page.goto("/duelo/5");
  await expect(page.locator(".turn-actions")).toContainText("Invocação normal: livre.");

  await mockPrompt(page, IDLE, { status: 200 }, { events: [turn, summon] });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  const bar = page.locator(".turn-bar");
  await expect(bar).toContainText("Toque numa carta que brilha para jogar.");
  await expect(bar).toContainText("Invocação normal: já usada.");

  await mockPrompt(
    page,
    { ...IDLE, type: "select_battlecmd", attackable: [] },
    { status: 200 },
    {
      events: [turn],
    },
  );
  await page.reload();
  await expect(bar.getByRole("status")).toBeVisible();
  await expect(bar).not.toContainText("Invocação normal");
});

test("no celular, segurar a carta que brilha abre a leitura dela sem abrir as ações", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockPrompt(page, IDLE);
  await page.goto("/duelo/5");
  const card = page
    .getByRole("list", { name: "Sua mão" })
    .getByRole("button", { name: "Mago Negro" });
  const actions = page.getByRole("dialog", { name: "Mago Negro" }).filter({
    has: page.getByRole("button", { name: "Invocar" }),
  });

  await card.dispatchEvent("pointerdown");
  await page.waitForTimeout(700);
  await card.dispatchEvent("pointerup");
  await card.dispatchEvent("click");
  const reading = page.locator("dialog.card-dialog");
  await expect(reading).toContainText("O mago supremo.");
  await expect(actions).toHaveCount(0);
  await reading.getByRole("button", { name: "Fechar" }).click();
  await expect(reading).toHaveCount(0);

  await card.dispatchEvent("pointerdown");
  await card.dispatchEvent("pointerup");
  await card.dispatchEvent("click");
  await expect(actions.getByRole("button", { name: "Invocar" })).toBeVisible();
  expect(await card.evaluate((element) => getComputedStyle(element).userSelect)).toBe("none");
});

test("a mesa cheia cabe na tela, sem rolar, do celular pequeno ao monitor, em pé ou deitado", async ({
  page,
}) => {
  const full = {
    ...STATE.view,
    turn_team: 0,
    waiting_for: 0,
    prompt: IDLE,
    sides: STATE.view.sides.map((side) =>
      side.team === 0
        ? { ...side, hand: Array.from({ length: 7 }, () => ({ code: 46986414 })) }
        : { ...side, hand: Array.from({ length: 6 }, () => ({ hidden: true })) },
    ),
  };
  await mockMatch(page);
  await page.route("**/api/matches/5", (route) =>
    route.fulfill({ json: { data: { ...STATE, view: full } } }),
  );
  const sizes: [number, number][] = [
    [360, 640],
    [390, 844],
    [390, 664],
    [375, 553],
    [768, 1024],
    [1280, 720],
    [1280, 800],
    [1920, 1080],
    [844, 390],
    [740, 360],
  ];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.goto("/duelo/5");
    await expect(page.getByRole("button", { name: "Ir para a Batalha" })).toBeInViewport();
    const fit = await page.evaluate(() => ({
      page: document.documentElement.scrollHeight - innerHeight,
      wide: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      board:
        Math.ceil(document.querySelector(".board")!.getBoundingClientRect().bottom) - innerHeight,
      mat:
        Math.ceil(document.querySelector(".side:not(.opponent)")!.getBoundingClientRect().bottom) -
        Math.floor(document.querySelector(".board")!.getBoundingClientRect().bottom),
    }));
    expect(fit.page, `rolagem em ${width}x${height}`).toBeLessThanOrEqual(0);
    expect(fit.wide, `largura em ${width}x${height}`).toBeLessThanOrEqual(0);
    expect(fit.board, `mesa em ${width}x${height}`).toBeLessThanOrEqual(0);
    expect(fit.mat, `cartas dentro da mesa em ${width}x${height}`).toBeLessThanOrEqual(0);
  }
});

test("no celular, monte, cemitério e Extra ficam no cartão de cada jogador, e o deck no fim fica vermelho", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const low = {
    ...STATE.view,
    sides: STATE.view.sides.map((side) =>
      side.team === 1
        ? {
            ...side,
            deck: 4,
            field_spell: { code: 22702055, face_down: false, defense: false },
          }
        : side,
    ),
  };
  await mockMatch(page);
  await page.route("**/api/matches/5", (route) =>
    route.fulfill({ json: { data: { ...STATE, view: low } } }),
  );
  await page.goto("/duelo/5");

  const mine = page.getByRole("region", { name: "Lado de JadenYuki" });
  await expect(mine.locator(".pile-deck")).toBeHidden();
  await expect(mine.locator(".side-info")).toContainText("Deck 30");
  await expect(mine.locator(".side-info")).toContainText("Extra 0");
  const grave = mine.getByRole("button", { name: "Seu cemitério, 1 carta" });
  await expect(grave).toBeInViewport();
  await expect(grave).toHaveText("1");

  const theirs = page.getByRole("region", { name: "Lado de Syrus" });
  const deck = theirs.locator(".side-deck");
  await expect(deck).toHaveText("Deck 4");
  await expect(deck).toHaveCSS("color", "rgb(255, 154, 165)");
  await expect(mine.locator(".side-deck")).not.toHaveCSS("color", "rgb(255, 154, 165)");

  await expect(page.getByRole("list", { name: "Fases do turno" })).toHaveCount(0);
  await expect(page.locator(".turn-bar").getByRole("status")).toHaveText("Vez de Syrus");

  await expect(theirs.getByRole("button", { name: "Magia de campo de Syrus" })).toBeVisible();

  await grave.click();
  await expect(page.getByRole("dialog", { name: "Seu cemitério" })).toBeVisible();
});

test("girar o celular no meio de uma pergunta mantém a pergunta; deitado, a mesa fica com a tela", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const sent = await mockPrompt(page, {
    type: "select_effectyn",
    player: 0,
    code: 46986414,
    controller: 0,
    location: 4,
    sequence: 0,
    text: "Ativar o efeito do Mago Negro?",
  });
  await page.goto("/duelo/5");
  const dialog = page.getByRole("dialog", { name: "Ativar o efeito do Mago Negro?" });
  await dialog.getByRole("button", { name: "Ver a mesa" }).click();
  await expect(page.getByRole("button", { name: "Mais" })).toBeVisible();

  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.getByRole("banner")).toBeHidden();
  await expect(page.getByRole("button", { name: "Mais" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Histórico" })).toBeAttached();
  const respond = page.getByRole("button", { name: "Responder: Ativar o efeito do Mago Negro?" });
  await expect(respond).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBe(0);
  await respond.click();
  await expect(dialog.getByRole("button", { name: "Sim" })).toBeInViewport();
  await expectAccessible(page);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("banner")).toBeHidden();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Sim" }).click();
  await expect.poll(() => sent).toEqual([{ seq: 3, response: { yes: true } }]);
});

test("recarregar no meio de uma pergunta abre a mesma pergunta de novo", async ({ page }) => {
  const sent = await mockPrompt(page, { type: "select_yesno", player: 0, text: "Continuar?" });
  await page.goto("/duelo/5");
  const dialog = page.getByRole("dialog", { name: "Continuar?" });
  await dialog.getByRole("button", { name: "Ver a mesa" }).click();
  await page.reload();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Não" }).click();
  await expect.poll(() => sent).toEqual([{ seq: 3, response: { yes: false } }]);
});

test("a pergunta abre num modal que dá para minimizar e abrir de novo", async ({ page }) => {
  const sent = await mockPrompt(page, {
    type: "select_effectyn",
    player: 0,
    code: 46986414,
    controller: 0,
    location: 4,
    sequence: 0,
    text: "Ativar o efeito do Mago Negro?",
  });
  await page.goto("/duelo/5");
  const dialog = page.getByRole("dialog", { name: "Ativar o efeito do Mago Negro?" });
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByText(
      "Na fase de Batalha, Mago Negro (sua zona de monstro, 1ª da esquerda) pode usar o efeito.",
    ),
  ).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Sim, usar" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Não usar" })).toBeVisible();

  await dialog.getByRole("button", { name: "Ver a mesa" }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "Responder: Ativar o efeito do Mago Negro?" }).click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "Responder: Ativar o efeito do Mago Negro?" }).click();
  await dialog.getByRole("button", { name: "Sim" }).click();
  await expect.poll(() => sent).toEqual([{ seq: 3, response: { yes: true } }]);
});

test("na batalha, o ataque e a troca de fase mandam a escolha certa", async ({ page }) => {
  const battle = {
    type: "select_battlecmd",
    player: 0,
    attackable: [{ code: 89631139, controller: 0, location: 4, sequence: 0 }],
    activatable: [],
    to_m2: true,
    to_ep: true,
  };
  const attack = await mockPrompt(page, battle);
  await page.goto("/duelo/5");
  await expect(page.getByRole("button", { name: "Ir para a Principal 2" })).toBeInViewport();
  await expect(page.getByRole("button", { name: "Encerrar o turno" })).toBeInViewport();
  await page.getByRole("button", { name: "Todas as ações" }).click();
  const all = page.getByRole("dialog", { name: "Batalha: o que fazer?" });
  await expectAccessible(page);
  await all.getByRole("button", { name: /^Atacar com / }).click();
  await expect.poll(() => attack).toEqual([{ seq: 3, response: { command: "attack", index: 0 } }]);

  const phase = await mockPrompt(page, battle);
  await page.goto("/duelo/5");
  await page.getByRole("button", { name: "Ir para a Principal 2" }).click();
  await expect.poll(() => phase).toEqual([{ seq: 3, response: { command: "main2" } }]);
  await expect(page.getByText("Nenhum monstro seu pode atacar agora.")).toHaveCount(0);

  await mockPrompt(page, { ...battle, attackable: [] });
  await page.goto("/duelo/5");
  await expect(page.getByText("Nenhum monstro seu pode atacar agora.")).toBeVisible();
});

test("ao escolher o alvo do ataque, a lista mostra o resultado de cada combate (GXP-287)", async ({
  page,
}) => {
  const battle = {
    type: "select_battlecmd",
    player: 0,
    attackable: [{ code: 89631139, controller: 0, location: 4, sequence: 0 }],
    activatable: [],
    to_m2: true,
    to_ep: true,
  };
  const target = {
    type: "select_card",
    player: 0,
    min: 1,
    max: 1,
    hint: 549,
    cancelable: true,
    cards: [
      { code: 46986414, controller: 1, location: 4, sequence: 0, position: 1 },
      { code: 0, controller: 1, location: 4, sequence: 1, position: 8 },
    ],
  };
  const sides = STATE.view.sides.map((side) =>
    side.team === 1
      ? {
          ...side,
          monsters: [
            { code: 46986414, face_down: false, defense: false, atk: 2500, def: 2100 },
            { face_down: true, defense: true },
            null,
            null,
            null,
          ],
        }
      : side,
  );
  const state = (seq: number, prompt: unknown) => ({
    ...STATE,
    seq,
    view: { ...STATE.view, turn_team: 0, waiting_for: 0, prompt, sides },
  });
  let current = state(3, battle);
  const sent: unknown[] = [];
  await mockMatch(page);
  await page.route("**/api/matches/5", (route) => route.fulfill({ json: { data: current } }));
  await page.route("**/api/matches/5/responses", (route) => {
    sent.push(route.request().postDataJSON());
    current = state(4, target);
    return route.fulfill({ json: { data: current } });
  });
  await page.goto("/duelo/5");
  await page.getByRole("button", { name: "Todas as ações" }).click();
  await page
    .getByRole("dialog", { name: "Batalha: o que fazer?" })
    .getByRole("button", { name: /^Atacar com / })
    .click();
  await expect.poll(() => sent).toEqual([{ seq: 3, response: { command: "attack", index: 0 } }]);

  const preview = page.getByRole("list", { name: "Prévia do combate" });
  await expect(preview.getByRole("listitem")).toHaveText([
    /Seu 3000 contra ATK 2500: ele é destruído e o oponente perde 500 PV\./,
    /Está virado para baixo: o resultado depende da DEF dele\./,
  ]);
  await expectAccessible(page);

  await page.reload();
  await expect(preview.getByRole("listitem").first()).toContainText(
    "Seu 3000 contra ATK 2500: ele é destruído e o oponente perde 500 PV.",
  );
});

test("escolher a zona de uma carta (select_place) manda a zona certa", async ({ page }) => {
  const sent = await mockPrompt(page, {
    type: "select_place",
    player: 0,
    count: 1,
    flag: 0xffffffff & ~(1 << 2),
  });
  await page.goto("/duelo/5");
  await expect(page.getByRole("dialog", { name: "Escolha a zona" })).toBeVisible();
  await page
    .getByRole("dialog", { name: "Escolha a zona" })
    .getByRole("button", { name: "Sua zona de monstro, 3ª da esquerda" })
    .click();
  await expect.poll(() => sent).toEqual([{ seq: 3, response: { places: [0, 4, 2] } }]);
});

for (const { width, height } of [
  { width: 360, height: 740 },
  { width: 1280, height: 800 },
]) {
  test(`em ${width}px, o meio da mesa resume o último combate com a carta destruída riscada`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const match = await mockMatch(page);
    const attack = {
      id: 8,
      type: "attack",
      attacker: { code: 89631139, controller: 0, location: 4, sequence: 0 },
      target: { code: 46986414, controller: 1, location: 4, sequence: 1 },
    };
    const destroyed = {
      id: 9,
      type: "move",
      code: 46986414,
      reason: 0x1 | 0x20,
      from: { controller: 1, location: 4, sequence: 1 },
      to: { controller: 1, location: 0x10, sequence: 0 },
    };
    const damage = { id: 10, type: "lp", kind: "damage", team: 1, amount: 500 };
    match.set({ ...STATE, view: { ...STATE.view, events: [attack, destroyed, damage] } });
    await page.goto("/duelo/5");

    const note = page.locator(".combat-note");
    await expect(note).toHaveText(
      "Blue-Eyes White Dragon atacou Mago Negro. A carta Mago Negro foi destruída. Syrus perdeu 500 PV.",
    );
    await expect(note.locator("s")).toHaveText("Mago Negro");
    const box = await note.boundingBox();
    expect(box && box.x >= 0 && box.x + box.width <= width).toBe(true);

    match.set({
      ...STATE,
      view: { ...STATE.view, events: [attack, destroyed, damage, { id: 11, type: "phase" }] },
    });
    await page.reload();
    await expect(page.getByRole("list", { name: "Monstros de JadenYuki" })).toBeVisible();
    await expect(note).toHaveCount(0);
  });
}

for (const { width, height } of [
  { width: 360, height: 740 },
  { width: 1280, height: 800 },
]) {
  test(`em ${width}px, as zonas livres acendem na mesa, a sugerida vem marcada e tocar nela manda a zona`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const sent = await mockPrompt(page, {
      type: "select_place",
      player: 0,
      count: 1,
      flag: 0xffffffff & ~(1 << 1) & ~(1 << 3) & ~(1 << 4),
    });
    await page.goto("/duelo/5");
    const dialog = page.getByRole("dialog", { name: "Escolha a zona" });
    await expect(dialog.getByRole("button", { name: /4ª da esquerda/ })).toBeVisible();
    await expect(dialog.getByRole("button", { name: /2ª da esquerda/ })).toContainText("sugerida");
    await dialog.getByRole("button", { name: "Ver a mesa" }).click();

    const monsters = page.getByRole("list", { name: "Monstros de JadenYuki" });
    await expect(monsters.locator("[data-free]")).toHaveCount(3);
    await expect(monsters.locator("[data-suggested]")).toHaveAttribute("data-place", "0-4-1");
    await expect(page.locator(".opponent [data-free]")).toHaveCount(0);
    const suggested = page.getByRole("button", {
      name: "Sua zona de monstro, 2ª da esquerda (sugerida)",
    });
    const zone = await suggested.boundingBox();
    expect(zone?.width).toBeGreaterThan(30);
    expect(zone?.height).toBeGreaterThan(30);
    await page.getByRole("button", { name: "Sua zona de monstro, 5ª da esquerda" }).click();
    await expect.poll(() => sent).toEqual([{ seq: 3, response: { places: [0, 4, 4] } }]);
  });
}

test("escolher duas zonas continua na lista da janela, sem botões na mesa", async ({ page }) => {
  await mockPrompt(page, {
    type: "select_place",
    player: 0,
    count: 2,
    flag: 0xffffffff & ~(1 << 1) & ~(1 << 3),
  });
  await page.goto("/duelo/5");
  await page.getByRole("button", { name: "Ver a mesa" }).click();
  await expect(page.locator(".zone-pick")).toHaveCount(0);
  await expect(page.locator("[data-free]")).toHaveCount(0);
});

for (const { width, height } of [
  { width: 360, height: 740 },
  { width: 1280, height: 800 },
]) {
  test(`em ${width}px, tocar no alvo aceso da mesa marca o alvo e reabre a janela`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const sent = await mockPrompt(page, {
      type: "select_card",
      player: 0,
      min: 1,
      max: 1,
      cards: [
        { code: 89631139, controller: 0, location: 4, sequence: 0 },
        { code: 0, controller: 1, location: 4, sequence: 1 },
      ],
    });
    await page.goto("/duelo/5");
    const dialog = page.locator("dialog.prompt-dialog");
    await dialog.getByRole("button", { name: "Ver a mesa" }).click();
    await expect(dialog).not.toBeVisible();

    await page.locator('[data-place="1-4-1"]').getByRole("button").click();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("radio").nth(1)).toBeChecked();
    await dialog.getByRole("button", { name: "Confirmar" }).click();
    await expect.poll(() => sent).toEqual([{ seq: 3, response: { indexes: [1] } }]);
  });
}

test("nas escolhas de várias cartas, cada toque na mesa soma à escolha", async ({ page }) => {
  const sent = await mockPrompt(page, {
    type: "select_tribute",
    player: 0,
    min: 2,
    max: 2,
    cards: [
      { code: 89631139, controller: 0, location: 4, sequence: 0 },
      { code: 0, controller: 1, location: 4, sequence: 1 },
    ],
  });
  await page.goto("/duelo/5");
  const dialog = page.locator("dialog.prompt-dialog");
  await dialog.getByRole("button", { name: "Ver a mesa" }).click();
  await page.locator('[data-place="0-4-0"]').getByRole("button").click();
  await expect(dialog.getByRole("checkbox").nth(0)).toBeChecked();
  await dialog.getByRole("button", { name: "Ver a mesa" }).click();
  await expect(page.getByRole("button", { name: /, escolhida$/ })).toHaveCount(1);
  await expect(page.locator('[data-place="0-4-0"] .card')).toHaveCSS(
    "outline",
    "rgb(228, 230, 245) solid 3px",
  );
  await page.locator('[data-place="1-4-1"]').getByRole("button").click();
  await expect(dialog.getByRole("checkbox").nth(0)).toBeChecked();
  await expect(dialog.getByRole("checkbox").nth(1)).toBeChecked();
  await dialog.getByRole("button", { name: "Confirmar" }).click();
  await expect.poll(() => sent).toEqual([{ seq: 3, response: { indexes: [0, 1] } }]);
});

for (const { width, height } of [
  { width: 360, height: 740 },
  { width: 1280, height: 800 },
]) {
  test(`em ${width}px, a escolha do Extra mostra os materiais e apaga o que não dá (GXP-323)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const [mine] = STATE.view.sides;
    const sent = await mockPrompt(
      page,
      {
        type: "select_card",
        player: 0,
        min: 1,
        max: 1,
        cards: [
          {
            code: 89631139,
            controller: 0,
            location: 0x40,
            sequence: 0,
            materials: '"Mago Negro" + "Renascer do Monstro"',
          },
        ],
      },
      { status: 200 },
      {
        sides: [
          { ...mine, extra: 2, extra_cards: [{ code: 89631139 }, { code: 46986414 }] },
          STATE.view.sides[1],
        ],
      },
    );
    await page.goto("/duelo/5");
    const dialog = page.locator("dialog.prompt-dialog");
    const grid = dialog.locator(".picks.card-grid");
    await expect(grid.locator("li")).toHaveCount(2);
    await expect(grid.locator("li").first()).toContainText('"Mago Negro" + "Renascer do Monstro"');
    const blocked = grid.locator("li.unavailable");
    await expect(blocked).toContainText("Mago Negro");
    await expect(blocked).toContainText("não dá agora");
    await expect(blocked.getByRole("radio")).toBeDisabled();
    const box = await grid.boundingBox();
    expect(box && box.x >= 0 && box.x + box.width <= width).toBe(true);

    await dialog.getByRole("radio").first().check();
    await dialog.getByRole("button", { name: "Confirmar" }).click();
    await expect.poll(() => sent).toEqual([{ seq: 3, response: { indexes: [0] } }]);
  });
}

test("a ordem dos efeitos na corrente (sort_chain) manda a ordem tocada", async ({ page }) => {
  const sent = await mockPrompt(page, {
    type: "sort_chain",
    player: 0,
    cards: [
      { code: 83764718, controller: 0, location: 8, sequence: 0 },
      { code: 46986414, controller: 0, location: 2, sequence: 0 },
    ],
  });
  await page.goto("/duelo/5");
  const dialog = page.getByRole("dialog", { name: "Ordem dos efeitos na corrente" });
  await expect(dialog).toContainText("Toque nos efeitos na ordem em que entram na corrente.");
  await dialog.getByRole("button", { name: /Mago Negro/ }).click();
  await dialog.getByRole("button", { name: /Renascer do Monstro/ }).click();
  await dialog.getByRole("button", { name: "Confirmar" }).click();
  await expect.poll(() => sent).toEqual([{ seq: 3, response: { order: [1, 0] } }]);
});

const OWN = (code: number, location: number, sequence = 0) => ({
  code,
  controller: 0,
  location,
  sequence,
});

const EVERY_PROMPT: [string, Record<string, unknown>][] = [
  ["Ativar um efeito agora?", { type: "select_chain", player: 0, chains: [OWN(83764718, 8)] }],
  [
    "Ativar o efeito de Mago Negro (sua zona de monstro, 1ª da esquerda)?",
    { type: "select_effectyn", player: 0, ...OWN(46986414, 4) },
  ],
  ["Atacar diretamente?", { type: "select_yesno", player: 0, description: 31 }],
  ["Escolha uma opção", { type: "select_option", player: 0, options: [1213, 1214] }],
  ["Em que posição?", { type: "select_position", player: 0, code: 46986414, positions: 5 }],
  [
    "Escolha a carta para destruir",
    { type: "select_card", player: 0, hint: 502, min: 1, max: 1, cards: [OWN(46986414, 2)] },
  ],
  [
    "Escolha a carta para oferecer como Tributo",
    { type: "select_tribute", player: 0, hint: 500, min: 1, max: 1, cards: [OWN(89631139, 4)] },
  ],
  [
    "Escolha as Matérias de Sincro",
    {
      type: "select_sum",
      player: 0,
      hint: 512,
      select_max: false,
      acc: 8,
      min: 0,
      max: 0,
      must: [],
      cards: [
        { ...OWN(89631139, 4), sum: 4 },
        { ...OWN(46986414, 4, 1), sum: 4 },
      ],
    },
  ],
  [
    "Escolha a carta para banir",
    {
      type: "select_unselect_card",
      player: 0,
      hint: 503,
      finishable: true,
      cancelable: false,
      min: 1,
      max: 1,
      selectable: [OWN(89631139, 4)],
      unselectable: [],
    },
  ],
  ["Ordene as cartas", { type: "sort_card", player: 0, cards: [OWN(46986414, 1)] }],
  ["Ordem dos efeitos na corrente", { type: "sort_chain", player: 0, cards: [OWN(46986414, 2)] }],
  ["Escolha a zona", { type: "select_place", player: 0, count: 1, flag: 0xffffffff & ~(1 << 2) }],
  [
    "Escolha a zona",
    { type: "select_disfield", player: 0, count: 1, flag: 0xffffffff & ~(1 << 2) },
  ],
  [
    "Tire 1 marcadores",
    {
      type: "select_counter",
      player: 0,
      counter_type: 1,
      count: 1,
      cards: [{ ...OWN(46986414, 4), counters: 1 }],
    },
  ],
  ["Declare um Tipo", { type: "announce_race", player: 0, count: 1, available: 0x1 }],
  ["Declare um Atributo", { type: "announce_attrib", player: 0, count: 1, available: 0x7f }],
  ["Declare o nome de uma carta", { type: "announce_card", player: 0, opcodes: [] }],
  ["Declare um número", { type: "announce_number", player: 0, numbers: [1, 2, 3] }],
  ["Pedra, papel e tesoura", { type: "rock_paper_scissors", player: 0 }],
];

for (const [title, prompt] of EVERY_PROMPT) {
  test(`a pergunta ${prompt.type} tem a dica do jogo no título, minimiza para ver a mesa e abre de novo`, async ({
    page,
  }) => {
    await mockPrompt(page, prompt);
    await page.goto("/duelo/5");
    const dialog = page.getByRole("dialog", { name: title, exact: true });
    await expect(dialog).toBeVisible();
    await expectAccessible(page, "dialog[open]");
    await dialog.getByRole("button", { name: "Ver a mesa" }).click();
    await expect(dialog).toBeHidden();
    await page.getByRole("button", { name: `Responder: ${title}` }).click();
    await expect(dialog).toBeVisible();
  });
}

test("a ficha que o catálogo não tem mostra o texto nas ações e na pergunta, sem carregar para sempre (report 8)", async ({
  page,
}) => {
  const token = {
    code: 68815402,
    name: "Wild Fire Token",
    card_type: "Monster",
    attribute: "FIRE",
    race: "Pyro",
    monster_types: ["Token"],
    level: 3,
    atk: 1000,
    def: 1000,
    text: 'Special Summoned with the effect of "Wild Fire".',
    name_pt: "Ficha de Fogo Selvagem",
    text_pt: 'Invocada por Invocação-Especial pelo efeito de "Fogo Selvagem".',
    text_pt_unofficial: true,
  };
  const mine = STATE.view.sides[0];
  const view = {
    sides: [
      {
        ...mine,
        monsters: [
          { code: token.code, atk: 1000, def: 1000, face_down: false },
          null,
          null,
          null,
          null,
        ],
      },
      STATE.view.sides[1],
    ],
    cards: { [token.code]: token },
  };
  await mockPrompt(
    page,
    { ...IDLE, repositionable: [{ code: token.code, controller: 0, location: 4, sequence: 0 }] },
    undefined,
    view,
  );
  await page.goto("/duelo/5");
  await page.getByRole("button", { name: /^Ficha de Fogo Selvagem/ }).click();
  const actions = page.getByRole("dialog", { name: "Ficha de Fogo Selvagem" });
  await expect(actions.getByText(/pelo efeito de "Fogo Selvagem"/)).toBeVisible();
  await expect(actions.getByText("Carregando o texto…")).toBeHidden();

  await mockPrompt(
    page,
    { type: "select_position", player: 0, code: token.code, positions: 5 },
    undefined,
    {
      cards: { [token.code]: token },
    },
  );
  await page.goto("/duelo/5");
  await expect(page.getByRole("dialog").getByText(/pelo efeito de "Fogo Selvagem"/)).toBeVisible();
  await expect(page.getByText("Carregando o texto…")).toBeHidden();
});

test("a pergunta sobre uma carta já mostra o texto dela, e ordenar mostra a carta tocada", async ({
  page,
}) => {
  await mockPrompt(page, { type: "select_effectyn", player: 0, ...OWN(46986414, 4) });
  await page.goto("/duelo/5");
  await expect(page.getByRole("dialog").getByText("O mago supremo.")).toBeVisible();

  await mockPrompt(page, { type: "select_position", player: 0, code: 89631139, positions: 5 });
  await page.goto("/duelo/5");
  await expect(page.getByRole("dialog").getByText("Um dragão lendário.")).toBeVisible();

  await mockPrompt(page, {
    type: "sort_card",
    player: 0,
    cards: [OWN(46986414, 1), OWN(83764718, 1, 1)],
  });
  await page.goto("/duelo/5");
  const dialog = page.getByRole("dialog", { name: "Ordene as cartas" });
  await dialog.getByRole("button", { name: "Renascer do Monstro (deck)" }).click();
  await expect(dialog.getByText("Escolha 1 monstro em qualquer Cemitério.")).toBeVisible();
});

test("com a rede caindo, a mesa continua, avisa e volta sozinha; a resposta vai quando volta", async ({
  page,
}) => {
  const sent = await mockPrompt(page, { type: "select_yesno", player: 0, text: "Continuar?" });
  await page.goto("/duelo/5");
  const dialog = page.getByRole("dialog", { name: "Continuar?" });
  await expect(dialog).toBeVisible();

  const offline = (route: Route) => route.abort("internetdisconnected");
  await page.route("**/api/matches/5", offline);
  await page.route("**/api/matches/5/responses", offline);
  const notice = page.getByRole("alert").filter({
    hasText: "Sem conexão com a mesa. Ela se atualiza sozinha quando a conexão voltar.",
  });
  await expect(notice).toBeVisible({ timeout: 6000 });
  await expect(page.getByRole("region", { name: "Lado de Syrus" })).toBeAttached();
  const board = page.locator(".board");
  await expect(board).toHaveClass(/offline/);
  await expect(board).toHaveAttribute("inert");
  await dialog.getByRole("button", { name: "Sim" }).click();
  await expect(dialog.getByRole("alert")).toHaveText(
    "Sem conexão com o servidor. Confira a internet e tente de novo.",
  );

  await page.unroute("**/api/matches/5", offline);
  await page.unroute("**/api/matches/5/responses", offline);
  await expect(notice).toBeHidden({ timeout: 6000 });
  await expect(board).not.toHaveClass(/offline/);
  await expect(board).not.toHaveAttribute("inert");
  await dialog.getByRole("button", { name: "Sim" }).click();
  await expect.poll(() => sent).toEqual([{ seq: 3, response: { yes: true } }]);
});

test("sem a mesa e sem rede, a tela diz que não carregou e tenta de novo", async ({ page }) => {
  await mockMatch(page);
  let online = false;
  await page.route("**/api/matches/5", (route) =>
    online ? route.fallback() : route.abort("internetdisconnected"),
  );
  await page.goto("/duelo/5");
  await expect(page.getByRole("alert")).toHaveText(
    "Não deu para carregar a mesa. Sem conexão com o servidor. Confira a internet e tente de novo.Tentar de novo",
  );
  online = true;
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page.getByRole("region", { name: "Lado de Syrus" })).toBeVisible();
});

test("toque duplo rápido manda uma resposta só, sem aviso de jogada recusada", async ({ page }) => {
  const sent: unknown[] = [];
  const asking = (seq: number, text: string) => ({
    ...STATE,
    seq,
    view: {
      ...STATE.view,
      turn_team: 0,
      waiting_for: 0,
      prompt: { type: "select_yesno", player: 0, text },
    },
  });
  await mockMatch(page);
  let current = asking(3, "Continuar?");
  await page.route("**/api/matches/5", (route) => route.fulfill({ json: { data: current } }));
  await page.route("**/api/matches/5/responses", (route) => {
    const body = route.request().postDataJSON();
    sent.push(body);
    if (body.seq !== current.seq) {
      return route.fulfill(apiError(409, "Essa jogada não vale agora."));
    }
    current = asking(4, "Atacar diretamente?");
    return route.fulfill({ json: { data: current } });
  });
  await page.goto("/duelo/5");

  await page
    .getByRole("dialog", { name: "Continuar?" })
    .getByRole("button", { name: "Sim" })
    .dblclick();
  const next = page.getByRole("dialog", { name: "Atacar diretamente?" });
  await expect(next).toBeVisible();
  await page.waitForTimeout(500);
  expect(sent).toEqual([{ seq: 3, response: { yes: true } }]);
  await expect(next.getByRole("alert")).toHaveCount(0);
});

test("com a mesa em duas abas, a resposta da aba atrasada avisa e mostra a mesa nova", async ({
  page,
}) => {
  const asking = (seq: number, text: string) => ({
    ...STATE,
    seq,
    view: {
      ...STATE.view,
      turn_team: 0,
      waiting_for: 0,
      prompt: { type: "select_yesno", player: 0, text },
    },
  });
  let current = asking(3, "Continuar?");
  const other = await page.context().newPage();
  for (const tab of [page, other]) {
    if (tab === other) await mockSession(other, { loggedIn: true });
    await mockMatch(tab);
    await tab.route("**/api/matches/5", (route) => route.fulfill({ json: { data: current } }));
    await tab.route("**/api/matches/5/responses", (route) => {
      if (route.request().postDataJSON().seq !== current.seq) {
        return route.fulfill(apiError(409, "A mesa mudou: confira e jogue de novo."));
      }
      current = asking(4, "Atacar diretamente?");
      return route.fulfill({ json: { data: current } });
    });
  }
  await other.clock.install();
  await page.goto("/duelo/5");
  await other.goto("/duelo/5");
  await expect(other.getByRole("dialog", { name: "Continuar?" })).toBeVisible();

  await page
    .getByRole("dialog", { name: "Continuar?" })
    .getByRole("button", { name: "Sim" })
    .click();
  await expect(page.getByRole("dialog", { name: "Atacar diretamente?" })).toBeVisible();

  await other
    .getByRole("dialog", { name: "Continuar?" })
    .getByRole("button", { name: "Não" })
    .click();
  const fresh = other.getByRole("dialog", { name: "Atacar diretamente?" });
  await expect(fresh).toBeVisible();
  await expect(fresh.getByRole("alert")).toHaveText("A mesa mudou: confira e jogue de novo.");
  await other.close();
});

test("jogada que o servidor recusa mostra o aviso", async ({ page }) => {
  await mockPrompt(page, IDLE, { status: 422 });
  await page.goto("/duelo/5");
  await page.getByRole("button", { name: "Encerrar o turno" }).click();

  await expect(page.getByRole("alert")).toHaveText("Essa jogada não vale agora.");
});

test("a pergunta de corrente diz o que abriu a janela e a carta que responde brilha", async ({
  page,
}) => {
  const summon = { id: 50, type: "summon", kind: "normal", code: 46986414 };
  await mockPrompt(
    page,
    {
      type: "select_chain",
      player: 0,
      forced: false,
      spe_count: 1,
      hint_timing: 0x40,
      chains: [{ code: 83764718, controller: 0, location: 8, sequence: 0, description: 1 }],
    },
    { status: 200 },
    { events: [{ ...summon, controller: 1, location: 4, sequence: 2, position: 1 }] },
  );
  await page.goto("/duelo/5");

  const dialog = page.getByRole("dialog", { name: "Ativar um efeito agora?" });
  await expect(dialog.getByText("Syrus invocou Mago Negro.")).toBeVisible();
  await expect(page.locator("[data-actionable]")).toHaveCount(1);
});

test("depois de um efeito resolvido, ativar outro não diz encadear; com a corrente aberta, diz (reports 13 e 14)", async ({
  page,
}) => {
  const window = {
    type: "select_chain",
    player: 0,
    forced: false,
    spe_count: 1,
    hint_timing: 0x8000,
    chains: [{ code: 83764718, controller: 0, location: 4, sequence: 0, description: 1 }],
  };
  const activate = await mockPrompt(page, window);
  await page.goto("/duelo/5");
  const dialog = page.getByRole("dialog", { name: "Ativar um efeito agora?" });
  await expect(dialog.getByRole("button", { name: /^Encadear/ })).toHaveCount(0);
  await dialog.getByRole("button", { name: /^Ativar / }).click();
  await expect.poll(() => activate).toEqual([{ seq: 3, response: { index: 0 } }]);

  const link = { code: 46986414, controller: 1, location: 4, sequence: 0, position: 1, link: 1 };
  const chained = await mockPrompt(page, window, { status: 200 }, { chain: [link] });
  await page.goto("/duelo/5");
  const chainDialog = page.getByRole("dialog", { name: "Encadear?" });
  await chainDialog.getByRole("button", { name: "Não encadear" }).click();
  await expect.poll(() => chained).toEqual([{ seq: 3, response: { index: -1 } }]);
});

test("efeitos obrigatórios juntos perguntam só a ordem, sem oferecer encadear", async ({
  page,
}) => {
  const order = await mockPrompt(page, {
    type: "select_chain",
    player: 0,
    forced: true,
    spe_count: 1,
    chains: [
      { code: 83764718, controller: 0, location: 8, sequence: 0, description: 1, text: null },
      { code: 46986414, controller: 1, location: 4, sequence: 0, description: 2, text: null },
    ],
  });
  await page.goto("/duelo/5");
  const dialog = page.getByRole("dialog", { name: "Qual efeito obrigatório resolve primeiro?" });
  await expect(dialog.getByRole("button", { name: /^Encadear/ })).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: "Não encadear" })).toHaveCount(0);
  await dialog.getByRole("button", { name: /^Resolver Mago Negro/ }).click();
  await expect.poll(() => order).toEqual([{ seq: 3, response: { index: 1 } }]);
});

test("cadeia, sim ou não e posição mandam a escolha certa", async ({ page }) => {
  const chain = await mockPrompt(page, {
    type: "select_chain",
    player: 0,
    forced: false,
    chains: [
      { code: 83764718, controller: 0, location: 8, sequence: 0, description: 1, text: null },
    ],
  });
  await page.goto("/duelo/5");
  await page.getByRole("button", { name: "Não ativar" }).click();
  await expect.poll(() => chain).toEqual([{ seq: 3, response: { index: -1 } }]);

  const yesNo = await mockPrompt(page, {
    type: "select_yesno",
    player: 0,
    description: 9,
    text: "Usar o Saque do Destino?",
  });
  await page.goto("/duelo/5");
  await page
    .getByRole("dialog", { name: "Usar o Saque do Destino?" })
    .getByRole("button", { name: "Sim" })
    .click();
  await expect.poll(() => yesNo).toEqual([{ seq: 3, response: { yes: true } }]);

  const direct = await mockPrompt(page, { type: "select_yesno", player: 0, description: 31 });
  await page.goto("/duelo/5");
  await page
    .getByRole("dialog", { name: "Atacar diretamente?" })
    .getByRole("button", { name: "Não" })
    .click();
  await expect.poll(() => direct).toEqual([{ seq: 3, response: { yes: false } }]);

  const option = await mockPrompt(page, {
    type: "select_option",
    player: 0,
    options: [1213, 1214],
    options_text: [null, null],
  });
  await page.goto("/duelo/5");
  await expect(page.getByRole("button", { name: "Opção 1" })).toHaveCount(0);
  await page.getByRole("button", { name: "Não" }).click();
  await expect.poll(() => option).toEqual([{ seq: 3, response: { index: 1 } }]);

  const position = await mockPrompt(page, {
    type: "select_position",
    player: 0,
    code: 46986414,
    positions: 0x1 | 0x8,
  });
  await page.goto("/duelo/5");
  await expect(page.getByRole("button", { name: "Ataque, com a face para baixo" })).toHaveCount(0);
  const attack = page.getByRole("button", { name: "Ataque, com a face para cima" });
  await expect(attack.locator(".position-card:not(.defense) img")).toBeVisible();
  const defense = page.getByRole("button", { name: "Defesa, com a face para baixo" });
  await expect(defense.locator(".position-card.defense .position-back")).toBeVisible();
  await defense.click();
  await expect.poll(() => position).toEqual([{ seq: 3, response: { position: 8 } }]);
});

for (const [label, width] of [
  ["no celular de 320 px", 320],
  ["no computador", 1280],
] as const) {
  test(`${label}, as cartas da escolha vêm numa grade com a imagem grande e o nome embaixo`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    const sent = await mockPrompt(page, {
      type: "select_card",
      player: 0,
      hint: 502,
      min: 1,
      max: 2,
      cards: [OWN(46986414, 2), OWN(89631139, 4), OWN(83764718, 8), OWN(46986414, 16)],
    });
    await page.goto("/duelo/5");
    const items = page.locator(".picks.card-grid li");
    await expect(items).toHaveCount(4);
    await expect(async () => {
      const first = await items.nth(0).boundingBox();
      const second = await items.nth(1).boundingBox();
      expect(first && second && Math.abs(first.y - second.y) < 2).toBe(true);
      expect(second && second.x + second.width <= width).toBe(true);
    }).toPass();
    const image = await items.nth(0).locator(".pick-thumb").boundingBox();
    expect(image && image.width >= 60).toBe(true);
    const name = await items
      .nth(0)
      .getByText(/^Mago Negro/)
      .boundingBox();
    expect(image && name && name.y > image.y + image.height - 1).toBe(true);

    const card = page.getByRole("checkbox", { name: /^Blue-Eyes White Dragon/ });
    await card.check();
    await expect(card.locator("xpath=..")).toHaveCSS("border-top-width", "2px");
    await page.getByRole("button", { name: "Confirmar" }).click();
    await expect.poll(() => sent).toEqual([{ seq: 3, response: { indexes: [1] } }]);
  });
}

test("no celular, as posições vêm em dois cartões grandes lado a lado, dentro da janela", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await mockPrompt(page, {
    type: "select_position",
    player: 0,
    code: 46986414,
    positions: 0x1 | 0x4,
  });
  await page.goto("/duelo/5");
  const dialog = page.getByRole("dialog", { name: "Em que posição?" });
  const choices = dialog.locator(".position-choice");
  await expect(choices).toHaveCount(2);
  const [left, right] = await Promise.all([
    choices.nth(0).boundingBox(),
    choices.nth(1).boundingBox(),
  ]);
  expect(left && right && Math.abs(left.y - right.y) < 2).toBe(true);
  expect(left && left.height >= 44 && left.x >= 0).toBe(true);
  expect(right && right.x + right.width <= 360).toBe(true);
  await expect(choices.nth(1).locator(".position-card.defense img")).toBeVisible();
});

test("escolher cartas: tocar mostra a carta e só o Confirmar responde", async ({ page }) => {
  const search = await mockPrompt(page, {
    type: "select_card",
    player: 0,
    cancelable: true,
    min: 1,
    max: 1,
    hint: 506,
    cards: [
      { code: 89631139, controller: 0, location: 1, sequence: 7 },
      { code: 46986414, controller: 0, location: 1, sequence: 3 },
    ],
  });
  await page.goto("/duelo/5");
  const pick = page.getByRole("dialog", { name: "Escolha a carta para adicionar à mão" });
  await expect(pick.getByRole("button", { name: "Confirmar" })).toBeDisabled();
  await pick.getByRole("radio", { name: "Mago Negro (deck)" }).check();
  await expect(page.getByText("O mago supremo.")).toBeVisible();
  await pick.getByRole("radio", { name: "Blue-Eyes White Dragon (deck)" }).check();
  await expect(pick.getByRole("radio", { name: "Mago Negro (deck)" })).not.toBeChecked();
  await pick.getByRole("radio", { name: "Mago Negro (deck)" }).check();
  expect(search).toEqual([]);
  await pick.getByRole("button", { name: "Confirmar" }).click();
  await expect.poll(() => search).toEqual([{ seq: 3, response: { indexes: [1] } }]);

  const target = await mockPrompt(page, {
    type: "select_card",
    player: 0,
    cancelable: true,
    min: 1,
    max: 1,
    hint: 549,
    cards: [{ code: 89631139, controller: 1, location: 4, sequence: 0 }],
  });
  await page.goto("/duelo/5");
  const attack = page.getByRole("dialog", { name: "Escolha o alvo do ataque" });
  await expect(attack.getByRole("button", { name: "Cancelar" })).toBeVisible();
  await attack
    .getByRole("radio", {
      name: "Blue-Eyes White Dragon (zona de monstro do oponente, 5ª da esquerda)",
    })
    .check();
  await attack.getByRole("button", { name: "Confirmar" }).click();
  await expect.poll(() => target).toEqual([{ seq: 3, response: { indexes: [0] } }]);

  const destroy = await mockPrompt(page, {
    type: "select_card",
    player: 0,
    cancelable: false,
    min: 2,
    max: 2,
    hint: 502,
    cards: [
      { code: 46986414, controller: 0, location: 2, sequence: 0 },
      { code: 83764718, controller: 0, location: 16, sequence: 0 },
    ],
  });
  await page.goto("/duelo/5");
  const panel = page.getByRole("dialog", { name: "Escolha a carta para destruir" });
  const confirm = panel.getByRole("button", { name: "Confirmar" });
  await panel.getByRole("checkbox", { name: "Mago Negro (mão)" }).check();
  await expect(confirm).toBeDisabled();
  await panel.getByRole("checkbox", { name: "Renascer do Monstro (cemitério)" }).check();
  await expect(panel.getByText("Escolhidas: 2 de 2")).toBeVisible();
  await expectAccessible(page);
  await confirm.click();
  await expect.poll(() => destroy).toEqual([{ seq: 3, response: { indexes: [0, 1] } }]);
});

test("tributo e soma mandam a escolha certa", async ({ page }) => {
  const field = (code: number, sequence: number, extra = {}) => ({
    code,
    controller: 0,
    location: 4,
    sequence,
    ...extra,
  });
  const tribute = await mockPrompt(page, {
    type: "select_tribute",
    player: 0,
    cancelable: true,
    min: 2,
    max: 2,
    hint: 500,
    cards: [field(89631139, 0, { release_param: 1 }), field(46986414, 1, { release_param: 1 })],
  });
  await page.goto("/duelo/5");
  await page
    .getByRole("checkbox", { name: "Blue-Eyes White Dragon (sua zona de monstro, 1ª da esquerda)" })
    .check();
  await expect(page.getByText("Tributos: 1 de 2")).toBeVisible();
  await expect(page.getByRole("button", { name: "Confirmar" })).toContainText("falta 1 tributo");
  await expect(page.locator(".sum-bar")).toHaveAttribute("value", "1");
  await page
    .getByRole("checkbox", { name: "Mago Negro (sua zona de monstro, 2ª da esquerda)" })
    .check();
  await page.getByRole("button", { name: "Confirmar" }).click();
  await expect.poll(() => tribute).toEqual([{ seq: 3, response: { indexes: [0, 1] } }]);

  const sum = await mockPrompt(page, {
    type: "select_sum",
    player: 0,
    select_max: false,
    acc: 8,
    min: 0,
    max: 0,
    must: [],
    cards: [field(89631139, 0, { sum: 4 }), field(46986414, 1, { sum: 4 })],
  });
  await page.goto("/duelo/5");
  await page
    .getByRole("checkbox", { name: "Blue-Eyes White Dragon (sua zona de monstro, 1ª da esquerda)" })
    .check();
  await expect(page.getByText("Total: 4 de pelo menos 8")).toBeVisible();
  await expect(page.getByRole("button", { name: "Confirmar" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Confirmar" })).toContainText("faltam 4 níveis");
  await expect(page.locator(".picks .pick-detail")).toHaveText(["Nível 4", "Nível 4"]);
  await expect(page.locator(".sum-bar")).toHaveAttribute("max", "8");
  await page
    .getByRole("checkbox", { name: "Mago Negro (sua zona de monstro, 2ª da esquerda)" })
    .check();
  await page.getByRole("button", { name: "Confirmar" }).click();
  await expect.poll(() => sum).toEqual([{ seq: 3, response: { indexes: [0, 1] } }]);
});

test("uma carta por vez e a ordem mandam a escolha certa", async ({ page }) => {
  const field = (code: number, sequence: number) => ({
    code,
    controller: 0,
    location: 4,
    sequence,
  });
  const unselect = await mockPrompt(page, {
    type: "select_unselect_card",
    player: 0,
    finishable: true,
    cancelable: false,
    min: 1,
    max: 2,
    selectable: [field(89631139, 0)],
    unselectable: [field(46986414, 1)],
  });
  await page.goto("/duelo/5");
  await expect(page.getByRole("button", { name: "Concluir" })).toBeVisible();
  await page
    .getByRole("radio", { name: "Mago Negro (sua zona de monstro, 2ª da esquerda)" })
    .check();
  await page.getByRole("button", { name: "Tirar" }).click();
  await expect.poll(() => unselect).toEqual([{ seq: 3, response: { index: 1 } }]);

  const deckTop = [
    { code: 46986414, controller: 0, location: 1, sequence: 0 },
    { code: 83764718, controller: 0, location: 1, sequence: 1 },
  ];
  const sort = await mockPrompt(page, { type: "sort_card", player: 0, cards: deckTop });
  await page.goto("/duelo/5");
  await page.getByRole("button", { name: "Renascer do Monstro (deck)" }).click();
  await page.getByRole("button", { name: "Mago Negro (deck)" }).click();
  await page.getByRole("button", { name: "Confirmar" }).click();
  await expect.poll(() => sort).toEqual([{ seq: 3, response: { order: [1, 0] } }]);

  const keep = await mockPrompt(page, { type: "sort_card", player: 0, cards: deckTop });
  await page.goto("/duelo/5");
  await page.getByRole("button", { name: "Deixar como está" }).click();
  await expect.poll(() => keep).toEqual([{ seq: 3, response: {} }]);
});

test("zona, marcadores, número e pedra, papel e tesoura mandam a escolha certa", async ({
  page,
}) => {
  const zone = await mockPrompt(page, {
    type: "select_disfield",
    player: 0,
    count: 1,
    flag: 0xffffffff & ~(1 << 2) & ~(1 << 29),
  });
  await page.goto("/duelo/5");
  const zones = page.getByRole("dialog", { name: "Escolha a zona" });
  await expect(
    zones.getByRole("button", { name: "Sua zona de monstro, 3ª da esquerda" }),
  ).toBeVisible();
  await zones.getByRole("button", { name: "Zona de campo do oponente" }).click();
  await expect.poll(() => zone).toEqual([{ seq: 3, response: { places: [1, 8, 5] } }]);

  const counters = await mockPrompt(page, {
    type: "select_counter",
    player: 0,
    counter_type: 1,
    count: 2,
    cards: [
      { code: 46986414, controller: 0, location: 4, sequence: 0, counters: 2 },
      { code: 83764718, controller: 0, location: 8, sequence: 0, counters: 1 },
    ],
  });
  await page.goto("/duelo/5");
  const panel = page.getByRole("dialog", { name: "Tire 2 marcadores" });
  await panel
    .getByRole("spinbutton", { name: "Mago Negro (sua zona de monstro, 1ª da esquerda), com 2" })
    .fill("1");
  await expect(panel.getByRole("button", { name: "Confirmar" })).toBeDisabled();
  await panel
    .getByRole("spinbutton", {
      name: "Renascer do Monstro (sua zona de magia e armadilha, 1ª da esquerda), com 1",
    })
    .fill("1");
  await expect(panel.getByText("Marcadores: 2 de 2")).toBeVisible();
  await expectAccessible(page);
  await panel.getByRole("button", { name: "Confirmar" }).click();
  await expect.poll(() => counters).toEqual([{ seq: 3, response: { counts: [1, 1] } }]);

  const number = await mockPrompt(page, { type: "announce_number", player: 0, options: [1, 2, 3] });
  await page.goto("/duelo/5");
  await page.getByRole("button", { name: "3", exact: true }).click();
  await expect.poll(() => number).toEqual([{ seq: 3, response: { index: 2 } }]);

  const hand = await mockPrompt(page, { type: "rock_paper_scissors", player: 0 });
  await page.goto("/duelo/5");
  await expect(page.locator(".rps-versus")).toContainText("Você");
  await expect(page.locator(".rps-versus")).toContainText("Syrus");
  await page.getByRole("button", { name: "Papel", exact: true }).click();
  await expect.poll(() => hand).toEqual([{ seq: 3, response: { hand: 3 } }]);
});

test("no celular, pedra, papel e tesoura mostram os dois medalhões e três mãos grandes lado a lado", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await mockPrompt(page, { type: "rock_paper_scissors", player: 0 });
  await page.goto("/duelo/5");
  const dialog = page.getByRole("dialog", { name: "Pedra, papel e tesoura" });
  await expect(dialog.locator(".rps-versus .side-portrait")).toHaveCount(2);
  const hands = ["Pedra", "Papel", "Tesoura"].map((name) =>
    dialog.getByRole("button", { name, exact: true }),
  );
  const boxes = await Promise.all(hands.map((button) => button.boundingBox()));
  for (const box of boxes)
    expect(box && box.height >= 44 && box.x >= 0 && box.x + box.width <= 360).toBe(true);
  expect(boxes.every((box) => box && Math.abs(box.y - (boxes[0]?.y ?? 0)) < 2)).toBe(true);
});

test("tipo, atributo e nome de carta mandam a escolha certa", async ({ page }) => {
  const race = await mockPrompt(page, {
    type: "announce_race",
    player: 0,
    count: 1,
    available: 0x1 | 0x2000,
  });
  await page.goto("/duelo/5");
  await expect(page.getByRole("button", { name: "Guerreiro" })).toBeVisible();
  await page.getByRole("button", { name: "Dragão" }).click();
  await expect.poll(() => race).toEqual([{ seq: 3, response: { mask: 0x2000 } }]);

  const attributes = await mockPrompt(page, {
    type: "announce_attrib",
    player: 0,
    count: 2,
    available: 0x1 | 0x10 | 0x20,
  });
  await page.goto("/duelo/5");
  await page.getByRole("checkbox", { name: "TREVAS" }).check();
  await expect(page.getByRole("button", { name: "Confirmar" })).toBeDisabled();
  await page.getByRole("checkbox", { name: "LUZ" }).check();
  await page.getByRole("button", { name: "Confirmar" }).click();
  await expect.poll(() => attributes).toEqual([{ seq: 3, response: { mask: 0x30 } }]);

  const name = await mockPrompt(page, {
    type: "announce_card",
    player: 0,
    opcodes: [],
    hint: 564,
  });
  await page.goto("/duelo/5");
  const panel = page.getByRole("dialog", { name: "Declare o nome de uma carta" });
  await panel.getByLabel("Nome da carta").fill("zzz");
  await expect(panel.getByText("Nenhuma carta com esse nome.")).toBeVisible();
  await panel.getByLabel("Nome da carta").fill("mago");
  const choice = panel.getByRole("button", { name: "Mago Negro" });
  await expect(choice.locator("mark")).toHaveText("Mago");
  await expect(choice).not.toContainText("já mostrada");
  await choice.click();
  await expect.poll(() => name).toEqual([{ seq: 3, response: { code: 46986414 } }]);
});

test("ao declarar uma carta, a que o oponente já mostrou vem primeiro, marcada", async ({
  page,
}) => {
  const theirs = STATE.view.sides[1];
  const sent = await mockPrompt(
    page,
    { type: "announce_card", player: 0, opcodes: [], hint: 564 },
    { status: 200 },
    { sides: [STATE.view.sides[0], { ...theirs, grave: [{ code: 89631139 }] }] },
  );
  await page.goto("/duelo/5");
  const panel = page.getByRole("dialog", { name: "Declare o nome de uma carta" });
  await panel.getByLabel("Nome da carta").fill("dragon");
  const first = panel.locator(".card-name-results button").first();
  await expect(first).toContainText("Blue-Eyes White Dragon");
  await expect(first).toContainText("já mostrada");
  await expect(first.locator("mark")).toHaveText("Dragon");
  await first.click();
  await expect.poll(() => sent).toEqual([{ seq: 3, response: { code: 89631139 } }]);
});

test("no celular, a vez fica na barra de baixo, fora da mesa, e o replay não se sobrepõe aos botões", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockMatch(page);
  await page.goto("/duelo/5");
  const bar = page.locator(".turn-bar");
  await expect(bar.getByRole("status")).toHaveText("Vez de Syrus");
  const [table, below] = await Promise.all([
    page.locator(".board").boundingBox(),
    bar.boundingBox(),
  ]);
  expect((table?.y ?? 0) + (table?.height ?? 0)).toBeLessThanOrEqual(below?.y ?? 0);
  await expect(page.locator(".board").getByText("Turno 3, vez de Syrus")).toHaveCount(0);

  await page.route("**/api/matches/5/replay*", (route) =>
    route.fulfill({
      json: {
        data: {
          id: 5,
          turn: 1,
          turns: 1,
          you: 0,
          players: STATE.players,
          frames: [{ step: 0, view: { ...STATE.view, prompt: undefined } }],
        },
      },
    }),
  );
  await page.goto("/duelo/5/replay");
  const board = await page.locator(".board").boundingBox();
  const controls = await page.locator(".replay-controls").boundingBox();
  expect(board?.height ?? 0).toBeGreaterThan(300);
  expect((board?.y ?? 0) + (board?.height ?? 0)).toBeLessThanOrEqual(controls?.y ?? 0);
});

async function endTurnAgainstBot(page: Page, after: unknown) {
  const match = await mockMatch(page);
  match.set({ ...AGAINST_BOT, frames: [] });
  await page.route("**/api/matches/5/responses", (route) =>
    route.fulfill({ json: { data: after } }),
  );
  await page.goto("/duelo/5");
  await expect(page.getByRole("region", { name: "Lado de Chumley" })).toBeVisible();
  if (await page.locator(".turn-bar").count()) {
    await page.getByRole("button", { name: "Mais" }).click();
  }
  const endTurn = page.getByRole("button", { name: "Encerrar o turno" });
  await endTurn.waitFor();
  await page.clock.install({ time: new Date("2026-11-28T12:00:00Z") });
  await page.clock.pauseAt(new Date("2026-11-28T12:00:01Z"));
  await Promise.all([page.waitForResponse("**/api/matches/5/responses"), endTurn.click()]);
  await expect
    .poll(async () => {
      await page.clock.runFor(1);
      return page.getByText("Esperando Chumley…").count();
    })
    .toBe(1);
}
const BLUE_EYES = { code: 89631139, face_down: false, defense: false, atk: 3000, def: 2500 };
const SUMMON = {
  id: 20,
  type: "summon",
  kind: "normal",
  code: 89631139,
  controller: 1,
  location: 4,
  sequence: 1,
  position: 1,
};
const DAMAGE = { id: 21, type: "lp", kind: "damage", team: 0, amount: 1000 };
const MY_TURN = { id: 22, type: "turn", team: 0 };
const [MINE, THEIRS] = STATE.view.sides;
const SUMMONED = { ...THEIRS, monsters: [null, BLUE_EYES, null, null, null] };
const BOT_FRAMES = [
  {
    step: 4,
    view: {
      ...STATE.view,
      phase: "main1",
      waiting_for: undefined,
      sides: [MINE, SUMMONED],
      events: [SUMMON],
    },
  },
  {
    step: 6,
    view: {
      ...STATE.view,
      waiting_for: undefined,
      sides: [{ ...MINE, lp: 5500 }, SUMMONED],
      events: [DAMAGE],
    },
  },
];
const AGAINST_BOT = {
  ...STATE,
  character: "chumley",
  players: [
    { team: 0, nickname: "JadenYuki" },
    { team: 1, nickname: "Chumley" },
  ],
  frames: BOT_FRAMES,
  view: {
    ...STATE.view,
    turn: 4,
    turn_team: 0,
    phase: "main1",
    waiting_for: 0,
    sides: [{ ...MINE, lp: 5500 }, SUMMONED],
    events: [SUMMON, DAMAGE, MY_TURN],
    prompt: IDLE,
  },
};

test("contra o computador, a jogada dele aparece um passo por vez, e a sua pergunta só no fim", async ({
  page,
}) => {
  await endTurnAgainstBot(page, AGAINST_BOT);

  const history = page.getByRole("region", { name: "Histórico" }).getByRole("listitem");
  await expect(history).toHaveText(["Chumley invocou Blue-Eyes White Dragon."]);
  await expect(page.getByText("Esperando Chumley…")).toBeVisible();
  await expect(page.getByRole("button", { name: "Pular a jogada de Chumley" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ir para a Batalha" })).toHaveCount(0);

  await page.clock.runFor(900);
  await expect(history).toHaveText(["Chumley invocou Blue-Eyes White Dragon."]);
  await page.clock.runFor(100);
  await expect(history).toHaveText([
    "Você perdeu 1.000 PV.",
    "Chumley invocou Blue-Eyes White Dragon.",
  ]);
  await expect(page.getByRole("button", { name: "Ir para a Batalha" })).toHaveCount(0);

  await page.clock.runFor(1000);
  await expect(history.first()).toHaveText("Novo turno: é a sua vez.");
  await expect(page.getByRole("button", { name: "Ir para a Batalha" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Pular/ })).toHaveCount(0);
});

test("Pular vai direto para o fim, e recarregar não repete a jogada", async ({ page }) => {
  const match = await mockMatch(page);
  const long = Array.from({ length: 12 }, (_, index) => ({ ...BOT_FRAMES[0], step: index + 1 }));
  match.set({ ...AGAINST_BOT, frames: long });
  await page.goto("/duelo/5");

  const skip = page.getByRole("button", { name: "Pular a jogada de Chumley" });
  await expect(skip).toBeVisible();
  await expectAccessible(page);
  await skip.click();
  await expect(page.getByRole("button", { name: "Ir para a Batalha" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Ir para a Batalha" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Pular/ })).toHaveCount(0);
});

test("com as animações desligadas, a jogada do computador aparece de uma vez", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("gx-animacoes-do-duelo", "off"));
  const match = await mockMatch(page);
  match.set(AGAINST_BOT);
  await page.goto("/duelo/5");

  await expect(page.getByRole("button", { name: "Ir para a Batalha" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Histórico" }).getByRole("listitem")).toHaveCount(
    3,
  );
});

test("se o computador vence na jogada, o resultado só abre depois do último passo", async ({
  page,
}) => {
  await endTurnAgainstBot(page, {
    ...AGAINST_BOT,
    status: "finished",
    winner_team: 1,
    finish_reason: "duel",
    view: { ...AGAINST_BOT.view, prompt: undefined },
  });

  await expect(page.getByText("Esperando Chumley…")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.clock.runFor(2000);
  await expect(page.getByRole("dialog", { name: "Chumley venceu." })).toBeVisible();
});

const BOT_DRAW = { id: 18, type: "draw", team: 1, count: 1 };
const ARCANA = { code: 62892347, controller: 1, location: 4, sequence: 1, position: 1 };
const BOT_COIN = { id: 23, type: "coin", team: 1, results: [1] };
const ARCANA_HINT = { id: 25, type: "hint", kind: "coin", value: 62, ...ARCANA };
const MY_COIN = { id: 26, type: "coin", team: 0, results: [0] };
const BOT_VIEW = { ...STATE.view, phase: "main1", waiting_for: undefined, sides: [MINE, SUMMONED] };
const COIN_TURN = {
  ...AGAINST_BOT,
  frames: [
    { step: 4, view: { ...BOT_VIEW, events: [BOT_DRAW, SUMMON] } },
    {
      step: 5,
      view: {
        ...BOT_VIEW,
        events: [{ id: 22, type: "chain", link: 1, ...ARCANA }, BOT_COIN, ARCANA_HINT],
      },
    },
  ],
  view: {
    ...AGAINST_BOT.view,
    events: [
      BOT_DRAW,
      SUMMON,
      { id: 22, type: "chain", link: 1, ...ARCANA },
      BOT_COIN,
      ARCANA_HINT,
      MY_COIN,
    ],
  },
};

async function expectCenteredOnTop(toss: Locator) {
  await expect(toss).toBeInViewport({ ratio: 1 });
  const screen = toss.page().viewportSize();
  const box = await toss.boundingBox();
  expect(screen && box).toBeTruthy();
  if (!screen || !box) return;
  expect(Math.abs(box.x + box.width / 2 - screen.width / 2)).toBeLessThan(2);
  expect(Math.abs(box.y + box.height / 2 - screen.height / 2)).toBeLessThan(2);
  const onTop = await toss.evaluate((element: HTMLElement) => {
    const box = element.getBoundingClientRect();
    element.style.pointerEvents = "auto";
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    element.style.pointerEvents = "";
    return element.contains(hit);
  });
  expect(onTop).toBe(true);
}

const COIN_SIZES: [number, number][] = [
  [390, 844],
  [844, 390],
  [1280, 720],
];
for (const [width, height] of COIN_SIZES) {
  test(`no duelo contra o computador, a moeda aparece no meio da tela e na frente de tudo em ${width}x${height} (GXP-264)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await endTurnAgainstBot(page, COIN_TURN);

    const toss = page.locator(".duel-page > .coin-toss");
    await page.clock.runFor(1000);
    await expect(toss.locator("strong")).toHaveText("Chumley");
    await expect(toss.locator(".coin")).toHaveText(["Cara"]);
    await expectCenteredOnTop(toss);

    await page.clock.runFor(1000);
    await expect(toss.locator("strong")).toHaveText("JadenYuki");
    await expect(toss.locator(".coin")).toHaveText(["Coroa"]);
    await expectCenteredOnTop(toss);
  });
}

test("o duelo que a moderação encerrou diz isso, sem vencedor", async ({ page }) => {
  const match = await mockMatch(page);
  match.set({ ...STATE, status: "finished", winner_team: null, finish_reason: "admin" });
  await page.goto("/duelo/5");

  const result = page.getByRole("dialog", { name: "Duelo encerrado." });
  await expect(result).toContainText("A moderação encerrou o duelo, sem prêmio.");
});

test('na mesa, o report fica na coluna (no celular, no "Mais") e leva a partida', async ({
  page,
}) => {
  await mockMatch(page);
  const sent: { reason: string; context: { duel?: unknown } }[] = [];
  await page.route("**/api/bug_reports", (route) => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ status: 201, json: { data: { id: 7 } } });
  });
  await page.goto("/duelo/5");
  await expect(page.getByText("Turno 3, vez de Syrus")).toBeVisible();
  await expect(page.getByRole("button", { name: "Reportar problema", exact: true })).toHaveCount(1);

  await page.locator(".duel-side").getByRole("button", { name: "Reportar problema" }).click();
  const dialog = page.getByRole("dialog", { name: "Reportar problema" });
  await dialog.getByLabel("Algo estranho no duelo").check();
  await dialog.getByRole("button", { name: "Enviar" }).click();
  await expect(dialog.getByRole("status")).toContainText("Report nº 7");
  expect(sent[0]).toMatchObject({
    reason: "duel",
    context: { duel: { match_id: 5, seq: 3, turn: 3, phase: "battle", events: [] } },
  });
  await dialog.getByRole("button", { name: "Fechar" }).click();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Mais" }).click();
  await page
    .getByRole("dialog", { name: "Duelo" })
    .getByRole("button", { name: "Reportar problema" })
    .click();
  await expect(page.getByRole("dialog", { name: "Reportar problema" })).toBeVisible();
});

const SCREENS: [number, number][] = [
  [360, 780],
  [390, 844],
  [844, 390],
  [1280, 720],
  [1920, 1080],
];

async function coveredBy(page: Page, selector: string) {
  return page.evaluate((selector) => {
    const name = (element: Element | null) =>
      element
        ? `${element.tagName.toLowerCase()}.${[...element.classList].join(".")}`
        : "fora da tela";
    return [...document.querySelectorAll<HTMLElement>(selector)].map((target) => {
      target.style.pointerEvents = "auto";
      const box = target.getBoundingClientRect();
      const points = [0.35, 0.5, 0.65].map((part) => [
        box.left + box.width * part,
        box.top + box.height * part,
      ]);
      for (const [x, y] of points) {
        const top = document.elementFromPoint(x!, y!);
        if (!top || !(top === target || target.contains(top))) return name(top);
      }
      return "visível";
    });
  }, selector);
}

for (const [width, height] of SCREENS) {
  test(`a vida que muda e as frases ficam por cima da mesa nos dois lados, em ${width}x${height} (GXP-265)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const match = await mockMatch(page);
    const hand = Array.from({ length: 5 }, () => ({ code: 46986414 }));
    const view = {
      ...STATE.view,
      events: [],
      sides: STATE.view.sides.map((side) => (side.team === 0 ? { ...side, hand } : side)),
    };
    match.set({ ...STATE, view });
    await page.goto("/duelo/5");
    await expect(page.getByRole("region", { name: "Lado de Syrus" })).toBeVisible();
    await page.getByRole("list", { name: "Sua mão" }).getByRole("button").nth(2).hover();

    const emote_at = new Date().toISOString();
    const players = STATE.players.map((player) => ({ ...player, emote: "gg", emote_at }));
    const events = [
      { id: 1, type: "lp", team: 0, kind: "damage", amount: 1200 },
      { id: 2, type: "lp", team: 1, kind: "recover", amount: 500 },
    ];
    match.set({ ...STATE, players, view: { ...view, events } });
    await expect(page.locator(".lp-change")).toHaveCount(2, { timeout: 5000 });
    await expect(page.locator(".emote")).toHaveCount(2);
    expect(await coveredBy(page, ".lp-change, .emote")).toEqual([
      "visível",
      "visível",
      "visível",
      "visível",
    ]);
  });

  test(`o giro fica só no botão tocado e dentro dele, com a frase ao lado, em ${width}x${height} (GXP-265)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const battle = {
      type: "select_battlecmd",
      player: 0,
      attackable: [],
      activatable: [],
      to_m2: true,
      to_ep: true,
    };
    const mine = {
      ...STATE,
      view: { ...STATE.view, turn_team: 0, waiting_for: 0, prompt: battle },
    };
    await mockMatch(page);
    await page.route("**/api/matches/5", (route) => route.fulfill({ json: { data: mine } }));
    await page.route("**/api/matches/5/responses", () => {});
    await page.goto("/duelo/5");
    await expect(page.getByText("Nenhum monstro seu pode atacar agora.")).toBeVisible();
    await page.getByRole("button", { name: "Ir para a Principal 2" }).click();

    const busy = page.locator('button[aria-busy="true"]');
    await expect(busy).toHaveAccessibleName("Ir para a Principal 2");
    const fit = await busy.evaluate((button) => {
      const outer = button.getBoundingClientRect();
      const inner = button.querySelector(".spinner")!.getBoundingClientRect();
      const board = document.querySelector(".board")!.getBoundingClientRect();
      const mine = document.querySelector(".side:not(.opponent)")!.getBoundingClientRect();
      return {
        spinner: Math.min(
          inner.left - outer.left,
          inner.top - outer.top,
          outer.right - inner.right,
          outer.bottom - inner.bottom,
        ),
        text: button.scrollWidth - button.clientWidth,
        board: Math.ceil(mine.bottom) - Math.floor(board.bottom),
      };
    });
    expect(fit.spinner, "folga do giro dentro do botão").toBeGreaterThanOrEqual(1);
    expect(fit.text, "texto dentro do botão").toBeLessThanOrEqual(0);
    expect(fit.board, "cartas dentro da mesa").toBeLessThanOrEqual(0);
    expect(await coveredBy(page, 'button[aria-busy="true"] .spinner')).toEqual(["visível"]);
    if (await page.locator(".turn-bar").count()) {
      await page.getByRole("button", { name: "Mais" }).click();
    }
    await expect(page.getByRole("button", { name: "Encerrar o turno" })).toBeDisabled();
  });
}

test("no celular, a barra de baixo tem a fase, o relógio, o que fazer e um botão; o ··· tem o resto (GXP-300)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockMatch(page);
  const soon = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
  const mine = {
    ...STATE,
    deadline_at: soon(1),
    ends_at: soon(40),
    view: { ...STATE.view, turn_team: 0, waiting_for: 0, phase: "main1", prompt: IDLE },
  };
  await page.route("**/api/matches/5", (route) => route.fulfill({ json: { data: mine } }));
  const sent: unknown[] = [];
  await page.route("**/api/matches/5/responses", (route) => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ json: { data: mine } });
  });
  const said: unknown[] = [];
  await page.route("**/api/matches/5/emotes", (route) => {
    said.push(route.request().postDataJSON());
    return route.fulfill({
      json: { data: { id: 5, team: 0, emote: "hello", emote_at: new Date().toISOString() } },
    });
  });
  await page.goto("/duelo/5");

  await expect(page.getByRole("banner")).toBeHidden();
  const bar = page.locator(".turn-bar");
  await expect(bar.getByRole("status")).toHaveText("Sua vez: Principal 1");
  await expect(bar.getByRole("timer")).toHaveText(/^Resposta: (0:5\d|1:00)$/);
  await expect(bar.getByText("Toque numa carta que brilha para jogar.")).toBeVisible();
  const main = bar.getByRole("button", { name: "Ir para a Batalha" });
  await expect(main).toHaveText("Batalha");
  const box = await main.boundingBox();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(844);
  await expect(page.getByRole("button", { name: "Encerrar o turno" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Desistir" })).toHaveCount(0);

  await bar.getByRole("button", { name: "Mais" }).click();
  const menu = page.getByRole("dialog", { name: "Duelo" });
  await expect(menu.getByRole("timer")).toHaveText(/^(39:5\d|40:00)$/);
  await expect(menu.getByRole("heading", { name: "Histórico" })).toBeVisible();
  await expect(menu.getByLabel("Perguntar na corrente")).toBeVisible();
  await expect(menu.getByRole("button", { name: "Reportar problema" })).toBeVisible();
  await expect(menu.getByRole("link", { name: "Sair da mesa" })).toHaveAttribute("href", "/");
  await expect(menu.getByRole("button", { name: "Desistir" })).toBeVisible();
  await expectAccessible(page);

  await menu.getByRole("button", { name: "Todas as ações" }).click();
  const all = page.getByRole("dialog", { name: "Fase principal: o que fazer?" });
  await expect(all).toBeVisible();
  await expect(menu).toBeHidden();
  await all.getByRole("button", { name: "Fechar" }).click();

  await bar.getByRole("button", { name: "Mais" }).click();
  await menu.getByRole("button", { name: "Olá!" }).click();
  await expect(menu).toBeHidden();
  await expect.poll(() => said).toEqual([{ emote: "hello" }]);

  await bar.getByRole("button", { name: "Mais" }).click();
  await menu.getByRole("button", { name: "Encerrar o turno" }).click();
  await expect(menu).toBeHidden();
  await expect.poll(() => sent).toEqual([{ seq: 3, response: { command: "end" } }]);

  await main.click();
  await expect
    .poll(() => sent)
    .toEqual([
      { seq: 3, response: { command: "end" } },
      { seq: 3, response: { command: "battle" } },
    ]);
});

test("no celular, o botão da barra muda com a vez: corrente na vez do oponente, Responder na pergunta e Ver o resultado no fim", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const match = await mockMatch(page);
  const { modes } = await mockChainSettings(page, match);
  await page.goto("/duelo/5");

  const bar = page.locator(".turn-bar");
  await expect(bar.getByRole("status")).toHaveText("Vez de Syrus");
  await expect(bar.getByText("Esperando Syrus…")).toBeVisible();
  const chain = bar.getByRole("button", { name: /^Corrente:/ });
  await expect(chain).toContainText("Corrente: auto");
  await chain.click();
  await expect(chain).toContainText("Corrente: sempre");
  await expect.poll(modes).toEqual(["always"]);

  const question = { type: "select_yesno", player: 0, text: "Continuar?" };
  match.set({ ...STATE, view: { ...STATE.view, turn_team: 0, waiting_for: 0, prompt: question } });
  await page.reload();
  const dialog = page.getByRole("dialog", { name: "Continuar?" });
  await dialog.getByRole("button", { name: "Ver a mesa" }).click();
  await expect(bar.getByRole("status")).toHaveText("Continuar?");
  await expect(bar.getByText("Toque em Responder para escolher.")).toBeVisible();
  await bar.getByRole("button", { name: "Responder: Continuar?" }).click();
  await expect(dialog).toBeVisible();

  match.set({ ...STATE, status: "finished", winner_team: 0 });
  await page.reload();
  const result = page.getByRole("dialog", { name: "Você venceu!" });
  await result.getByRole("button", { name: "Ver a mesa" }).click();
  await expect(bar.getByRole("status")).toHaveText("Você venceu!");
  await expect(bar.getByText("Fim do duelo no turno 3.")).toBeVisible();
  for (const [width, height] of [
    [360, 640],
    [412, 915],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect(bar.getByRole("button", { name: "Ver o resultado" })).toBeInViewport({
      ratio: 1,
    });
    const wide = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(wide, `largura em ${width}x${height}`).toBeLessThanOrEqual(0);
  }
  await bar.getByRole("button", { name: "Ver o resultado" }).click();
  await expect(result).toBeVisible();
  await expectAccessible(page);
});

test("no celular, a barra avisa sem conexão e o relógio dela, ao acabar, mostra a derrota", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const match = await mockMatch(page);
  match.set({ ...STATE, deadline_at: new Date(Date.now() + 12_000).toISOString() });
  await page.clock.install();
  await page.goto("/duelo/5");

  const bar = page.locator(".turn-bar");
  await expect(bar.getByRole("timer")).toHaveClass(/urgent/);
  match.set({ ...STATE, status: "finished", winner_team: 1, finish_reason: "timeout" });
  await page.clock.fastForward(13_000);
  await expect(page.getByRole("heading", { name: "Syrus venceu." })).toBeVisible();
  await expect(page.getByText("Você deixou o tempo acabar.")).toBeVisible();
});

test("no celular, sem conexão a barra avisa e a mesa fica apagada até voltar", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockMatch(page);
  await page.goto("/duelo/5");
  const bar = page.locator(".turn-bar");
  const board = page.locator(".board");
  await expect(bar.getByRole("status")).toHaveText("Vez de Syrus");
  await expect(board).not.toHaveAttribute("inert");

  const offline = (route: Route) => route.abort("internetdisconnected");
  await page.route("**/api/matches/5", offline);
  await expect(bar.getByRole("alert")).toHaveText("A mesa volta sozinha quando a conexão voltar.", {
    timeout: 8000,
  });
  await expect(bar.getByRole("status")).toHaveText("Sem conexão");
  await expect(page.getByRole("region", { name: "Lado de Syrus" })).toBeVisible();
  await expect(board).toHaveAttribute("inert");
  expect(await board.evaluate((element) => Number(getComputedStyle(element).opacity))).toBeLessThan(
    0.6,
  );
  await expect(bar.getByRole("button", { name: "Mais" })).toBeEnabled();

  await page.unroute("**/api/matches/5", offline);
  await expect(bar.getByRole("status")).toHaveText("Vez de Syrus", { timeout: 8000 });
  await expect(board).not.toHaveAttribute("inert");
});
