import { expect, type Page } from "@playwright/test";
import { apiError } from "./support.ts";

export const CARDS = [
  {
    id: 1,
    code: 46986414,
    name: "Dark Magician",
    name_pt: "Mago Negro",
    card_type: "Monster",
    era: "dm",
  },
  { id: 2, code: 83764718, name: "Monster Reborn", name_pt: "Renascer do Monstro", era: "dm" },
  {
    id: 3,
    name: "Elemental HERO Flame Wingman",
    card_type: "Monster",
    monster_types: ["Fusion", "Effect"],
    era: "gx",
  },
];
export const DETAIL = {
  ...CARDS[0],
  text: "O mago definitivo em termos de ataque e defesa. ".repeat(12),
  packs: Array.from({ length: 20 }, (_, index) => ({ id: index + 1, rarity: "common" })),
};
export const PACKS = Array.from({ length: 20 }, (_, index) => ({
  id: index + 1,
  name: `Pacote com um nome bem comprido ${index + 1}`,
  era: "dm",
  position: index + 1,
  card_count: 3,
  cover: 1,
  cover_image: 46986414,
}));
export const SHOP = {
  balance: 120,
  level: 3,
  packs: PACKS.slice(0, 4).map((pack, index) => ({
    id: pack.id,
    name: pack.name,
    era: pack.era,
    price: 50,
    cards_per_pack: 5,
    available: index % 2 === 0,
    hint:
      index % 2 === 0
        ? null
        : "Tenha 50% das cartas de Pacote com um nome bem comprido 1 (você tem 12%).",
    progress: index % 2 === 0 ? null : 24,
    new: index === 0,
    card_count: 120,
    missing: index * 30,
    ultra_left: index % 2 === 0 ? 7 : null,
    chances: { common: 75, rare: 18, super_rare: 5, ultra_rare: 2 },
  })),
};
export const CHARACTERS = (["beaten", "unlocked", "locked"] as const).map((status, index) => ({
  id: `personagem-${index}`,
  position: index + 1,
  name: "Dr. Vellian Crowler",
  era: "gx",
  era_bonus: 50,
  description: "O professor. Engrenagens antigas e monstros enormes que esmagam qualquer defesa.",
  group: {
    id: index < 2 ? "alunos" : "lendas",
    name: index < 2 ? "Alunos da Academia" : "Lendas de Duel Monsters",
    short: index < 2 ? "Alunos" : "Lendas",
  },
  deck: "Medieval Ages",
  level: 10,
  bonus: 840,
  wins: status === "beaten" ? 12 : 0,
  status,
  unlock_hint: status === "locked" ? "Vença Dr. Vellian Crowler para liberar." : undefined,
  signature: { id: 1, name: "Ancient Gear Golem", image: 83104731 },
}));
export const SIDE = {
  lp: 8000,
  deck: 30,
  extra: 0,
  hand: [{ code: 46986414 }, { code: 83764718 }, { hidden: true }],
  monsters: [
    { code: 46986414, face_down: false, defense: false, atk: 2500, def: 2100 },
    null,
    null,
    null,
    null,
  ],
  spells: [{ face_down: true, defense: false }, null, null, null, null],
  grave: [{ code: 83764718 }],
  banished: [],
};
export const MATCH = {
  id: 5,
  status: "dueling",
  winner_team: null,
  seq: 3,
  you: 0,
  players: [
    { team: 0, nickname: "JadenYukiDoDormitori" },
    { team: 1, nickname: "WWWWWWWWWWWWWWWWWWWW" },
  ],
  view: {
    you: 0,
    turn: 3,
    turn_team: 0,
    phase: "main1",
    waiting_for: 0,
    sides: [
      { ...SIDE, team: 0, extra_cards: [] },
      { ...SIDE, team: 1, hand: [{ hidden: true }, { hidden: true }] },
    ],
    events: [{ id: 1, type: "turn", team: 0 }],
    chain: [],
    prompt: {
      type: "select_idlecmd",
      player: 0,
      summonable: [{ code: 46986414, controller: 0, location: 2, sequence: 0 }],
      spsummonable: [],
      repositionable: [],
      msetable: [{ code: 46986414, controller: 0, location: 2, sequence: 0 }],
      ssetable: [{ code: 83764718, controller: 0, location: 2, sequence: 1 }],
      activatable: [],
      to_bp: true,
      to_ep: true,
    },
  },
};
export const ROOM = {
  code: "ABC234",
  public: true,
  mode: "1x1",
  banlist: true,
  destiny_draw: true,
  decision_seconds: 90,
  duel_minutes: 60,
  status: "waiting",
  owner_id: 1,
  seats: 2,
  players: [
    { seat: 0, user_id: 1, nickname: "WWWWWWWWWWWWWWWWWWWW", ready: false, deck_chosen: false },
  ],
};
export const DECK = {
  id: 7,
  name: "Heróis",
  updated_at: "2026-11-14T12:00:00Z",
  cards: [
    { card_id: 1, section: "main", quantity: 3, destiny: true },
    { card_id: 2, section: "main", quantity: 2, destiny: false },
    { card_id: 3, section: "extra", quantity: 1, destiny: false },
  ],
  errors: [],
};

