import { expect, test, type Locator, type Page } from "@playwright/test";
import { mockSession, PLAYER } from "./support.ts";
import { CARDS, CHARACTERS, PROFILE, PURCHASE, buyTen, mockApi } from "./layoutMocks.ts";
import { ERA_DATA } from "./eraMocks.ts";
import { expectLoaded, layoutProblems } from "./layoutCheck.ts";

const LONG_NAME = "W".repeat(20);

async function open(page: Page, path: string, overrides: Record<string, unknown> = {}) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mockSession(page, { loggedIn: true });
  const missing = await mockApi(page, 0, overrides);
  await page.goto(path);
  await expectLoaded(page, missing);
}

const rows = (items: Locator) =>
  items.evaluateAll((elements) => {
    const tops = elements.map((element) => Math.round(element.getBoundingClientRect().top));
    return [...new Set(tops)].map((top) => tops.filter((other) => other === top).length);
  });

const heights = (items: Locator) =>
  items.evaluateAll((elements) => [
    ...new Set(elements.map((element) => Math.round(element.getBoundingClientRect().height))),
  ]);

const textOffCenter = (button: Locator) =>
  button.evaluate((element) => {
    const text = document.createRange();
    text.selectNodeContents(element);
    const [line, box] = [text.getBoundingClientRect(), element.getBoundingClientRect()];
    return Math.abs(line.left + line.width / 2 - (box.left + box.width / 2));
  });

test("apelido comprido quebra no Início e encurta na barra do topo", async ({ page }) => {
  await mockApi(page);
  await page.route("**/api/session", (route) =>
    route.fulfill({
      json: { user: { ...PLAYER, role: "admin", nickname: LONG_NAME }, csrf_token: "t" },
    }),
  );
  for (const width of [320, 390, 480, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(LONG_NAME);
    expect(await layoutProblems(page), `${width}px`).toEqual([]);
  }
});

const group = (size: number) => {
  const id = { id: "grupo", name: "Rivais e vilões", short: "Rivais" };
  return Array.from({ length: size }, (_, index) => ({
    ...CHARACTERS[0],
    id: `rival-${index}`,
    position: index + 1,
    group: id,
  }));
};

for (const [size, expected] of [
  [4, { 390: [2, 2], 768: [2, 2], 1024: [4], 1440: [4] }],
  [5, { 768: [3, 2], 1024: [5], 1440: [5] }],
] as const) {
  test(`grupo de ${size} personagens não deixa um cartão sozinho na linha`, async ({ page }) => {
    await open(page, "/personagens", {
      "/api/characters": { characters: group(size), starters: [] },
    });
    for (const [width, lines] of Object.entries(expected)) {
      await page.setViewportSize({ width: Number(width), height: 800 });
      expect(await rows(page.locator(".characters > li")), `${width}px`).toEqual(lines);
    }
  });
}

test("no celular, o quinto personagem ocupa a linha inteira", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page, "/personagens", { "/api/characters": { characters: group(5), starters: [] } });
  const width = (item: Locator) => item.evaluate((element) => element.clientWidth);
  const cards = page.locator(".characters > li");
  expect(await width(cards.last())).toBeGreaterThan(1.9 * (await width(cards.first())));
});

test("no celular, a aba do grupo aberto aparece inteira", async ({ page }) => {
  const characters = ["Alunos", "Cavaleiros", "Rivais", "Professores", "Chefes"].map(
    (short, index) => ({
      ...CHARACTERS[0],
      id: `rival-${index}`,
      group: { id: short, name: short, short },
      status: index < 4 ? "beaten" : "unlocked",
    }),
  );
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page, "/personagens", { "/api/characters": { characters, starters: [] } });
  await expect(page.getByRole("button", { name: /^Chefes/ })).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 768, height: 900 });
  expect(await rows(page.locator(".group-tabs button"))).toEqual([3, 2]);
});

for (const [width, height] of [
  [844, 390],
  [1024, 768],
] as const) {
  test(`o pacote aberto não rola para o lado em ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, "/loja", PURCHASE);
    await buyTen(page);
    const dialog = page.getByRole("dialog");
    await page.mouse.move(width / 2, height / 2);
    await page.mouse.wheel(200, 0);
    await page.waitForTimeout(200);
    expect(await dialog.evaluate((element) => element.scrollLeft)).toBe(0);
  });
}

test("os botões dos 10 pacotes da compra ficam em linhas iguais", async ({ page }) => {
  await open(page, "/loja", PURCHASE);
  await buyTen(page);
  await page.getByRole("button", { name: "Ver tudo" }).click();
  const packs = page.getByRole("navigation", { name: "Pacotes da compra" }).getByRole("listitem");
  for (const [width, lines] of [
    [390, [2, 2, 2, 2, 2]],
    [1280, [5, 5]],
  ] as const) {
    await page.setViewportSize({ width, height: 800 });
    expect(await rows(packs), `${width}px`).toEqual(lines);
  }
});

test("no celular, as 7 cores de verso ficam em 4 e 3", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page, "/decks/7");
  await page.getByRole("button", { name: "Verso" }).click();
  const colors = page.getByRole("group", { name: "Cores" }).getByRole("listitem");
  expect(await rows(colors)).toEqual([4, 3]);
});

test("ao lado do deck, o baú mostra os filtros e as épocas por inteiro", async ({ page }) => {
  await open(page, "/decks/7", ERA_DATA);
  const chest = page.locator(".chest");
  for (const width of [960, 1024, 1280, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(chest.getByRole("button", { name: "Arc-V" })).toBeVisible();
    const hidden = await chest.evaluate((element) => element.scrollWidth - element.clientWidth);
    expect(hidden, `${width}px`).toBe(0);
  }
});

test("os avatares trancados têm todos a mesma altura", async ({ page }) => {
  const names = ["Syrus", "Dr. Vellian Crowler", "Rex", "Weevil"];
  const avatars = names.map((label) => ({ key: label, label, unlocked: false }));
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page, "/perfil", { "/api/me/profile": { ...PROFILE, avatars } });
  await page.getByRole("button", { name: "Trocar avatar" }).click();
  const hints = page.getByRole("dialog").getByText("Vença para liberar");
  expect(await heights(hints)).toHaveLength(1);
});

test("no celular, as escolhas de quem já está numa sala têm a mesma largura", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await mockSession(page, {
    loggedIn: true,
    room: { code: "ABC234", owner: true, status: "waiting" },
  });
  await mockApi(page);
  await page.goto("/personagens?duelar=personagem-0");
  const choices = page.getByRole("dialog").locator(".actions > *");
  await expect(choices).toHaveCount(3);
  const sizes = await choices.evaluateAll((items) =>
    items.map((item) => `${item.clientWidth}x${item.clientHeight}`),
  );
  expect(new Set(sizes).size).toBe(1);
});

test("texto de botão largo fica no meio dele", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page, "/loja");
  expect(await textOffCenter(page.getByRole("link", { name: "Conversor de cartas" }))).toBeLessThan(
    2,
  );
  await page.getByRole("button", { name: "Código secreto" }).click();
  expect(await textOffCenter(page.getByRole("button", { name: "Apagar" }))).toBeLessThan(2);
});

test("com mais de mil cartas, a contagem leva o ponto de milhar", async ({ page }) => {
  const cards = Array.from({ length: 1200 }, (_, index) => ({ ...CARDS[0], id: index + 1 }));
  await open(page, "/cartas", { "/api/cards": cards });
  await expect(page.getByText("1.200 cartas", { exact: true })).toBeVisible();
});
