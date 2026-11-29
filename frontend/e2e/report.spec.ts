import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mockSession } from "./support.ts";

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

const CARD = {
  id: 1,
  name: "Dark Magician",
  name_pt: "Mago Negro",
  card_type: "Monster",
  image: 46986414,
};
const DETAILS = { 1: { text: "O mago supremo.", packs: [] } };

type Sent = {
  reason: string;
  note: string;
  card_id?: number;
  context: {
    route: string;
    app_version: string;
    browser: string;
    failed_requests: { path: string; status: number; request_id?: string }[];
    error?: { message: string };
  };
};
type Reply = { status: number; json: unknown } | "offline";

const RECEIVED: Reply = { status: 201, json: { data: { id: 123 } } };

async function mockApi(page: Page, shop: unknown = { balance: 0, level: 1, packs: [] }) {
  await page.route("**/api/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/session") return route.fallback();
    if (path === "/api/cards")
      return route.fulfill({ json: { data: [CARD], meta: { version: "v9" } } });
    if (path === "/api/packs") return route.fulfill({ json: { data: [] } });
    if (path === "/api/cards/details") return route.fulfill({ json: { data: DETAILS } });
    if (path === "/api/shop") return route.fulfill({ json: { data: shop } });
    return route.fulfill({
      status: 503,
      headers: { "X-Request-Id": "req-503" },
      json: { error: { status: 503, message: "Desligado." } },
    });
  });
}

async function mockReports(page: Page, reply: (count: number) => Reply = () => RECEIVED) {
  const sent: Sent[] = [];
  await page.route("**/api/bug_reports", (route) => {
    const answer = reply(sent.length);
    sent.push(route.request().postDataJSON());
    return answer === "offline" ? route.abort("internetdisconnected") : route.fulfill(answer);
  });
  return sent;
}

const reportButton = (page: Page) =>
  page.getByRole("button", { name: "Reportar problema", exact: true });

test("sem login, o botão abre o report, mostra o que vai junto e manda sem o token", async ({
  page,
}) => {
  await mockSession(page);
  await mockApi(page);
  const sent = await mockReports(page);
  await page.goto("/nova-senha?token=segredo123");
  await reportButton(page).click();

  const dialog = page.getByRole("dialog", { name: "Reportar problema" });
  await expect(dialog).toBeVisible();
  const results = await new AxeBuilder({ page }).include("dialog[open]").withTags(WCAG).analyze();
  expect(results.violations).toEqual([]);

  await dialog.getByLabel("Tela quebrada ou difícil de usar").check();
  await dialog.getByLabel("Conte o que aconteceu (opcional)").fill("O botão some");
  await expect(dialog.getByText("12 de 1000 caracteres")).toBeVisible();
  await dialog.getByText("O que vai junto").click();
  await expect(dialog.locator("pre")).toContainText('"route": "/nova-senha"');
  await expect(dialog.locator("pre")).not.toContainText("segredo123");

  await dialog.getByRole("button", { name: "Enviar" }).click();
  await expect(dialog.getByRole("status")).toContainText("Recebido! Report nº 123.");
  expect(sent[0]).toMatchObject({
    reason: "screen",
    note: "O botão some",
    context: { route: "/nova-senha", app_version: "local" },
  });
  expect(sent[0]?.context.browser).toMatch(/^Chrome \d+$/);
  expect(JSON.stringify(sent)).not.toContain("segredo123");

  await dialog.getByRole("button", { name: "Fechar" }).click();
  await expect(dialog).toBeHidden();
  await expect(reportButton(page)).toBeFocused();
});

