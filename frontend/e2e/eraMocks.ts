import type { CardSummary } from "../src/catalog/api.ts";
import { expect, type Page } from "@playwright/test";
import { DECK, DETAIL, MATCH, PACKS, ROOM, SHOP, type OpenState } from "./layoutMocks.ts";

const monster = {
  card_type: "Monster" as const,
  attribute: "DARK",
  race: "Dragon",
  atk: 2500,
  def: 2000,
};

export const ERA_CARDS: CardSummary[] = [
  {
    ...monster,
    id: 1,
    code: 46986414,
    name: "Dark Magician",
    name_pt: "Mago Negro",
    race: "Spellcaster",
    monster_types: ["Normal"],
    level: 7,
    era: "dm",
  },
  {
    ...monster,
    id: 2,
    code: 44508094,
    name: "Stardust Dragon",
    name_pt: "Dragão da Poeira Estelar",
    monster_types: ["Synchro", "Effect"],
    level: 8,
    era: "5ds",
  },
  {
    ...monster,
    id: 3,
    code: 84013237,
    name: "Number 39: Utopia",
    name_pt: "Número 39: Utopia",
    race: "Warrior",
    monster_types: ["Xyz", "Effect"],
    level: 4,
    era: "zexal",
  },
  {
    ...monster,
    id: 4,
    code: 16178681,
    name: "Odd-Eyes Pendulum Dragon",
    name_pt: "Dragão Pêndulo de Olhos Anômalos",
    monster_types: ["Pendulum", "Effect"],
    level: 7,
    scale: 4,
    era: "arcv",
  },
  {
    ...monster,
    id: 5,
    code: 35809262,
    name: "Elemental HERO Flame Wingman",
    name_pt: "Homem-Alado das Chamas, o HERÓI do Elemento",
    race: "Warrior",
    monster_types: ["Fusion", "Effect"],
    level: 6,
    era: "gx",
  },
];

const TEXTS = {
  text: "This card has a very long monster effect. ".repeat(8),
  text_pt: "Se este card batalhar um monstro do oponente, o dano de batalha é dobrado. ".repeat(5),
  packs: DETAIL.packs,
  source: "https://yugipedia.com/index.php?curid=338854",
};

const extras = Object.fromEntries(
  ERA_CARDS.map((card) => [
    card.id,
    card.scale === undefined
      ? TEXTS
      : {
          ...TEXTS,
          pendulum_text: "Once per turn, during your End Phase. ".repeat(6),
          pendulum_text_pt: "Uma vez por turno, durante a sua Fase Final. ".repeat(6),
        },
  ]),
);

const progress = (id: string, owned: number, cards: number) => ({
  id,
  owned,
  cards,
  percent: Math.floor((owned * 1000) / cards) / 10,
});

const row = (card_id: number, section: string, quantity: number) => ({
  card_id,
  section,
  quantity,
  destiny: false,
});

const rival = (id: string, name: string, era: string, position: number, more: object) => ({
  id,
  position,
  name,
  era,
  description: "Escalas de Pêndulo que trazem a mão inteira de uma vez, turno sim, turno também.",
  group: { id: `grupo-${era}`, name: "As quatro dimensões", short: "Dimensões" },
  deck: "Performapal Odd-Eyes",
  level: 10,
  bonus: 2250,
  era_bonus: 50,
  signature: ERA_CARDS[3],
  wins: 0,
  status: "unlocked",
  ...more,
});

export const ERA_CHARACTERS = [
  rival("tea", "Téa", "dm", 1, { bonus: 40, signature: ERA_CARDS[0], wins: 1, status: "beaten" }),
  rival("mokuba", "Mokuba", "dm", 2, { bonus: 82, signature: ERA_CARDS[0] }),
  rival("chumley", "Chumley", "gx", 1, { bonus: 40, signature: ERA_CARDS[4] }),
  rival("trudge", "Trudge", "5ds", 1, { bonus: 700, wins: 2, status: "beaten" }),
  rival("leo", "Leo", "5ds", 2, { bonus: 800, signature: ERA_CARDS[1] }),
  rival("bronk", "Bronk", "zexal", 1, { bonus: 850, signature: ERA_CARDS[2] }),
  rival("yuya", "Yuya", "arcv", 1, {}),
  rival("leo_akaba", "Leo Akaba", "arcv", 2, {
    bonus: 2400,
    status: "locked",
    unlock_hint: "Vença Yuya para liberar.",
  }),
];

