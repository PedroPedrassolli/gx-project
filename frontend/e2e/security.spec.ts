import { expect, test, type Page } from "@playwright/test";
import { PERSONAL, SEEN_STEP } from "../src/browserData.ts";
import { mockSession, PASSWORD, PLAYER } from "./support.ts";

async function mockApi(page: Page) {
  await page.route("**/api/**", (route) => {
    if (new URL(route.request().url()).pathname === "/api/session") return route.fallback();
    return route.fulfill({ status: 503, json: { error: { status: 503, message: "Desligado." } } });
  });
}

test("sair da conta esquece o rascunho do report, o deck e as preferências do duelo", async ({
  page,
}) => {
  await mockApi(page);
  await mockSession(page, { loggedIn: true });
  await page.goto("/perfil");
  await expect(page.getByRole("heading", { level: 1, name: "Meu perfil" })).toBeVisible();
  await page.evaluate(
    ([personal, step]) => {
      for (const key of personal) localStorage.setItem(key, "x");
      localStorage.setItem("gx-idioma-das-cartas", "en");
      sessionStorage.setItem(`${step}-5`, "3");
    },
    [Object.values(PERSONAL), SEEN_STEP] as const,
  );

  await page.getByRole("button", { name: "Sair da conta" }).click();
  await expect(page.getByRole("link", { name: "Entre na sua conta" })).toBeVisible();

  const kept = await page.evaluate(() => ({
    local: Object.keys(localStorage).sort(),
    session: Object.keys(sessionStorage),
  }));
  expect(kept).toEqual({ local: ["gx-idioma-das-cartas"], session: [] });
});

test("sem login, entrar leva de volta para a tela de onde veio", async ({ page }) => {
  await mockApi(page);
  await mockSession(page);
  await page.goto("/replays?contra=player");

  await page.getByRole("link", { name: "Entre na sua conta" }).click();
  await page.getByLabel("E-mail").fill(PLAYER.email);
  await page.getByLabel("Senha", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();

  await expect(page).toHaveURL("/replays?contra=player");
  await expect(page.getByRole("heading", { level: 1, name: "Replays" })).toBeVisible();
});

test("link para fora abre em outra aba, sem passar a página de origem", async ({ page }) => {
  await mockSession(page);
  await page.goto("/termos");
  await expect(page.getByRole("link", { name: /código-fonte/ })).toBeVisible();

  const links = await page
    .locator("a[href^='http']")
    .evaluateAll((anchors) =>
      anchors.map((anchor) => [anchor.getAttribute("target"), anchor.getAttribute("rel")]),
    );
  expect(links.length).toBeGreaterThanOrEqual(4);
  expect(new Set(links.map((link) => link.join(" ")))).toEqual(
    new Set(["_blank noopener noreferrer"]),
  );
});
