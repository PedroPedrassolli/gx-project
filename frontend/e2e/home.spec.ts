import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, mockSession, apiError, PASSWORD, PLAYER } from "./support.ts";

test.beforeEach(async ({ page }) => mockSession(page));

async function mockHomeApi(page: Page) {
  const data: Record<string, unknown> = {
    "/api/characters": {
      characters: [
        {
          id: "chumley",
          position: 1,
          name: "Chumley",
          description: "Coalas.",
          group: { id: "alunos", name: "Alunos" },
          deck: "",
          level: 2,
          bonus: 60,
          wins: 1,
          status: "beaten",
        },
        {
          id: "syrus",
          position: 2,
          name: "Syrus",
          description: "Veículos que se fundem em máquinas maiores.",
          group: { id: "alunos", name: "Alunos" },
          deck: "",
          level: 3,
          bonus: 120,
          signature: {
            id: 9,
            name: "Super Vehicroid Jumbo Drill",
            name_pt: "Super Veicroide Perfuratriz Gigante",
            image: 36256625,
          },
          wins: 0,
          status: "unlocked",
        },
      ],
    },
    "/api/challenges": { done: 12, total: 102, challenges: [] },
    "/api/shop": {
      balance: 1234,
      level: 2,
      packs: [
        {
          id: 1,
          name: "Beginner Monsters",
          price: 50,
          cards_per_pack: 5,
          available: true,
          hint: null,
          new: true,
        },
      ],
    },
  };
  await page.route("**/api/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/session") return route.fallback();
    if (path === "/api/collection") {
      return route.fulfill({
        json: {
          data: [],
          meta: { total: { owned: 54, cards: 3484, percent: 1.5 }, packs: [], eras: [] },
        },
      });
    }
    if (path in data) return route.fulfill({ json: { data: data[path] } });
    return route.fulfill(apiError(503, "Desligado."));
  });
}

test("sem conta, o início convida a criar conta e mostra o jogo", async ({ page }) => {
  await page.goto("/");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1, name: "Duel Project" })).toBeVisible();
  await expect(main.getByRole("heading", { name: "Andamento" })).toHaveCount(0);
  await expect(main.getByRole("link", { name: "Criar conta" })).toHaveAttribute(
    "href",
    "/cadastro",
  );
  await expect(main.getByRole("link", { name: "Entrar" })).toHaveAttribute("href", "/entrar");
  await expect(main.getByRole("link", { name: "Ver as cartas" })).toHaveAttribute(
    "href",
    "/cartas",
  );
  await expect(
    main.getByRole("heading", { level: 2, name: "Contra os personagens" }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Criar conta" }),
  ).toHaveAttribute("href", "/cadastro");
});

test("com conta, o início mostra o próximo personagem, o progresso e a loja", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await mockHomeApi(page);
  await page.goto("/");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1, name: "Olá, JadenYuki" })).toBeVisible();
  await expect(
    main.getByRole("heading", { level: 2, name: "Próximo desafiante: Syrus" }),
  ).toBeVisible();
  await expect(
    main.getByText("A primeira vitória dá a carta Super Veicroide Perfuratriz Gigante."),
  ).toBeVisible();
  await expect(main.getByRole("link", { name: "Duelar contra Syrus" })).toHaveAttribute(
    "href",
    "/personagens?duelar=syrus",
  );
  await expect(main.getByRole("link", { name: /Coleção\s*54\s*de 3\.484 cartas/ })).toHaveAttribute(
    "href",
    "/colecao",
  );
  await expect(
    main.getByRole("link", { name: /Desafios\s*12\s*de 102 concluídos/ }),
  ).toHaveAttribute("href", "/desafios");
  await expect(main.getByRole("link", { name: /1 pacote novo na loja/ })).toHaveAttribute(
    "href",
    "/loja",
  );
  await expect(page.getByRole("link", { name: "Criar conta" })).toHaveCount(0);
  await expect(
    page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Jogar" }),
  ).toHaveAttribute("href", "/jogar");
});

const PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