const BEATEN_CHARACTERS = [
  ...ERA_CHARACTERS.slice(1, 3),
  rival("trudge", "Trudge", "5ds", 1, { wins: 2, status: "beaten" }),
  rival("leo", "Leo", "5ds", 2, { wins: 1, status: "beaten", signature: ERA_CARDS[1] }),
  rival("akiza", "Akiza", "5ds", 3, {}),
  rival("bronk", "Bronk", "zexal", 1, { signature: ERA_CARDS[2] }),
  rival("yuya", "Yuya", "arcv", 1, { wins: 1, status: "beaten" }),
  rival("leo_akaba", "Leo Akaba", "arcv", 2, {}),
];
export const RECIPES = {
  "/api/characters": { characters: BEATEN_CHARACTERS, starters: [] },
  "/api/characters/recipes": ["trudge", "leo", "yuya"].map((id, index) => ({
    id,
    cards: 40,
    owned: 40 - index * 20,
  })),
  ...Object.fromEntries(
    ["trudge", "leo", "yuya"].map((id, index) => [
      `/api/characters/${id}/recipe`,
      {
        cards: 40,
        owned: 40 - index * 20,
        missing: ERA_CARDS.map((card) => ({
          card_id: card.id,
          quantity: index * 5,
          packs: [{ id: 1, name: "Casa Mal-Assombrada" }],
        })),
      },
    ]),
  ),
};

const PACK_NAMES: [string, string, string | null][] = [
  ["Beginner Monsters", "dm", null],
  ["Armadilhas da Cidade 2", "5ds", null],
  ["Reunião da Academia 1", "5ds", "Tenha 50% das cartas de Primeira Marcha 1 (você tem 12%)."],
  ["Jardim de Espinhos", "5ds", "Vença Akiza."],
  ["Armadilhas de Heartland 1", "zexal", null],
  ["Casa Mal-Assombrada", "zexal", "Tenha 50% das cartas de Magias de Heartland 1 (você tem 0%)."],
  ["Que Comece o Show 1", "arcv", "Vença Yuya."],
  ["Beginner Traps", "dm", "Chegue ao nível 5."],
  ["Poder dos Heróis", "gx", null],
];

const PACK_CARDS = [1, 2, 3, 4, 1, 2, 3, 1, 5];

export const ERA_PACKS = PACK_NAMES.map(([name, era, hint], index) => ({
  ...PACKS[index],
  name,
  era,
  card_count: 1,
  card_ids: [PACK_CARDS[index] ?? 1],
  hint,
  available: hint === null,
}));

const mission = (id: string, name: string, goal: string, reward: string, more: object = {}) => ({
  id,
  name,
  goal,
  reward,
  progress: 1,
  target: 3,
  done: false,
  repeats: false,
  ...more,
});

const MISSIONS = [
  mission(
    "torneio_slifer_red",
    "Torneio Slifer Vermelho",
    "Vencer 10 duelos",
    "Libera Teste de Sorte e Poder dos Heróis na loja",
  ),
  mission(
    "antes_da_estrada",
    "Antes da estrada",
    "Vencer 3 duelistas do 5D's com um deck só com cartas de DM e GX",
    "Dá uma Ultra rara do 5D's",
    { eras: true },
  ),
  mission(
    "varrida",
    "Varrida",
    "Vencer o Yugi em até 5 turnos com um deck do Arc-V",
    "Libera Lendas de Volta na loja",
    { eras: true, target: 1, done: true },
  ),
];

const challenge = (number: number, label: string, done = false) => ({
  number,
  label,
  done,
  possible: true,
});

const CHALLENGES = {
  done: 0,
  total: 1,
  challenges: [challenge(1, "Causar 10.000 ou mais de dano de batalha num duelo")],
  eras: {
    done: 1,
    total: 2,
    challenges: [
      challenge(207, "Vencer um duelista do Arc-V com um deck só com cartas de DM e GX"),
      challenge(212, "Vencer Leo Akaba", true),
    ],
  },
};