export const MATCH_LIST = [
  {
    id: 30,
    result: "loss",
    finish_reason: "time_limit",
    win_reason: null,
    seconds: 3600,
    deck: "Deck de Heróis Elementais com Polimerização e Miracle Fusion",
    dp: 12,
    team: 0,
    finished_at: "2026-11-28T15:00:00Z",
    opponent: { nickname: "DuelistaDeNomeBemComprido" },
  },
  {
    id: 29,
    result: "win",
    finish_reason: "duel",
    win_reason: 1,
    seconds: 1800,
    deck: null,
    dp: 40,
    team: 0,
    finished_at: "2026-11-27T15:00:00Z",
    opponent: { nickname: "Chumley", character: "chumley", image: 81866673 },
  },
];

export const ADMIN_USER = {
  id: 2,
  nickname: "WWWWWWWWWWWWWWWWWWWW",
  email: "jaden.yuki.do.dormitorio.vermelho.da.academia@example.com",
  role: "player",
  level: 3,
  dp: 1234,
  created_at: "2026-11-01T15:00:00Z",
  last_login_at: "2026-11-28T15:00:00Z",
  email_verified: true,
  banned: { at: "2026-11-28T15:00:00Z", until: null, reason: "Usou bot nos duelos. ".repeat(6) },
};
export const SWITCH = { enabled: true, message: "" };
const setting = (key: string, value: object) => ({
  key,
  value,
  default: value,
  version: 1,
  changed_by: "Crowler",
  changed_at: "2026-11-28T15:00:00Z",
});
export const REPORT = {
  id: 12,
  state: "new",
  reason: "card_rules",
  note: "O efeito não ativou quando o monstro foi destruído em batalha. ".repeat(4),
  route: "/duelo/5",
  card: { id: 1, name: "Elemental HERO Flame Wingman" },
  user: { id: 3, nickname: "WWWWWWWWWWWWWWWWWWWW" },
  created_at: "2026-11-28T15:00:00Z",
};
export const ACTION = {
  id: 3,
  kind: "adjust_dp",
  reason: "Compensação pelo duelo que travou no meio da corrente. ".repeat(3),
  before: { dp: 0 },
  after: { dp: 50 },
  created_at: "2026-11-28T15:00:00Z",
  admin: "Crowler",
  user: "WWWWWWWWWWWWWWWWWWWW",
  user_id: 2,
};