test('"Outro" pede o texto, e os erros do servidor aparecem no lugar certo', async ({ page }) => {
  await mockSession(page);
  await mockApi(page);
  const sent = await mockReports(page, (count) =>
    count === 0
      ? {
          status: 422,
          json: {
            error: {
              status: 422,
              message: "Confira os campos.",
              fields: { note: ["conte o que aconteceu"] },
            },
          },
        }
      : {
          status: 429,
          json: {
            error: {
              status: 429,
              message: "Você mandou 5 reports na última hora. Espere um pouco e tente de novo.",
            },
          },
        },
  );
  await page.goto("/entrar");
  await reportButton(page).click();
  const dialog = page.getByRole("dialog", { name: "Reportar problema" });

  await dialog.getByLabel("Outro").check();
  await dialog.getByRole("button", { name: "Enviar" }).click();
  expect(sent).toHaveLength(0);

  const note = dialog.getByLabel("Conte o que aconteceu", { exact: true });
  await note.fill("   ");
  await dialog.getByRole("button", { name: "Enviar" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Confira os campos.");
  await expect(note).toHaveAttribute("aria-invalid", "true");
  await expect(dialog.getByText("Conte o que aconteceu.", { exact: true })).toBeVisible();

  await note.fill("A tela trava ao abrir");
  await dialog.getByRole("button", { name: "Enviar" }).click();
  await expect(dialog.getByRole("alert")).toHaveText(
    "Você mandou 5 reports na última hora. Espere um pouco e tente de novo.",
  );
});

for (const [width, mode] of [
  [1280, "no painel"],
  [390, "no diálogo da carta"],
] as const) {
  test(`do detalhe da carta (${mode}), o report já leva a carta`, async ({ page }) => {
    await mockSession(page, { loggedIn: true });
    await mockApi(page);
    const sent = await mockReports(page);
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/cartas?carta=1");

    await page.getByRole("button", { name: "Reportar problema nesta carta" }).click();
    const dialog = page.getByRole("dialog", { name: "Reportar problema nesta carta" });
    await expect(dialog.getByText("Carta: Dark Magician")).toBeVisible();
    await expect(dialog.getByLabel("Carta com efeito ou regra errada")).toBeChecked();
    await dialog.getByRole("button", { name: "Enviar" }).click();

    await expect(dialog.getByRole("status")).toContainText("Report nº 123");
    expect(sent[0]).toMatchObject({ reason: "card_rules", card_id: 1 });
  });
}

test("sem rede, guarda o texto e manda sozinho quando a conexão volta", async ({ page }) => {
  await mockSession(page);
  await mockApi(page);
  let online = false;
  const sent = await mockReports(page, () => (online ? RECEIVED : "offline"));
  await page.goto("/termos");
  await reportButton(page).click();
  let dialog = page.getByRole("dialog", { name: "Reportar problema" });
  await dialog.getByLabel("Erro ou travou").check();
  await dialog.getByLabel("Conte o que aconteceu (opcional)").fill("Caiu a internet");
  await dialog.getByRole("button", { name: "Enviar" }).click();

  await expect(dialog.getByRole("alert")).toHaveText(
    "Sem conexão. Guardamos o seu texto e mandamos de novo quando a internet voltar.",
  );
  await expect(dialog.getByRole("button", { name: "Tentar agora" })).toBeVisible();

  await page.reload();
  await reportButton(page).click();
  dialog = page.getByRole("dialog", { name: "Reportar problema" });
  await expect(dialog.getByLabel("Erro ou travou")).toBeChecked();
  await expect(dialog.getByLabel("Conte o que aconteceu (opcional)")).toHaveValue(
    "Caiu a internet",
  );
  await dialog.getByRole("button", { name: "Enviar" }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();

  online = true;
  await page.evaluate(() => dispatchEvent(new Event("online")));
  await expect(dialog.getByRole("status")).toContainText("Recebido! Report nº 123.");
  expect(sent.at(-1)).toMatchObject({ reason: "error", note: "Caiu a internet" });

  await page.reload();
  await reportButton(page).click();
  await expect(
    page
      .getByRole("dialog", { name: "Reportar problema" })
      .getByLabel("Conte o que aconteceu (opcional)"),
  ).toHaveValue("");
});

test('uma tela que quebra mostra "Algo deu errado" e o report já leva o erro', async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await mockApi(page, { balance: 0, level: 1, packs: null });
  const sent = await mockReports(page);
  await page.goto("/loja");

  await expect(page.getByRole("heading", { level: 1, name: "Algo deu errado" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Recarregar" })).toBeVisible();
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(results.violations).toEqual([]);

  await page.getByRole("button", { name: "Reportar o erro" }).click();
  const dialog = page.getByRole("dialog", { name: "Reportar problema" });
  await expect(dialog.getByLabel("Erro ou travou")).toBeChecked();
  await dialog.getByRole("button", { name: "Enviar" }).click();
  await expect(dialog.getByRole("status")).toContainText("Report nº 123");
  expect(sent[0]?.reason).toBe("error");
  expect(sent[0]?.context.error?.message).toMatch(/^TypeError: /);
  await dialog.getByRole("button", { name: "Fechar" }).click();

  await page
    .getByRole("navigation", { name: "Principal" })
    .getByRole("link", { name: "Decks" })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: "Decks" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Algo deu errado" })).toHaveCount(0);
});

test("o report leva os pedidos que falharam, com o id do pedido", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await mockApi(page);
  const sent = await mockReports(page);
  const failed = page.waitForResponse("**/api/challenges");
  await page.goto("/desafios");
  await failed;
  await reportButton(page).click();
  const dialog = page.getByRole("dialog", { name: "Reportar problema" });
  await dialog.getByLabel("Tela quebrada ou difícil de usar").check();
  await dialog.getByRole("button", { name: "Enviar" }).click();

  await expect(dialog.getByRole("status")).toBeVisible();
  expect(sent[0]?.context.failed_requests).toContainEqual(
    expect.objectContaining({ path: "/api/challenges", status: 503, request_id: "req-503" }),
  );
});
