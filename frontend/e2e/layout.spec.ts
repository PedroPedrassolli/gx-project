import { expect, test, type Page } from "@playwright/test";
import { mockSession } from "./support.ts";

// Todas as páginas, do celular de 320 ao computador: nada mais largo que a tela, o menu do
// topo numa linha só, a marca e a conta sem se sobrepor e nenhum painel parado mais alto que
// a tela sem rolar (pedido do Pedro: nada de quebra de layout de um aparelho para o outro).
const WIDTHS = [320, 390, 768, 1024, 1280];

const CARDS = [
  { id: 1, code: 46986414, name: "Dark Magician", name_pt: "Mago Negro", card_type: "Monster" },
  { id: 2, code: 83764718, name: "Monster Reborn", name_pt: "Renascer do Monstro" },
  { id: 3, name: "Elemental HERO Flame Wingman", card_type: "Monster" },
];
const DETAIL = {
  ...CARDS[0],
  text: "O mago definitivo em termos de ataque e defesa. ".repeat(12),
  packs: Array.from({ length: 20 }, (_, index) => ({ id: index + 1, rarity: "common" })),
};
const PACKS = Array.from({ length: 20 }, (_, index) => ({
  id: index + 1,
  name: `Pacote com um nome bem comprido ${index + 1}`,
  position: index + 1,
  card_count: 3,
  cover: 1,
  cover_image: 46986414,
}));
// A loja: um pacote liberado, sem DP para comprar 10, e um bloqueado com a barra.
const SHOP = {
  balance: 120,
  level: 3,
  packs: PACKS.slice(0, 4).map((pack, index) => ({
    id: pack.id,
    name: pack.name,
    price: 50,
    cards_per_pack: 5,
    available: index % 2 === 0,
    hint:
      index % 2 === 0
        ? null
        : "Tenha 50% das cartas de Pacote com um nome bem comprido 1 (você tem 12%).",
    progress: index % 2 === 0 ? null : 24,
    new: index === 0,
  })),
};
// Os três jeitos de um personagem aparecer, com nome e descrição longos.
const CHARACTERS = (["beaten", "unlocked", "locked"] as const).map((status, index) => ({
  id: `personagem-${index}`,
  position: index + 1,
  name: "Dr. Vellian Crowler",
  description: "O professor. Engrenagens antigas e monstros enormes que esmagam qualquer defesa.",
  group: {
    id: index < 2 ? "alunos" : "lendas",
    name: index < 2 ? "Alunos da Academia" : "Lendas de Duel Monsters",
  },
  deck: "Medieval Ages",
  bonus: 840,
  wins: status === "beaten" ? 12 : 0,
  status,
  unlock_hint: status === "locked" ? "Vença Dr. Vellian Crowler para liberar." : undefined,
  signature: { id: 1, name: "Ancient Gear Golem", image: 83104731 },
}));
const SIDE = {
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
const MATCH = {
  id: 5,
  status: "dueling",
  winner_team: null,
  seq: 3,
  you: 0,
  players: [
    { team: 0, nickname: "JadenYuki" },
    { team: 1, nickname: "SyrusTruesdale" },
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
const ROOM = {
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
  players: [{ seat: 0, user_id: 1, nickname: "JadenYuki", ready: false, deck_chosen: false }],
};
// O deck com cartas no Main e no Extra: a grade, os botões e o Destiny em toda largura.
const DECK = {
  id: 7,
  name: "Heróis",
  updated_at: "2026-11-14T12:00:00Z",
  cards: [
    { card_id: 1, section: "main", quantity: 3, destiny: true },
    { card_id: 2, section: "main", quantity: 1, destiny: false },
    { card_id: 3, section: "extra", quantity: 1, destiny: false },
  ],
  errors: [],
};

const MATCH_LIST = [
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

// Uma resposta para cada rota da API que as páginas pedem.
const ADMIN_USER = {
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
const SWITCH = { enabled: true, message: "" };
const setting = (key: string, value: object) => ({
  key,
  value,
  default: value,
  version: 1,
  changed_by: "Crowler",
  changed_at: "2026-11-28T15:00:00Z",
});
const REPORT = {
  id: 12,
  state: "new",
  reason: "card_rules",
  note: "O efeito não ativou quando o monstro foi destruído em batalha. ".repeat(4),
  route: "/duelo/5",
  card: { id: 1, name: "Elemental HERO Flame Wingman" },
  user: { id: 3, nickname: "WWWWWWWWWWWWWWWWWWWW" },
  created_at: "2026-11-28T15:00:00Z",
};
const ACTION = {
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

async function mockApi(page: Page, delay = 0) {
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
      ],
      "/api/admin/bug_reports/12": {
        ...REPORT,
        admin_note: "",
        context: {
          screen: "Duelo · GX Project",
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
      "/api/packs": PACKS,
      "/api/decks": [{ ...DECK, counts: { main: 40, extra: 0 } }],
      "/api/decks/7": DECK,
      "/api/shop": SHOP,
      "/api/shop/converter": { min: 10, max: 99, cards: [{ card_id: 1, quantity: 12 }] },
      "/api/rooms": [{ ...ROOM, owner: "JadenYuki", players: 1 }],
      "/api/rooms/ABC234": ROOM,
      "/api/matches/5": MATCH,
      "/api/characters": { characters: CHARACTERS },
      "/api/me/profile": {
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
        avatars: [{ key: "red", label: "Dormitório vermelho", unlocked: true }],
      },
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
        json: { data: [], meta: { total: { owned: 0, cards: 3, percent: 0 }, packs: [] } },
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
    if (path in data) return route.fulfill({ json: { data: data[path] } });
    return route.fulfill({ status: 503, json: { error: { status: 503, message: "Desligado." } } });
  });
}

// O que o verificador acusa numa página, já aberta na largura certa.
function problems(page: Page) {
  return page.evaluate(() => {
    const found: string[] = [];
    const root = document.documentElement;
    if (root.scrollWidth > root.clientWidth) found.push("página mais larga que a tela");
    for (const element of document.querySelectorAll<HTMLElement>("*")) {
      const style = getComputedStyle(element);
      const tall =
        style.position === "sticky" && element.getBoundingClientRect().height > innerHeight;
      if (tall && !["auto", "scroll"].includes(style.overflowY))
        found.push(`painel parado mais alto que a tela: ${element.className}`);
    }
    // Um <dialog> fechado não aparece: uma classe com display (como a de outra tela com o
    // mesmo nome) tirava o "display: none" do navegador e deixava uma caixa vazia na mesa.
    for (const dialog of document.querySelectorAll("dialog:not([open])")) {
      if (getComputedStyle(dialog).display !== "none")
        found.push(`diálogo fechado aparecendo: ${dialog.className}`);
    }
    const rows = new Set(
      [...document.querySelectorAll(".mainnav a")].map((link) =>
        Math.round(link.getBoundingClientRect().top),
      ),
    );
    if (rows.size > 1) found.push("menu do topo em mais de uma linha");
    const brand = document.querySelector(".topbar .brand")?.getBoundingClientRect();
    const account = document.querySelector(".topbar .account")?.getBoundingClientRect();
    if (brand && account && Math.abs(brand.top - account.top) < 8 && brand.right > account.left)
      found.push("marca e conta se sobrepõem");
    const report = document.querySelector(".report-button")?.getBoundingClientRect();
    if (report) {
      scrollTo(0, root.scrollHeight);
      const targets = "a[href], button, input, select, textarea, summary, img, [tabindex='0']";
      for (const element of document.querySelectorAll(targets)) {
        if (element.closest(".report-button") || element.closest("dialog")?.matches(":modal"))
          continue;
        const box = element.getBoundingClientRect();
        const covered =
          box.width > 0 &&
          box.left < report.right &&
          box.right > report.left &&
          box.top < report.bottom &&
          box.bottom > report.top;
        if (covered) found.push(`botão de report em cima de: ${element.outerHTML.slice(0, 60)}`);
      }
      const footer = document.querySelector(".site-footer")?.getBoundingClientRect();
      if (footer && footer.bottom > report.top) found.push("rodapé embaixo do botão de report");
    }
    return found;
  });
}

const PAGES: [string, string, boolean | "admin"][] = [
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
];

type Insets = { top: number; bottom: number; left: number; right: number };

function outsideSafeArea(page: Page, insets: Insets) {
  return page.evaluate(({ top, bottom, left, right }) => {
    const found: string[] = [];
    const fixed = (element: Element) =>
      [...Array(20)].reduce<Element | null>(
        (node) => (node && getComputedStyle(node).position !== "fixed" ? node.parentElement : node),
        element,
      ) !== null;
    const targets = "a[href], button, input, select, textarea, summary, h1, h2, p, img";
    for (const element of document.querySelectorAll(targets)) {
      const box = element.getBoundingClientRect();
      if (box.width < 2 || box.height < 2 || element.closest(".skip-link")) continue;
      const name = `${element.tagName.toLowerCase()} "${element.textContent?.trim().slice(0, 30)}"`;
      if (box.left < left - 1 || box.right > innerWidth - right + 1)
        found.push(`${name} embaixo do notch`);
      if (box.top + scrollY < top - 1) found.push(`${name} embaixo da barra de status`);
      if (fixed(element) && box.bottom > innerHeight - bottom + 1)
        found.push(`${name} embaixo da barra de gesto`);
    }
    const duel = document.querySelector(".duel-page")?.getBoundingClientRect();
    if (duel && duel.bottom > innerHeight - bottom + 1)
      found.push("mesa embaixo da barra de gesto");
    return found;
  }, insets);
}

const NOTCHED: [number, number, Insets][] = [
  [390, 844, { top: 47, bottom: 34, left: 0, right: 0 }],
  [844, 390, { top: 0, bottom: 21, left: 47, right: 47 }],
];

test("no iPhone com notch e barra de gesto, nada fica embaixo delas", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await mockApi(page);
  const cdp = await page.context().newCDPSession(page);
  for (const [width, height, insets] of NOTCHED) {
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets });
    await page.setViewportSize({ width, height });
    for (const path of ["/", "/jogar", "/decks/7", "/duelo/5"]) {
      await page.goto(path);
      await expect(page.locator("main h1").first()).toBeAttached();
      await page.waitForLoadState("networkidle");
      const where = `${path} em ${width}x${height}`;
      expect(await problems(page), where).toEqual([]);
      expect(await outsideSafeArea(page, insets), where).toEqual([]);
    }
  }
});

function recordViolations(page: Page) {
  return page.addInitScript(() => {
    const seen: string[] = [];
    Object.assign(window, { violations: seen });
    document.addEventListener("securitypolicyviolation", (event) =>
      seen.push(`${event.effectiveDirective} ${event.blockedURI}`),
    );
  });
}

const violations = (page: Page) =>
  page.evaluate(() => (window as unknown as { violations: string[] }).violations);

for (const [path, name, account] of PAGES) {
  test(`${name} fica inteira em todas as larguras, sem violar a CSP`, async ({ page }) => {
    await mockSession(page, { loggedIn: account !== false, admin: account === "admin" });
    await mockApi(page);
    await recordViolations(page);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      await expect(page.locator("main h1").first()).toBeAttached();
      await page.waitForLoadState("networkidle");
      expect(await problems(page), `${name} em ${width}px`).toEqual([]);
      expect(await violations(page), `${name} em ${width}px`).toEqual([]);
    }
  });
}

test("com conta, nenhuma página pula enquanto os dados chegam (CLS até 0,1)", async ({ page }) => {
  test.setTimeout(120_000);
  await mockSession(page, { loggedIn: true });
  await mockApi(page, 400);
  await page.addInitScript(() => {
    const shifts = { total: 0 };
    Object.assign(window, { shifts });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & {
        value: number;
        hadRecentInput: boolean;
      })[]) {
        if (!entry.hadRecentInput) shifts.total += entry.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [path, name, account] of PAGES) {
    if (account !== true) continue;
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(300);
    const shift = await page.evaluate(
      () => (window as unknown as { shifts: { total: number } }).shifts.total,
    );
    expect(shift, name).toBeLessThanOrEqual(0.1);
  }
});