const starter = (
  era: string,
  name: string,
  owner: string,
  mechanic: string,
  steps: string[],
  cover: number[],
  received = false,
) => ({ era, name, owner, mechanic, steps, cover, received });

export const STARTERS = [
  starter(
    "dm",
    "Mago e Cavaleiro",
    "Yugi",
    "Monstros fortes, tributos e magias clássicas.",
    [
      "Baixe um monstro de Nível 4 por turno e segure o campo.",
      "Ofereça um ou dois deles como tributo para chamar um monstro maior.",
      "Abra caminho com as magias e ataque com o Mago Negro.",
    ],
    [38033121, 46986414, 66889139],
  ),
  starter(
    "gx",
    "Heróis e Fusão",
    "Jaden",
    "Junte dois heróis com a Polimerização, e a Fusão sai do Extra Deck.",
    [
      "Tenha dois heróis na mão ou no campo.",
      "Jogue a Polimerização e escolha a Fusão no Extra Deck.",
      "Ataque: o Homem-Alado das Chamas tira PV pelo monstro que derruba.",
    ],
    [61204971, 35809262, 20721928],
    true,
  ),
  starter(
    "5ds",
    "Sucata e Sincro",
    "Yusei",
    "Some um Regulador a outro monstro, e um Sincro sai do Extra Deck.",
    [
      "Invoque o Sucata Sincron: ele traz do Cemitério um monstro de Nível 2 ou menos.",
      "Some os Níveis dos dois e chame um Sincro desse Nível.",
      "Quando a soma der 8, o Dragão da Poeira Estelar protege o seu campo.",
    ],
    [63977008, 60800381, 44508094],
  ),
  starter(
    "arcv",
    "Olhos Anômalos",
    "Yuya",
    "Duas Escalas na mesa, e a mão inteira desce de uma vez.",
    [
      "Antes de baixar monstros, ponha o Mago Observador das Estrelas e o do Tempo nas Zonas de Pêndulo.",
      "Faça a Invocação-Pêndulo: os monstros de Nível 2 a 7 da sua mão descem juntos.",
      "Os Pêndulos derrubados vão para o Extra Deck e voltam na próxima Invocação-Pêndulo.",
    ],
    [1094415058, 1016178681, 1020409757],
  ),
];

export const ERA_DATA = {
  "/api/starter_decks": { deck_id: 9 },
  "/api/missions": MISSIONS,
  "/api/shop/converter": {
    min: 10,
    max: 99,
    cards: ERA_CARDS.map((card) => ({ card_id: card.id, quantity: 6, kept: 1 })),
  },
  "/api/challenges": CHALLENGES,
  "/api/rooms": [{ ...ROOM, owner: "WWWWWWWWWWWWWWWWWWWW", players: 1, max_era: "dm" }],
  "/api/rooms/ABC234": { ...ROOM, max_era: "dm" },
  "/api/packs": ERA_PACKS,
  "/api/shop": {
    ...SHOP,
    packs: ERA_PACKS.map((pack, index) => ({ ...SHOP.packs[index % 4], ...pack, card_count: 64 })),
  },
  "/api/cards": ERA_CARDS,
  "/api/cards/details": extras,
  ...Object.fromEntries(
    ERA_CARDS.map((card) => [`/api/cards/${card.id}`, { ...card, ...extras[card.id] }]),
  ),
  "/api/collection": {
    data: ERA_CARDS.map((card) => ({
      card_id: card.id,
      quantity: 3,
      obtained_at: "2026-12-22T12:00:00Z",
      new: false,
    })),
    meta: {
      total: { owned: 1204, cards: 8408, percent: 14.3 },
      packs: ERA_PACKS.map((pack, index) => {
        const owned = [12, 64, 0, 163, 7][index % 5] ?? 0;
        const cards = Math.max(owned, 64 + (index % 5) * 33);
        return { id: pack.id, owned, cards, percent: Math.round((owned * 1000) / cards) / 10 };
      }),
      eras: [
        progress("dm", 700, 2072),
        progress("gx", 400, 1525),
        progress("5ds", 80, 1452),
        progress("zexal", 20, 1593),
        progress("arcv", 4, 1766),
      ],
    },
  },
  ...RECIPES,
  "/api/characters": { characters: ERA_CHARACTERS, starters: STARTERS },
  "/api/decks": [
    { ...DECK, counts: { main: 40, extra: 2 }, valid: true, era: "arcv" },
    {
      ...DECK,
      id: 8,
      name: "Magos de sempre",
      counts: { main: 40, extra: 0 },
      valid: true,
      era: "dm",
    },
  ],
  "/api/decks/7": {
    ...DECK,
    valid: true,
    cards: [row(1, "main", 3), row(4, "main", 3), row(2, "extra", 1), row(3, "extra", 1)],
  },
};