export const DP_MOVEMENT = {
  id: 4,
  amount: 2849,
  balance_after: 12320,
  reason: "duel",
  note: null,
  created_at: "2026-11-28T15:00:00Z",
};
export const CHALLENGES = [
  {
    number: 1,
    label: "Causar 10.000 ou mais de dano de batalha num duelo",
    done: true,
    possible: true,
  },
  { number: 25, label: "Vencer uma partida melhor de três", done: false, possible: false },
];
const ERA_CHALLENGES = [
  { number: 201, label: "Fazer 3 Invocações-Sincro num duelo", done: false, possible: true },
];
export const NO_PROGRESS = ["dm", "gx", "5ds", "zexal", "arcv"].map((id) => ({
  id,
  owned: 0,
  cards: 1500,
  percent: 0,
}));
export const MISSIONS = [
  {
    id: "torneio_slifer_red",
    name: "Torneio Slifer Vermelho com um nome bem comprido",
    goal: "Vença 10 duelos",
    reward: "Libera Teste de Sorte e Poder dos Heróis na loja",
    progress: 4,
    target: 10,
    done: false,
    repeats: false,
  },
];
export const DAILY = [
  {
    id: "dano_20000",
    name: "Causar 20.000 de dano",
    difficulty: "dificil",
    difficulty_label: "Difícil",
    dp: 500,
    progress: 12500,
    target: 20000,
    done: false,
  },
];
const metric = (p75: number) => ({ p75, count: 40 });
export const VITALS = {
  route: "/duelo/:id",
  visits: 105,
  metrics: {
    lcp: metric(2100),
    inp: metric(180),
    cls: metric(0.04),
    fcp: metric(900),
    ttfb: metric(300),
  },
  parts: {
    ttfb_wait: 10,
    ttfb_dns: 5,
    ttfb_connection: 40,
    ttfb_request: 200,
    lcp_load_delay: 300,
    lcp_load_time: 600,
    lcp_render: 200,
  },
  navigations: { navigate: 90, reload: 15 },
  targets: { lcp_target: "img.card-art-com-um-nome-de-classe-bem-comprido", cls_target: null },
};

export const PROFILE = {
  nickname: "WWWWWWWWWWWWWWWWWWWW",
  avatar: null,
  member_since: "2026-11-08T12:00:00Z",
  level: 2,
  dp: 1234,
  next_level: { earned: 450, from: 300, to: 600 },
  record: {
    player: { wins: 120, losses: 80, draws: 3 },
    character: { wins: 14, losses: 30, draws: 0 },
    surrenders: 12,
    streak: 4,
    best_streak: 17,
  },
  characters: { beaten: 3, total: 14, cards: [{ name: "Master of Oz", image: 81866673 }] },
  challenges: { done: 50, total: 102 },
  collection: { owned: 1200, cards: 3548, percent: 33.8 },
  decks: 12,
  avatars: [
    { key: "red", label: "Dormitório vermelho", unlocked: true },
    { key: "yellow", label: "Dormitório amarelo", unlocked: true },
  ],
};

