import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, mockSession, apiError } from "./support.ts";

const cards = [
  {
    id: 1,
    name: "Dark Magician",
    era: "dm",
    name_pt: "Mago Negro",
    card_type: "Monster",
    attribute: "DARK",
    race: "Spellcaster",
    monster_types: ["Normal"],
    level: 7,
    atk: 2500,
    def: 2100,
    image: 46986414,
  },
  {
    id: 2,
    name: "Pot of Greed",
    era: "dm",
    name_pt: "Pote da Ganância",
    card_type: "Spell",
    property: "Normal",
    banlist: "forbidden",
    image: 55144522,
  },
  {
    id: 3,
    name: "Mirror Force",
    era: "dm",
    name_pt: "Força Espelho",
    card_type: "Trap",
    property: "Normal",
  },
];
const detail = {
  ...cards[0],
  passcode: 46986414,
  text: "The ultimate wizard in terms of attack and defense.",
  text_pt: "O mago definitivo em termos de ataque e defesa.",
  packs: [{ id: 7, rarity: "ultra_rare" }],
  source: "https://yugipedia.com/index.php?oldid=1",
};
const packs = [{ id: 7, name: "Beginner Monsters", era: "dm", position: 1, card_count: 1 }];

async function mockApi(page: Page) {
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/packs") return route.fulfill({ json: { data: packs } });
    if (url.pathname === "/api/cards") {
      const data = url.searchParams.get("pack") ? [{ ...cards[0], rarity: "ultra_rare" }] : cards;
      return route.fulfill({ json: { data } });
    }
    if (url.pathname === "/api/cards/details") {
      const { text, text_pt, packs, source, passcode } = detail;
      return route.fulfill({ json: { data: { 1: { text, text_pt, packs, source, passcode } } } });
    }
    if (url.pathname === "/api/cards/1") return route.fulfill({ json: { data: detail } });
    return route.fulfill(apiError(404));
  });
}

const PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=",
  "base64",
);

async function mockImages(page: Page) {
  await page.route(/\.pages\.dev\//, (route) =>
    route.request().url().includes("/55144522.")
      ? route.abort()
      : route.fulfill({ contentType: "image/png", body: PIXEL }),
  );
}

test.beforeEach(async ({ page }) => {
  await mockSession(page);
  await mockApi(page);
  await mockImages(page);
});

test("lista as cartas e busca pelo nome em português", async ({ page }) => {
  await page.goto("/cartas");
  await expect(page.getByRole("status")).toHaveText("3 cartas");
  await page.getByLabel("Nome").fill("mago");
  await expect(page.getByRole("status")).toHaveText("1 carta");
  await expect(page.getByRole("button", { name: /Mago Negro/ })).toBeVisible();
});

test("filtra pelo tipo de carta e pelo pacote, com a raridade", async ({ page }) => {
  await page.goto("/cartas");
  await expect(page.getByRole("button", { name: "Limpar filtros" })).toBeDisabled();
  await page.getByRole("radio", { name: "Magia" }).check();
  await expect(page.getByRole("button", { name: /Pote da Ganância/ })).toContainText("Proibida");
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await page.getByRole("button", { name: /^Filtros/ }).click();
  const sheet = page.getByRole("dialog", { name: "Filtros" });
  await sheet.getByLabel("Pacote").selectOption({ label: "Beginner Monsters" });
  await sheet.getByRole("button", { name: "Ver 1 carta" }).click();
  await expect(page.getByRole("button", { name: /^Filtros\s*1$/ })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("1 carta");
  await expect(page.getByRole("button", { name: /Mago Negro/ })).toContainText("Ultra Rara");
});

test("filtra pela banlist", async ({ page }) => {
  await page.goto("/cartas");
  await page.getByRole("button", { name: /^Filtros/ }).click();
  const sheet = page.getByRole("dialog", { name: "Filtros" });
  await sheet.getByLabel("Banlist").selectOption({ label: "Proibida" });
  await sheet.getByRole("button", { name: "Ver 1 carta" }).click();
  await expect(page.getByRole("button", { name: /Pote da Ganância/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Filtros\s*1$/ })).toBeVisible();

  await page.getByRole("button", { name: /^Filtros/ }).click();
  await sheet.getByLabel("Banlist").selectOption({ label: "Limitada" });
  await sheet.getByRole("button", { name: "Ver 0 cartas" }).click();
  await expect(page.getByText("Nenhuma carta com esses filtros.")).toBeVisible();
});

test("os filtros e a carta aberta ficam no endereço: recarregar, voltar e mandar o link", async ({
  page,
}) => {
  await page.goto("/cartas");
  await page.getByLabel("Nome").fill("mago");
  await page.getByRole("button", { name: /^Filtros/ }).click();
  const sheet = page.getByRole("dialog", { name: "Filtros" });
  await sheet.getByLabel("Ordenar por").selectOption({ label: "Maior ATK" });
  await sheet.getByRole("button", { name: "Ver 1 carta" }).click();
  await page.getByRole("button", { name: /Mago Negro/ }).click();
  await expect(page).toHaveURL("/cartas?busca=mago&ordem=atk&sentido=desc&carta=1");

  await page.reload();
  await expect(page.getByLabel("Nome")).toHaveValue("mago");
  await expect(page.getByRole("status")).toHaveText("1 carta");
  await expect(page.getByRole("heading", { level: 2, name: "Mago Negro" })).toBeVisible();

  await page
    .getByRole("navigation", { name: "Principal" })
    .getByRole("link", { name: "Início" })
    .click();
  await page.goBack();
  await expect(page.getByLabel("Nome")).toHaveValue("mago");
  await expect(page.getByRole("status")).toHaveText("1 carta");

  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(page).toHaveURL("/cartas?carta=1");
});

test("filtrar, abrir cartas e trocar o pacote não repete pedido", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith("/api/cards")) asked.push(url.pathname + url.search);
  });
  await page.goto("/cartas");
  await page.getByLabel("Nome").fill("a");
  await page.getByRole("button", { name: /Mago Negro/ }).click();
  await page.getByRole("button", { name: /Pote da Ganância/ }).click();
  await page.getByLabel("Nome").fill("");
  await page.getByRole("button", { name: /^Filtros/ }).click();
  const sheet = page.getByRole("dialog", { name: "Filtros" });
  await sheet.getByLabel("Pacote").selectOption({ label: "Beginner Monsters" });
  await sheet.getByLabel("Pacote").selectOption({ label: "Todos" });
  await sheet.getByLabel("Pacote").selectOption({ label: "Beginner Monsters" });
  await sheet.getByRole("button", { name: "Ver 1 carta" }).click();
  await expect(page.getByRole("status")).toHaveText("1 carta");

  const counts = Object.fromEntries(
    asked.map((path) => [path, asked.filter((item) => item === path).length]),
  );
  expect(
    Object.values(counts).every((count) => count === 1),
    JSON.stringify(counts),
  ).toBe(true);
});