test("com conta, o início tem o herói largo, o progresso ao lado e um atalho com arte para cada seção, 2 por linha no celular", async ({
  page,
}) => {
  await page.route("https://gx-project-imagens.pages.dev/**", (route) =>
    route.fulfill({ contentType: "image/png", body: PIXEL }),
  );
  await mockSession(page, { loggedIn: true });
  await mockHomeApi(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const shortcuts = page.getByRole("navigation", { name: "Seções do jogo" }).getByRole("link");
  await expect(shortcuts).toHaveText([/^Jogar/, /^Decks/, /^Coleção/, /^Loja/]);
  expect(
    await shortcuts.evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
  ).toEqual(["/jogar", "/decks", "/colecao", "/loja"]);
  await expect(shortcuts.first()).toHaveClass(/frame-effect/);
  await expect(shortcuts.nth(1)).toHaveClass(/frame-spell/);
  await expect(page.locator(".home-hero .hero-name")).toHaveText("Syrus");

  const hero = page.locator(".home-hero");
  await expect(hero.locator(".hero-backdrop")).toHaveCSS("position", "absolute");
  const gapUnderActions = async () => {
    const heroBox = await hero.boundingBox();
    const actionsBox = await hero.locator(".hero-actions").boundingBox();
    return (
      (heroBox?.y ?? 0) + (heroBox?.height ?? 0) - (actionsBox?.y ?? 0) - (actionsBox?.height ?? 0)
    );
  };
  expect(await gapUnderActions()).toBeLessThan(48);

  for (const image of [
    hero.locator(".hero-backdrop img"),
    hero.locator(".hero-card img"),
    shortcuts.first().locator("img"),
  ]) {
    await expect(image).toHaveAttribute("srcset", /\/cards\/g\/\d+\.webp 813w/);
    await expect(image).toHaveAttribute("sizes", /rem/);
  }

  const side = page.locator(".home-side");
  const heroBox = await hero.boundingBox();
  const sideBox = await side.boundingBox();
  expect(sideBox?.x ?? 0).toBeGreaterThan((heroBox?.x ?? 0) + (heroBox?.width ?? 0));
  expect(sideBox?.y ?? 0).toBe(heroBox?.y ?? -1);

  const rows = async () =>
    new Set(
      await shortcuts.evaluateAll((links) => links.map((link) => link.getBoundingClientRect().top)),
    ).size;
  expect(await rows()).toBe(1);
  await page.setViewportSize({ width: 360, height: 800 });
  expect(await rows()).toBe(2);
  const phoneHero = await hero.boundingBox();
  const phoneSide = await side.boundingBox();
  expect(phoneSide?.y ?? 0).toBeGreaterThan((phoneHero?.y ?? 0) + (phoneHero?.height ?? 0));
  expect(await gapUnderActions()).toBeLessThan(32);
  const allBots = hero.getByRole("link", { name: "Todos os bots" });
  await expect(allBots).toHaveAttribute("href", "/personagens");
  for (const action of await hero.locator(".hero-actions a").all()) {
    const box = await action.boundingBox();
    expect(box && box.x >= 0 && box.x + box.width <= 360).toBe(true);
  }
  await expectAccessible(page);
});

test("no computador, o menu marca a página atual com um traço dourado embaixo do nome", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const current = page
    .getByRole("navigation", { name: "Principal" })
    .getByRole("link", { name: "Início" });
  await expect(current).toHaveAttribute("aria-current", "page");
  await expect(current).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  const line = await current.evaluate((link) => {
    const mark = getComputedStyle(link, "::before");
    return { color: mark.backgroundColor, height: mark.height };
  });
  expect(line).toEqual({ color: "rgb(114, 98, 226)", height: "3px" });
});

const SNAPSHOT = "gx-tela-inicial";

const storedSnapshot = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), SNAPSHOT);