export async function mockApi(page: Page, delay = 0, overrides: Record<string, unknown> = {}) {
  const missing: string[] = [];
  await page.route("**/api/**", async (route) => {
    if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
    const path = new URL(route.request().url()).pathname;
    const data: Record<string, unknown> = {
      "/api/admin/users": [ADMIN_USER],
      "/api/admin/users/2": {
        user: ADMIN_USER,
        decks: [
          { id: 7, name: "Heróis do dormitório vermelho", updated_at: "2026-11-20T15:00:00Z" },
        ],
        collection: { cards: 120, copies: 300 },
        matches: [
          {
            id: 77,
            status: "dueling",
            finish_reason: null,
            started_at: "2026-11-28T14:00:00Z",
            finished_at: null,
            won: null,
            opponent: "Dr. Vellian Crowler",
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
        characters: [
          { name: "Dr. Vellian Crowler", wins: 2, first_win_at: "2026-11-20T15:00:00Z" },
        ],
        actions: [ACTION],
      },
      "/api/admin/settings": [
        setting("rarity_weights", { common: 75, rare: 18, super_rare: 5, ultra_rare: 2 }),
        setting("anti_farm", { short_turns: 3, short_minutes: 2, short_dp: 10, daily_cap: 15000 }),
        ...["shop", "characters", "rooms", "sign_up"].map((key) => setting(key, SWITCH)),
        setting("era_bonus", { percent: 50 }),
      ],
      "/api/admin/bug_reports/12": {
        ...REPORT,
        admin_note: "",
        context: {
          screen: "Duelo · Duel Project",
          route: "/duelo/5",
          app_version: "c9dfa3c",
          browser: "Chrome 131",
          os: "Android 14",
          viewport: "390x844",
          installed: false,
          failed_requests: [],
          console_errors: [],
        },
        user_agent: "Mozilla/5.0 (Linux; Android 14)",
        request_id: "req-10",
        updated_at: "2026-11-28T15:00:00Z",
        closed_at: null,
        match: null,
        history: [],
      },
      "/api/cards": CARDS,
      "/api/cards/1": DETAIL,
      "/api/cards/details": Object.fromEntries(
        CARDS.map((card) => [card.id, { text: DETAIL.text, packs: [], source: "" }]),
      ),
      "/api/packs": PACKS,
      "/api/decks": [{ ...DECK, counts: { main: 40, extra: 0 } }],
      "/api/decks/7": DECK,
      "/api/shop": SHOP,
      "/api/shop/converter": { min: 10, max: 99, cards: [{ card_id: 1, quantity: 12 }] },
      "/api/rooms": [{ ...ROOM, owner: "WWWWWWWWWWWWWWWWWWWW", players: 1 }],
      "/api/rooms/ABC234": ROOM,
      "/api/matches/5": MATCH,
      "/api/characters": { characters: CHARACTERS, starters: [] },
      "/api/characters/recipes": [{ id: "personagem-0", cards: 45, owned: 44 }],
      "/api/characters/personagem-0/recipe": {
        cards: 45,
        owned: 44,
        missing: [{ card_id: 1, quantity: 1, packs: [] }],
      },
      "/api/challenges": {
        done: 1,
        total: 104,
        challenges: CHALLENGES,
        eras: { done: 0, total: 1, challenges: ERA_CHALLENGES },
      },
      "/api/admin/vitals": [VITALS],
      "/api/me/profile": PROFILE,
      "/api/matches/5/replay": {
        id: 5,
        turn: 1,
        turns: 12,
        you: 0,
        players: MATCH.players,
        frames: [{ step: 0, view: { ...MATCH.view, prompt: undefined } }],
      },
    };
    if (path === "/api/session") return route.fallback();
    if (path === "/api/collection") {
      return route.fulfill({
        json: overrides[path] ?? {
          data: [],
          meta: { total: { owned: 0, cards: 3, percent: 0 }, packs: [], eras: NO_PROGRESS },
        },
      });
    }
    if (path === "/api/matches") {
      return route.fulfill({ json: { data: MATCH_LIST, meta: { next: 28, keep_days: 7 } } });
    }
    if (path === "/api/admin/bug_reports") {
      const counts = { new: 1, seen: 0, resolved: 0, discarded: 0 };
      return route.fulfill({ json: { data: [REPORT], meta: { next: null, counts } } });
    }
    if (path === "/api/admin/actions") {
      return route.fulfill({ json: { data: [ACTION], meta: { next: null } } });
    }
    if (path === "/api/realtime/token") {
      return route.fulfill(apiError(503, "O tempo real está desligado."));
    }
    if (path === "/api/shop/seen") return route.fulfill({ status: 204 });
    if (path === "/api/email_verification") return route.fulfill({ status: 204 });
    if (path === "/api/me/dp") {
      return route.fulfill({ json: { data: [DP_MOVEMENT], meta: { next: null } } });
    }
    if (path === "/api/missions") {
      return route.fulfill({
        json: { data: overrides[path] ?? MISSIONS, meta: { hint: "Conta todo duelo." } },
      });
    }
    if (path === "/api/daily_missions") {
      return route.fulfill({
        json: { data: DAILY, meta: { hint: "Missões novas à meia-noite." } },
      });
    }
    const all = { ...data, ...overrides };
    if (path in all) return route.fulfill({ json: { data: all[path] } });
    missing.push(`${route.request().method()} ${path}`);
    return route.fulfill(apiError(503, "Desligado."));
  });
  return missing;
}

const rewardLine = (key: string, label: string, dp: number) => ({ key, label, dp });

export const FINISHED_MATCH = {
  ...MATCH,
  status: "finished",
  winner_team: 0,
  finish_reason: "duel",
  character: "yugi",
  players: [
    { team: 0, nickname: "WWWWWWWWWWWWWWWWWWWW" },
    { team: 1, nickname: "Yugi Muto" },
  ],
  view: {
    ...MATCH.view,
    turn: 8,
    phase: "end",
    waiting_for: undefined,
    prompt: undefined,
    sides: [MATCH.view.sides[0], { ...MATCH.view.sides[1], lp: 0 }],
  },
  rewards: {
    lines: [
      rewardLine("duel", "Prêmio do duelo", 300),
      rewardLine("win", "Prêmio da vitória", 200),
      rewardLine("level", "Nível 99", 198),
      rewardLine("challenges", "Desafios concluídos (17)", 34),
      rewardLine("turns", "8 turnos", 16),
      rewardLine("character", "Vitória contra Yugi Muto", 12070),
      rewardLine("reflected", "700 de dano refletido", 7),
      rewardLine("tribute", "Invocações-Tributo (1)", 4),
      rewardLine("no_special", "Vitória sem Invocação-Especial", 10),
      rewardLine("exact", "Dano exato para zerar o PV", 10),
    ],
    cuts: [rewardLine("cap", "Limite diário de DP alcançado", -150)],
    daily: [rewardLine("daily", "Primeira vitória do dia", 100)],
    level_ups: [rewardLine("level_up", "Subiu para o nível 100", 500)],
    challenges: [{ number: 12, label: "Vença sem usar Invocação-Especial nenhuma vez no duelo" }],
    card: { id: 1, name: "Dark Magician", name_pt: "Mago Negro", image: 46986414 },
    unlocked: { id: "personagem-2", name: "Dr. Vellian Crowler" },
    total: 13299,
    level: 100,
    balance: 112320,
  },
};

export const PAGES: [string, string, boolean | "admin"][] = [
  ["/", "Início", false],
  ["/entrar", "Entrar", false],
  ["/cadastro", "Cadastro", false],
  ["/esqueci-a-senha", "Esqueci a senha", false],
  ["/nova-senha?token=abc", "Senha nova", false],
  ["/verificar-email?token=abc", "Confirmar e-mail", false],
  ["/termos", "Termos", false],
  ["/privacidade", "Privacidade", false],
  ["/pagina-que-nao-existe", "Página que não existe", false],
  ["/", "Início com conta", true],
  ["/jogar", "Jogar", true],
  ["/cartas?carta=1", "Cartas", true],
  ["/colecao", "Coleção", true],
  ["/colecao/pacotes", "Coleção por pacote", true],
  ["/decks", "Decks", true],
  ["/decks/7", "Deck", true],
  ["/loja", "Loja", true],
  ["/loja/conversor", "Conversor", true],
  ["/salas", "Salas", true],
  ["/salas/ABC234", "Sala", true],
  ["/personagens", "Personagens", true],
  ["/perfil", "Perfil", true],
  ["/replays", "Replays", true],
  ["/personagens?duelar=personagem-1", "Personagens com o deck", true],
  ["/duelo/5", "Duelo", true],
  ["/duelo/5/replay", "Replay", true],
  ["/admin", "Admin", "admin"],
  ["/admin/jogadores/2", "Admin: jogador", "admin"],
  ["/admin/jogo", "Admin: jogo", "admin"],
  ["/admin/reports", "Admin: reports", "admin"],
  ["/admin/reports/12", "Admin: report", "admin"],
  ["/admin/historico", "Admin: histórico", "admin"],
  ["/admin/desempenho", "Admin: desempenho", "admin"],
  ["/desafios", "Missões e desafios", true],
  ["/conta", "Conta", true],
];

export type OpenState = {
  name: string;
  path: string;
  overrides?: Record<string, unknown>;
  open: (page: Page) => Promise<void>;
};

const finished = { "/api/matches/5": FINISHED_MATCH };

const LONG_CHAIN = {
  ...MATCH,
  view: {
    ...MATCH.view,
    chain: Array.from({ length: 9 }, (_, index) => ({
      code: index % 2 === 0 ? 46986414 : 83764718,
      link: index + 1,
      controller: index % 2,
      location: 4,
      sequence: 0,
      negated: index === 8,
    })),
  },
};

const PLACE_PROMPT = {
  ...MATCH,
  view: {
    ...MATCH.view,
    prompt: {
      type: "select_place",
      player: 0,
      count: 1,
      flag: 0xffffffff & ~(1 << 0) & ~(1 << 1) & ~(1 << 4),
    },
  },
};

const drawnCard = (id: number, rarity: string) => ({ id, rarity, new: id === 1, rare_slot: false });
export const PURCHASE = {
  "/api/shop": { ...SHOP, balance: 1000 },
  "/api/shop/purchases": {
    balance: 500,
    openings: Array(10).fill([
      drawnCard(1, "common"),
      drawnCard(1, "common"),
      drawnCard(2, "common"),
      drawnCard(2, "rare"),
      { ...drawnCard(1, "ultra_rare"), rare_slot: true },
    ]),
  },
};

export async function buyTen(page: Page) {
  await page.getByRole("button", { name: "Comprar 10 (500 DP)" }).first().click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Ver tudo" })).toBeVisible();
}

const MANY_DECKS = {
  "/api/decks": Array.from({ length: 50 }, (_, index) => ({
    ...DECK,
    id: index + 7,
    name: `Deck com um nome de quarenta letras n.º ${index + 1}`,
    counts: { main: index % 2 ? 40 : 12, extra: 15 },
    valid: index % 2 === 1,
  })),
};
const READY_ROOM = {
  ...ROOM,
  players: [{ ...ROOM.players[0], ready: true, deck_chosen: true, deck_id: 7 }],
};

const OWNED_CARDS = [
  ...CARDS,
  ...Array.from({ length: 30 }, (_, index) => ({
    id: index + 10,
    name: `Black Luster Soldier - Envoy of the Beginning ${index + 1}`,
    name_pt: `Soldado do Lustro Negro - Emissário do Princípio ${index + 1}`,
    card_type: ["Monster", "Spell", "Trap"][index % 3],
    monster_types: index === 27 ? ["Fusion"] : [],
  })),
];

const BUILD = {
  "/api/cards": OWNED_CARDS,
  "/api/collection": {
    data: OWNED_CARDS.map((card) => ({ card_id: card.id, quantity: 3 })),
    meta: { total: { owned: 33, cards: 33, percent: 100 }, packs: [] },
  },
  "/api/decks/7": { ...DECK, cards: DECK.cards.slice(0, 1) },
  "/api/decks/build": {
    cards: OWNED_CARDS.map((card) => ({
      card_id: card.id,
      section: card.id === 37 ? "extra" : "main",
      quantity: 1,
      destiny: false,
    })),
    matching: 4,
    weak: true,
    stuck: [10],
    missing: [11, 12, 13],
  },
};

const buildDeck = async (page: Page) => {
  await page.getByRole("button", { name: "Montar deck automático" }).click();
  await page.getByRole("button", { name: "Mago Negro" }).click();
  await expect(page.getByRole("button", { name: "Criar este deck" })).toBeVisible();
};

export const STATES: OpenState[] = [
  {
    name: "Montar deck automático escolhendo a carta",
    path: "/decks",
    overrides: BUILD,
    open: async (page) => {
      await page.getByRole("button", { name: "Montar deck automático" }).click();
      await expect(page.getByRole("button", { name: "Mostrar mais" })).toBeAttached();
    },
  },
  {
    name: "Montar deck automático com o deck pronto e todos os avisos",
    path: "/decks",
    overrides: BUILD,
    open: buildDeck,
  },
  {
    name: "Deck completado sozinho, com os avisos e o Desfazer",
    path: "/decks/7",
    overrides: BUILD,
    open: async (page) => {
      await page.getByRole("button", { name: "Completar sozinho" }).click();
      await expect(page.getByRole("list", { name: "O que saber deste deck" })).toBeVisible();
    },
  },
  { name: "Pacote sendo aberto", path: "/loja", overrides: PURCHASE, open: buyTen },
  {
    name: "Compra de 10 pacotes com todas as cartas à vista",
    path: "/loja",
    overrides: PURCHASE,
    open: async (page) => {
      await buyTen(page);
      await page.getByRole("button", { name: "Ver tudo" }).click();
      await expect(page.getByRole("list", { name: "Cartas da compra" })).toBeVisible();
    },
  },
  {
    name: "Fim do duelo com o resultado aberto",
    path: "/duelo/5",
    overrides: finished,
    open: (page) => expect(page.getByRole("dialog", { name: "Você venceu!" })).toBeVisible(),
  },
  {
    name: "Fim do duelo com a mesa à vista",
    path: "/duelo/5",
    overrides: finished,
    open: async (page) => {
      await page.getByRole("button", { name: "Ver a mesa" }).click();
      await expect(page.getByRole("button", { name: "Ver o resultado" })).toBeVisible();
    },
  },
  {
    name: "Duelo com uma corrente de 9 elos",
    path: "/duelo/5",
    overrides: { "/api/matches/5": LONG_CHAIN },
    open: (page) =>
      expect(page.getByRole("list", { name: /^Corrente com 9 elos/ }).first()).toBeVisible(),
  },
  {
    name: "Duelo escolhendo a zona na mesa",
    path: "/duelo/5",
    overrides: { "/api/matches/5": PLACE_PROMPT },
    open: async (page) => {
      await page.getByRole("button", { name: "Ver a mesa" }).click();
      await expect(page.getByRole("button", { name: /\(sugerida\)$/ })).toBeVisible();
    },
  },
  {
    name: "Deck com o baú aberto",
    path: "/decks/7",
    open: async (page) => {
      const chest = page.getByRole("button", { name: "Baú", exact: true });
      if (await chest.isVisible()) await chest.click();
      await expect(page.getByRole("searchbox").first()).toBeVisible();
    },
  },
  {
    name: "Deck com a carta aberta no painel",
    path: "/decks/7",
    open: async (page) => {
      await page
        .getByRole("list", { name: /^Monstros/ })
        .getByRole("button", { name: /^Mago Negro/ })
        .click();
      await expect(page.getByRole("button", { name: "Tirar uma" }).first()).toBeVisible();
    },
  },
  {
    name: "Deck com a carta do Extra aberta no painel",
    path: "/decks/7",
    open: async (page) => {
      await page
        .getByRole("list", { name: /^Fusão/ })
        .getByRole("button", { name: /^Elemental HERO/ })
        .click();
      await expect(page.getByRole("button", { name: "Tirar uma" }).first()).toBeVisible();
    },
  },
  {
    name: "Copiar deck de personagem",
    path: "/decks",
    open: async (page) => {
      await page.getByRole("button", { name: "Copiar deck de personagem" }).click();
      await expect(page.getByRole("button", { name: "Criar o deck" })).toBeEnabled();
    },
  },
  {
    name: "Sala com o jogador pronto",
    path: "/salas/ABC234",
    overrides: { ...MANY_DECKS, "/api/rooms/ABC234": READY_ROOM },
    open: (page) => expect(page.getByRole("button", { name: "Não estou pronto" })).toBeVisible(),
  },
  {
    name: "Sala escolhendo entre 50 decks",
    path: "/salas/ABC234",
    overrides: MANY_DECKS,
    open: async (page) => {
      await page.getByRole("button", { name: "Trocar deck" }).click();
      await expect(page.getByRole("dialog").getByRole("radio")).toHaveCount(50);
      await page.getByRole("radio").first().check();
      await expect(page.getByRole("button", { name: "Usar este deck" })).toBeDisabled();
    },
  },
  {
    name: "Deck testando a mão",
    path: "/decks/7",
    open: async (page) => {
      await page.getByRole("button", { name: "Testar mão" }).click();
      await expect(page.getByRole("dialog", { name: "Testar mão" })).toBeVisible();
    },
  },
  {
    name: "Duelo com as ações da carta da mão",
    path: "/duelo/5",
    open: async (page) => {
      await page.getByRole("list", { name: "Sua mão" }).getByRole("button").first().click();
      await expect(page.getByRole("dialog")).toBeVisible();
    },
  },
];