test("mostra o detalhe da carta e troca o idioma do texto", async ({ page }) => {
  await page.goto("/cartas");
  await page.getByRole("button", { name: /Mago Negro/ }).click();
  const panel = page.getByRole("region", { name: "Mago Negro" });
  await expect(panel).toContainText("O mago definitivo");
  await expect(panel).toContainText("Beginner Monsters · Ultra Rara");
  await expect(page).toHaveURL(/carta=1/);
  await page.getByRole("radio", { name: "Inglês" }).check();
  await expect(page.getByRole("region", { name: "Dark Magician" })).toContainText(
    "The ultimate wizard",
  );
});

test("avisa quando o texto em português é tradução nossa, não a oficial", async ({ page }) => {
  const { text, text_pt, packs, source } = detail;
  const extra = { text, text_pt, packs, source, text_pt_unofficial: true };
  await page.route("**/api/cards/details?*", (route) =>
    route.fulfill({ json: { data: { 1: extra } } }),
  );
  await page.route("**/api/cards/1", (route) =>
    route.fulfill({ json: { data: { ...detail, ...extra } } }),
  );
  await page.goto("/cartas?carta=1");
  const panel = page.getByRole("region", { name: "Mago Negro" });
  await expect(panel).toContainText("O mago definitivo");
  await expect(panel).toContainText("Tradução não oficial, feita pelo projeto.");
  await page.getByRole("radio", { name: "Inglês" }).check();
  await expect(page.getByRole("region", { name: "Dark Magician" })).not.toContainText(
    "Tradução não oficial",
  );
});

test("mostra a miniatura e a imagem da carta; sem imagem, o verso", async ({ page }) => {
  await page.goto("/cartas?carta=1");
  await expect(
    page.locator('link[rel="preconnect"][href="https://gx-project-imagens.pages.dev"]'),
  ).toHaveCount(1);
  const thumb = page.getByRole("button", { name: /Mago Negro/ }).locator("img");
  await expect(thumb).toHaveAttribute("src", /\/cards\/m\/46986414\.webp$/);
  await expect(thumb).not.toHaveAttribute("loading", "lazy");
  await expect(thumb).toHaveAttribute("fetchpriority", "high");
  await expect(page.getByRole("img", { name: "Imagem da carta Mago Negro" })).toBeVisible();
  await expect(page.locator(".detail-image-thumb")).toHaveAttribute(
    "src",
    /\/cards\/m\/46986414\.webp$/,
  );
  const failed = page.getByRole("button", { name: /Pote da Ganância/ });
  await expect(failed.locator(".card-placeholder")).toBeVisible();
  expect(
    await failed
      .locator(".card-placeholder")
      .evaluate((back) => getComputedStyle(back).backgroundImage),
  ).toContain("https://gx-project-imagens.pages.dev/verso/m.webp");
  await expect(failed.locator("img")).toHaveCount(0);
  const anime = page.getByRole("button", { name: /Força Espelho/ });
  await expect(anime.locator("img")).toHaveCount(0);
  await expect(anime.locator(".card-placeholder")).toBeVisible();
  await anime.click();
  await expect(page.getByRole("img", { name: "Carta Força Espelho, sem imagem" })).toBeVisible();
});