export const ERA_PAGES: [string, string][] = [
  ["/", "Início com a novidade"],
  ["/personagens?epoca=arcv", "Personagens"],
  ["/personagens?epoca=arcv&duelar=yuya", "Personagens com o deck"],
  ["/personagens?epoca=gx&duelar=chumley", "Personagens com o deck velho"],
  ["/jogar", "Jogar"],
  ["/salas", "Salas com limite de época"],
  ["/salas/ABC234", "Sala com limite de época"],
  ["/loja", "Loja"],
  ["/loja?epoca=dm", "Loja no DM"],
  ["/desafios", "Missões e desafios"],
  ["/loja/conversor", "Conversor de cartas"],
  ["/cartas?carta=4", "Cartas"],
  ["/colecao?carta=4", "Coleção"],
  ["/colecao/pacotes", "Coleção por pacote"],
  ["/colecao/pacotes?epoca=dm", "Coleção por pacote no DM"],
  ["/colecao?pacote=2&ver=todas", "Coleção com o pacote aberto"],
  ["/decks", "Decks"],
  ["/decks/7", "Deck"],
];

const [MAGICIAN, STARDUST, UTOPIA, ODD_EYES] = ERA_CARDS.map((card) => card.code ?? 0);
const field = (code = 0, more: object = {}) => ({
  code,
  face_down: false,
  defense: false,
  atk: 2500,
  def: 2000,
  ...more,
});
const inHand = (code = 0, sequence = 0) => ({ code, controller: 0, location: 2, sequence });
const overlay = [MAGICIAN, STARDUST];

export const ERA_MATCH = {
  ...MATCH,
  view: {
    ...MATCH.view,
    pendulum: true,
    turn_team: 0,
    phase: "main1",
    waiting_for: 0,
    chain: [],
    sides: [
      {
        ...MATCH.view.sides[0],
        hand: [{ code: MAGICIAN }, { code: ODD_EYES }],
        notes: ["Não pode Invocar monstros por Invocação-Especial"],
        monsters: [
          null,
          null,
          field(UTOPIA, { overlay, level: 5, disabled: true }),
          field(STARDUST, {
            level: 6,
            counters: 2,
            notes: ["Não pode ser destruída em batalha", "Não pode atacar"],
          }),
          null,
        ],
        spells: [
          field(ODD_EYES, { scale: 4 }),
          null,
          { face_down: true, defense: false, code: MAGICIAN },
          null,
          field(ODD_EYES, { scale: 12 }),
        ],
        extra_cards: [{ code: STARDUST }, { code: ODD_EYES, up: true }],
      },
      {
        ...MATCH.view.sides[1],
        extra: 11,
        extra_up: [{ code: ODD_EYES, up: true }],
        notes: ["Não pode ativar Armadilhas", "Não pode atacar diretamente"],
        monsters: [field(ODD_EYES, { defense: true, level: 12 }), null, field(UTOPIA), null, null],
        spells: [field(ODD_EYES, { scale: 1 }), null, null, null, null],
      },
    ],
    prompt: {
      type: "select_idlecmd",
      player: 0,
      spsummonable: [{ code: ODD_EYES, controller: 0, location: 8, sequence: 0 }],
      activatable: [{ ...inHand(ODD_EYES, 1), description: 1160 }],
      to_bp: true,
      to_ep: true,
    },
  },
};

export const ERA_MATERIALS = {
  ...ERA_MATCH,
  view: {
    ...ERA_MATCH.view,
    prompt: {
      type: "select_card",
      player: 0,
      min: 1,
      max: 1,
      cancelable: false,
      hint: 519,
      cards: overlay.map((code, position) => ({
        code,
        controller: 0,
        location: 0x84,
        sequence: 2,
        position,
      })),
    },
  },
};