test("com o resumo guardado, o início aparece sem esperar a API e depois se atualiza", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  await mockHomeApi(page);
  await page.goto("/");
  await expect(page.getByRole("link", { name: /1 pacote novo na loja/ })).toBeVisible();
  await expect
    .poll(() => storedSnapshot(page))
    .toMatchObject({
      user: 1,
      nickname: "JadenYuki",
      collection: { owned: 54, cards: 3484 },
      challenges: { done: 12, total: 102 },
      shop: { balance: 1234, newPacks: 1 },
    });

  await page.route("**/api/collection", (route) =>
    route.fulfill({
      json: {
        data: [],
        meta: { total: { owned: 60, cards: 3484, percent: 1.7 }, packs: [], eras: [] },
      },
    }),
  );
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/**", async (route) => {
    await held;
    await route.fallback();
  });
  await page.addInitScript(() => {
    new MutationObserver(() => {
      if (document.body?.textContent?.includes("Carregando…")) {
        document.documentElement.dataset.sawLoading = "sim";
      }
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });
  await page.reload();

  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1, name: "Olá, JadenYuki" })).toBeVisible();
  await expect(
    main.getByRole("heading", { level: 2, name: "Próximo desafiante: Syrus" }),
  ).toBeVisible();
  await expect(main.getByRole("link", { name: /Coleção\s*54\s*de 3\.484 cartas/ })).toBeVisible();
  await expect(main.getByRole("link", { name: /Desafios\s*12\s*de 102 concluídos/ })).toBeVisible();
  await expect(main.getByText("Você tem 1.234 DP para gastar.")).toBeVisible();

  release();
  await expect(main.getByRole("link", { name: /Coleção\s*60\s*de 3\.484 cartas/ })).toBeVisible();
  await expect(page.getByRole("banner").getByText("1.234 DP")).toBeVisible();
  await expect(page.locator("html")).not.toHaveAttribute("data-saw-loading", "sim");
  await expect.poll(async () => (await storedSnapshot(page))?.collection?.owned).toBe(60);
  await expectAccessible(page);
});

test("com a sessão vencida, o resumo some e o início volta a ser o de visitante", async ({
  page,
}) => {
  await page.goto("/termos");
  await page.evaluate(
    (key) =>
      localStorage.setItem(
        key,
        JSON.stringify({ user: 1, nickname: "JadenYuki", savedAt: Date.now(), characters: [] }),
      ),
    SNAPSHOT,
  );
  await page.goto("/");

  await expect(page.getByRole("main").getByRole("link", { name: "Criar conta" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Olá, JadenYuki" })).toHaveCount(0);
  await expect.poll(() => storedSnapshot(page)).toBeNull();
});

test("entrar com outra conta apaga o resumo da conta anterior", async ({ page }) => {
  await page.goto("/entrar");
  await page.evaluate(
    (key) =>
      localStorage.setItem(
        key,
        JSON.stringify({ user: 2, nickname: "Chazz", savedAt: Date.now(), characters: [] }),
      ),
    SNAPSHOT,
  );
  await page.getByLabel("E-mail").fill(PLAYER.email);
  await page.getByLabel("Senha", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar" }).click();

  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { level: 1, name: "Olá, JadenYuki" })).toBeVisible();
  await expect(page.getByText("Chazz")).toHaveCount(0);
  expect(await storedSnapshot(page)).toBeNull();
});

test("com um duelo aberto, o início leva de volta à mesa (sem repetir o aviso do topo)", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true, duel: { match_id: 5, room_code: null } });
  await mockHomeApi(page);
  await page.goto("/");
  const main = page.getByRole("main");
  await expect(
    main.getByRole("heading", { level: 2, name: "Você tem um duelo em andamento" }),
  ).toBeVisible();
  await expect(main.getByRole("link", { name: "Voltar para a mesa" })).toHaveAttribute(
    "href",
    "/duelo/5",
  );
  await expect(page.getByRole("link", { name: "Voltar para a mesa" })).toHaveCount(1);

  const text = main.getByText("O computador espera: esse duelo não tem limite de tempo.");
  const above = await text.boundingBox();
  const button = await main.getByRole("link", { name: "Voltar para a mesa" }).boundingBox();
  expect(above && button && button.y - (above.y + above.height) >= 12).toBe(true);

  await mockSession(page, { loggedIn: true, duel: { match_id: 5, room_code: "ABC234" } });
  await page.reload();
  await expect(main.getByText(/Se a sala tem limite de tempo, ele continua/)).toBeVisible();
});

test("no computador, a coluna da direita termina na mesma linha do destaque", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await mockHomeApi(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Duelar contra Syrus" })).toBeVisible();

  const [hero, last] = await Promise.all(
    [".home-hero", ".home-stat:last-child"].map((part) => page.locator(part).boundingBox()),
  );
  expect(hero && last && Math.abs(hero.y + hero.height - last.y - last.height) < 1).toBe(true);
});

test("o início passa no axe sem violações, com e sem conta", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Entrar" }),
  ).toBeVisible();
  await expectAccessible(page);

  await mockSession(page, { loggedIn: true });
  await mockHomeApi(page);
  await page.reload();
  await expect(page.getByRole("link", { name: "Duelar contra Syrus" })).toBeVisible();
  await expectAccessible(page);
});

test("no celular, o menu é a barra de abas embaixo, com a aba atual marcada", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const menu = page.getByRole("navigation", { name: "Principal" });
  const box = await menu.boundingBox();
  expect(Math.round((box?.y ?? 0) + (box?.height ?? 0))).toBe(844);
  await expect(menu.getByRole("link", { name: "Início" })).toHaveAttribute("aria-current", "page");

  await menu.getByRole("link", { name: "Jogar" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Jogar" })).toBeVisible();
  await expect(menu.getByRole("link", { name: "Jogar" })).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("main").getByRole("link", { name: "Ver os personagens" }),
  ).toHaveAttribute("href", "/personagens");
  await expect(
    page.getByRole("main").getByRole("link", { name: "Criar ou entrar" }),
  ).toHaveAttribute("href", "/salas");
  await expectAccessible(page);
});

test("o menu marca a página atual", async ({ page }) => {
  await page.goto("/cartas");
  await expect(
    page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Cartas" }),
  ).toHaveAttribute("aria-current", "page");
});

test("o rodapé não fala do código-fonte; só a página de termos, pela AGPL", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("contentinfo").getByRole("link", { name: /código-fonte/i }),
  ).toHaveCount(0);
  await page.goto("/termos");
  await expect(page.getByRole("main").getByRole("link", { name: "código-fonte" })).toHaveAttribute(
    "href",
    "https://github.com/PedroPedrassolli/duel-project",
  );
});