test("as 6 primeiras cartas da lista vêm na frente; as outras, só perto da tela", async ({
  page,
}) => {
  const many = Array.from({ length: 8 }, (_, index) => ({
    ...cards[0],
    id: 100 + index,
    name: `Dark Magician ${index + 1}`,
    name_pt: `Mago Negro ${index + 1}`,
  }));
  await page.route("**/api/cards", (route) => route.fulfill({ json: { data: many } }));
  await page.goto("/cartas");
  const images = page.locator(".card-grid img");
  await expect(images).toHaveCount(8);
  for (let index = 0; index < 8; index++) {
    const image = images.nth(index);
    if (index < 6) {
      await expect(image).toHaveAttribute("fetchpriority", "high");
      await expect(image).not.toHaveAttribute("loading", "lazy");
    } else {
      await expect(image).toHaveAttribute("loading", "lazy");
      await expect(image).not.toHaveAttribute("fetchpriority", "high");
    }
  }
});

test("imagem que falha uma vez tenta de novo e aparece", async ({ page }) => {
  await page.route(/\/cards\/m\/46986414\.webp/, (route) =>
    route.request().url().includes("tentativa=")
      ? route.fulfill({ contentType: "image/png", body: PIXEL })
      : route.abort(),
  );
  await page.goto("/cartas");

  const thumb = page.getByRole("button", { name: /Mago Negro/ }).locator("img");
  await expect(thumb).toHaveAttribute("src", /46986414\.webp\?tentativa=1$/);
  await expect(thumb).toBeVisible();
  await expect.poll(() => thumb.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1);
});

test("abre pelo link da carta e avisa quando ela não existe", async ({ page }) => {
  await page.goto("/cartas?carta=99");
  await expect(page.getByRole("heading", { name: "Carta não encontrada." })).toBeVisible();
});

test("avisa quando a API falha", async ({ page }) => {
  await page.route("**/api/cards", (route) => route.fulfill({ status: 500, body: "erro" }));
  await page.goto("/cartas");
  await expect(page.getByRole("alert")).toHaveText("Não deu para carregar as cartas.");
});

test("o catálogo com uma carta aberta passa no axe sem violações", async ({ page }) => {
  await page.goto("/cartas?carta=1");
  await expect(page.getByRole("region", { name: "Mago Negro" })).toBeVisible();
  await expectAccessible(page);
});

test("no celular, o detalhe abre por cima da lista e fecha no mesmo lugar", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/cartas");
  await page.getByRole("button", { name: /Mago Negro/ }).click();

  const dialog = page.getByRole("dialog", { name: "Mago Negro" });
  await expect(dialog).toContainText("O mago definitivo");
  await expect(dialog).toContainText("Beginner Monsters · Ultra Rara");
  await expectAccessible(page);

  await dialog.getByRole("button", { name: "Fechar" }).click();
  await expect(dialog).toBeHidden();
  await expect(page).not.toHaveURL(/carta=/);
  await expect(page.getByRole("button", { name: /Mago Negro/ })).toBeInViewport();
});

test("no celular, o detalhe sobe de baixo e deixa a lista à vista; com conta, conta as cópias", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  await page.route("**/api/collection", (route) =>
    route.fulfill({
      json: {
        data: [{ card_id: 1, quantity: 2, obtained_at: "2026-11-08T12:00:00Z", new: false }],
        meta: { total: { owned: 1, cards: 3, percent: 33.3 }, packs: [], eras: [] },
      },
    }),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/cartas");
  await page.getByRole("button", { name: /Mago Negro/ }).click();

  const sheet = page.getByRole("dialog", { name: "Mago Negro" });
  await expect(sheet).toContainText("Você tem 2 cópias.");
  const box = await sheet.boundingBox();
  expect(Math.round((box?.y ?? 0) + (box?.height ?? 0))).toBe(844);
  expect(box?.y ?? 0).toBeGreaterThan(844 * 0.2);
  await expect(sheet.getByRole("list", { name: "Sobre a carta" }).getByRole("listitem")).toHaveText(
    ["TREVAS", "★ Nível 7", "Mago / Normal", "DM"],
  );
  await sheet.getByRole("button", { name: "Fechar" }).click();

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole("button", { name: /Pote da Ganância/ }).click();
  await expect(page.getByRole("region", { name: "Pote da Ganância" })).toContainText(
    "Você ainda não tem esta carta.",
  );
});

test("na volta ao site, a lista e o texto vêm da cópia guardada, sem esperar o servidor", async ({
  page,
}) => {
  await page.goto("/cartas?carta=1");
  await expect(page.getByRole("region", { name: "Mago Negro" })).toContainText("O mago definitivo");
  await expect
    .poll(() => page.evaluate(async () => (await (await caches.open("gx-dados-v1")).keys()).length))
    .toBe(2);

  await page.route(/\/api\/(cards|packs)/, () => undefined);
  await page.reload();
  await expect(page.getByRole("button", { name: /Mago Negro/ })).toBeVisible();
  await expect(page.getByRole("region", { name: "Mago Negro" })).toContainText("O mago definitivo");
});