const copyDeck = async (page: Page) => {
  await page.getByRole("button", { name: "Copiar deck de personagem" }).click();
  await expect(page.getByRole("button", { name: "Criar o deck" })).toBeEnabled();
};

export const ERA_STATES: OpenState[] = [
  {
    name: "Copiar deck de personagem, com as épocas",
    path: "/decks",
    overrides: { ...ERA_DATA, ...RECIPES },
    open: copyDeck,
  },
  {
    name: "Copiar deck de personagem vendo o que falta",
    path: "/decks",
    overrides: { ...ERA_DATA, ...RECIPES },
    open: async (page) => {
      await copyDeck(page);
      await page.getByRole("button", { name: "Arc-V 1 de 2" }).click();
      await page.locator("summary", { hasText: "Faltam 40 cartas" }).click();
      await expect(page.getByRole("list", { name: "Faltam 40 cartas" })).toBeVisible();
      await page.getByRole("dialog").evaluate((dialog) => dialog.scrollTo(0, 0));
    },
  },
  {
    name: "Copiar deck de personagem numa época sem vitória",
    path: "/decks",
    overrides: { ...ERA_DATA, ...RECIPES },
    open: async (page) => {
      await copyDeck(page);
      await page.getByRole("button", { name: "ZEXAL 0 de 1" }).click();
      await expect(page.getByText("nenhum personagem da época ZEXAL")).toBeVisible();
    },
  },
  {
    name: "Sala escolhendo um deck acima do limite de época",
    path: "/salas/ABC234",
    overrides: ERA_DATA,
    open: async (page) => {
      await page.getByRole("button", { name: "Trocar deck" }).click();
      await page.getByRole("button", { name: "Arc-V 1 deck" }).click();
      await expect(page.getByText("e a sala só aceita DM.")).toBeVisible();
    },
  },
  {
    name: "Duelo contra personagem numa época sem deck",
    path: "/personagens?epoca=arcv&duelar=yuya",
    overrides: ERA_DATA,
    open: async (page) => {
      await page.getByRole("button", { name: "ZEXAL 0 decks" }).click();
      await expect(page.getByText("Você não tem deck da época ZEXAL.")).toBeVisible();
    },
  },
  {
    name: "Duelo com Pêndulo e Xyz",
    path: "/duelo/5",
    overrides: { ...ERA_DATA, "/api/matches/5": ERA_MATCH },
    open: (page) => expect(page.locator(".card-scale").first()).toBeVisible(),
  },
  {
    name: "Duelo com o Extra do oponente aberto",
    path: "/duelo/5",
    overrides: { ...ERA_DATA, "/api/matches/5": ERA_MATCH },
    open: async (page) => {
      await page
        .getByRole("button", { name: /^Extra (de|11)/ })
        .first()
        .click();
      await expect(page.getByRole("dialog", { name: /^Extra à vista/ })).toBeVisible();
    },
  },
  {
    name: "Duelo com a carta aberta",
    path: "/duelo/5",
    overrides: { ...ERA_DATA, "/api/matches/5": ERA_MATCH },
    open: async (page) => {
      await page.getByRole("button", { name: /^Dragão da Poeira Estelar.*Nível 6/ }).click();
      await expect(page.getByText("Nível 6 agora", { exact: true })).toBeVisible();
    },
  },
  {
    name: "Duelo com o que está em vigor aberto",
    path: "/duelo/5",
    overrides: { ...ERA_DATA, "/api/matches/5": ERA_MATCH },
    open: async (page) => {
      await page.getByRole("button", { name: /^Em vigor para .*2 efeitos$/ }).click();
      await expect(page.getByRole("dialog", { name: /^Em vigor para/ })).toBeVisible();
    },
  },
  {
    name: "Duelo desanexando a matéria do Xyz",
    path: "/duelo/5",
    overrides: { ...ERA_DATA, "/api/matches/5": ERA_MATERIALS },
    open: (page) => expect(page.getByRole("radio").first()).toBeVisible(),
  },
];
