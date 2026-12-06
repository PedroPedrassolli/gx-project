import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, mockCatalog, mockSession } from "./support.ts";

type Beacon = { route: string; device: string; metrics: Record<string, number> };

async function asPlayer(page: Page) {
  await page.addInitScript(() =>
    Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false }),
  );
}

async function catchBeacons(page: Page) {
  const sent: Beacon[] = [];
  await page.route("**/api/vitals", (route) => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ status: 204 });
  });
  return sent;
}

async function leave(page: Page) {
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

test("ao sair da página, manda num pedido só as medidas da tela de entrada, sem ids", async ({
  page,
}) => {
  await asPlayer(page);
  await mockSession(page);
  const sent = await catchBeacons(page);
  await page.goto("/duelo/5");
  await expect(page.getByRole("link", { name: "Entre na sua conta" })).toBeVisible();

  await expect
    .poll(async () => {
      await leave(page);
      return sent.length;
    })
    .toBe(1);
  await leave(page);

  expect(sent).toHaveLength(1);
  const [beacon] = sent;
  expect([beacon?.route, beacon?.device]).toEqual(["/duelo/:id", "desktop"]);
  expect(Object.keys(beacon?.metrics ?? {})).toEqual(expect.arrayContaining(["FCP", "TTFB"]));
  for (const value of Object.values(beacon?.metrics ?? {})) expect(value).toBeGreaterThanOrEqual(0);
});

test.describe("no celular", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("o aparelho vai como celular", async ({ page }) => {
    await asPlayer(page);
    await mockSession(page);
    await mockCatalog(page);
    const sent = await catchBeacons(page);
    await page.goto("/cartas");

    await expect
      .poll(async () => {
        await leave(page);
        return sent.map((beacon) => [beacon.route, beacon.device]);
      })
      .toEqual([["/cartas", "mobile"]]);
  });
});

test("teste automático não entra nas medidas", async ({ page }) => {
  await mockSession(page);
  await mockCatalog(page);
  const sent = await catchBeacons(page);
  await page.goto("/cartas");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForLoadState("networkidle");

  await leave(page);
  await page.waitForTimeout(300);
  expect(sent).toHaveLength(0);
});

const VITALS = [
  {
    route: "/cartas",
    visits: 120,
    metrics: {
      lcp: { p75: 2310, count: 118 },
      inp: { p75: 240, count: 60 },
      cls: { p75: 0.012, count: 118 },
      fcp: { p75: 1200, count: 120 },
      ttfb: { p75: null, count: 0 },
    },
  },
];

test("o admin vê o percentil 75 de cada medida por tela, por período e aparelho", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true, admin: true });
  const asked: string[] = [];
  await page.route("**/api/admin/**", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/admin/vitals") {
      asked.push(url.search);
      return route.fulfill({ json: { data: url.searchParams.get("days") === "28" ? [] : VITALS } });
    }
    return route.fulfill({ json: { data: [], meta: { next: null, counts: { new: 0 } } } });
  });
  await page.goto("/admin");
  await page
    .getByRole("navigation", { name: "Admin" })
    .getByRole("link", { name: "Desempenho" })
    .click();

  const item = page.getByRole("listitem").filter({ hasText: "/cartas" });
  await expect(item).toContainText("120 visitas");
  await expect(item).toContainText("2,3 s, bom (118 medidas)");
  await expect(item).toContainText("240 ms, precisa melhorar (60 medidas)");
  await expect(item).toContainText("0,012, bom (118 medidas)");
  await expect(item).toContainText("sem medida");
  await expectAccessible(page);

  await page.getByLabel("Aparelho").selectOption("Celular");
  await expect(page).toHaveURL("/admin/desempenho?aparelho=mobile");
  await page.getByLabel("Período").selectOption("Últimos 28 dias");
  await expect(page.getByText("Nenhuma visita medida nesse período.")).toBeVisible();
  expect(asked).toEqual(["?days=7", "?days=7&device=mobile", "?days=28&device=mobile"]);
});
