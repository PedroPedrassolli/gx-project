import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mockSession } from "./support.ts";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";

async function mockApi(page: Page) {
  await page.route("**/api/**", (route) => {
    if (new URL(route.request().url()).pathname === "/api/session") return route.fallback();
    return route.fulfill({ status: 503, json: { error: { status: 503, message: "Desligado." } } });
  });
  await mockSession(page, { loggedIn: true });
}

function offerInstall(page: Page, outcome: "accepted" | "dismissed") {
  return page.evaluate((outcome) => {
    const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt: async () => {
        document.documentElement.dataset.installPrompt = "aberto";
      },
      userChoice: Promise.resolve({ outcome, platform: "web" }),
    });
    dispatchEvent(event);
    return event.defaultPrevented;
  }, outcome);
}

test("o manifesto tem o nome, as cores, a tela sem barra e ícones que existem", async ({
  page,
  request,
}) => {
  await mockSession(page);
  await page.goto("/");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  const response = await request.get(href ?? "");
  expect(response.headers()["content-type"]).toContain("application/manifest+json");
  const manifest = await response.json();
  expect(manifest).toMatchObject({
    id: "/",
    name: "GX Project",
    short_name: "GX Project",
    lang: "pt-BR",
    start_url: "/",
    scope: "/",
    display: "standalone",
  });
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
    "content",
    manifest.theme_color,
  );
  expect(manifest.background_color).toBe(manifest.theme_color);
  expect(manifest.icons.map((icon: { purpose: string }) => icon.purpose)).toEqual([
    "any",
    "any",
    "maskable",
  ]);

  const apple = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
  const icons = [
    ...manifest.icons,
    { src: apple, sizes: "180x180", type: "image/png", purpose: "maskable" },
  ];
  for (const icon of icons) {
    const file = await request.get(icon.src);
    expect(file.headers()["content-type"], icon.src).toBe(icon.type);
    const png = await file.body();
    expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icon.src).toBe(icon.sizes);
    if (icon.purpose === "maskable") expect(png[25], `${icon.src} sem transparência`).toBe(2);
  }
});

test("com o pedido do navegador, o botão de instalar aparece no início e no perfil", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Olá, JadenYuki" })).toBeVisible();
  const install = page.getByRole("button", { name: "Instalar o app" });
  await expect(install).toHaveCount(0);
  await expect(page.getByText("toque em Compartilhar")).toHaveCount(0);

  expect(await offerInstall(page, "dismissed")).toBe(true);
  await expect(page.getByText("Jogue pela tela inicial, como um app")).toBeVisible();
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations).toEqual([]);
  await install.click();
  await expect(page.locator("html")).toHaveAttribute("data-install-prompt", "aberto");
  await expect(install).toHaveCount(0);

  await offerInstall(page, "accepted");
  await page.getByRole("link", { name: "JadenYuki" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Meu perfil" })).toBeVisible();
  await install.click();
  await expect(install).toHaveCount(0);
  await offerInstall(page, "accepted");
  await page.evaluate(() => dispatchEvent(new Event("appinstalled")));
  await expect(install).toHaveCount(0);
});

test.describe("no iPhone", () => {
  test.use({ userAgent: IPHONE, viewport: { width: 390, height: 844 } });

  test("a instrução diz como pôr na tela inicial e some no app instalado", async ({ page }) => {
    await mockApi(page);
    await page.goto("/perfil");
    await expect(
      page.getByText(
        "Para jogar pela tela inicial, como um app: toque em Compartilhar e depois em Adicionar à Tela de Início.",
      ),
    ).toBeVisible();

    await page.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Meu perfil" })).toBeVisible();
    await expect(page.getByText("toque em Compartilhar")).toHaveCount(0);
    await page.getByRole("button", { name: "Reportar problema", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Reportar problema" });
    await dialog.getByText("O que vai junto").click();
    await expect(dialog.locator("pre")).toContainText('"installed": true');
  });
});

test("aberto como app no computador, o botão não aparece", async ({ page }) => {
  await page.addInitScript(() => {
    const original = matchMedia.bind(window);
    window.matchMedia = (query) =>
      query === "(display-mode: standalone)"
        ? ({ ...original(query), matches: true, media: query } as MediaQueryList)
        : original(query);
  });
  await mockApi(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Olá, JadenYuki" })).toBeVisible();
  await offerInstall(page, "accepted");
  await expect(page.getByRole("button", { name: "Instalar o app" })).toHaveCount(0);
});
