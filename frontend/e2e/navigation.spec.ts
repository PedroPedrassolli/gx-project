import { expect, test } from "@playwright/test";
import { expectAccessible, mockSession } from "./support.ts";

test.beforeEach(async ({ page }) => mockSession(page));

const NEEDS_ACCOUNT = [
  "/colecao",
  "/colecao/pacotes",
  "/loja",
  "/loja/conversor",
  "/desafios",
  "/personagens",
  "/decks",
  "/salas",
  "/salas/ABC234",
  "/duelo/5",
  "/duelo/5/replay",
  "/replays",
  "/perfil",
  "/admin",
];

for (const path of NEEDS_ACCOUNT) {
  test(`sem login, ${path} pede para entrar`, async ({ page }) => {
    await page.goto(path);
    const signIn = page.getByRole("link", { name: "Entre na sua conta" });
    await expect(signIn).toBeVisible();
    await expect(signIn).toHaveAttribute("href", "/entrar");
  });
}

test("cada página tem o próprio título na aba", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Duel Project");

  await page.goto("/entrar");
  await expect(page).toHaveTitle("Entrar · Duel Project");

  await page.goto("/termos");
  await expect(page).toHaveTitle("Termos de uso · Duel Project");

  await page.goto("/nada-aqui");
  await expect(page).toHaveTitle("Página não encontrada · Duel Project");
});

test("ao navegar, o foco vai para o título da página nova", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Principal" })
    .getByRole("link", { name: "Entrar" })
    .click();

  await expect(page.getByRole("heading", { level: 1, name: "Entrar" })).toBeFocused();
  await expect(page).toHaveTitle("Entrar · Duel Project");
});

test("o primeiro Tab mostra o link para pular a barra do topo", async ({ page }) => {
  await page.goto("/");
  const mounted = page.getByRole("heading", { level: 1 });
  await expect(mounted).toBeVisible();
  await page.keyboard.press("Tab");

  const skip = page.getByRole("link", { name: "Pular para o conteúdo" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.locator("#conteudo")).toBeFocused();
  await expect(page).toHaveURL("/");

  await expectAccessible(page);
});

test("com o jogo aberto durante uma publicação, a tela nova abre sozinha", async ({ page }) => {
  await page.goto("/");
  await page.route("**/assets/TermsPage-*.js", (route) => route.fulfill({ status: 404 }), {
    times: 1,
  });
  await page.getByRole("link", { name: "Termos de uso" }).first().click();

  await expect(page.getByRole("heading", { level: 1, name: "Termos de uso" })).toBeVisible();
  await expect(page).toHaveURL("/termos");
});

test("tela que não carrega de jeito nenhum recarrega uma vez só e mostra o erro", async ({
  page,
}) => {
  await page.goto("/");
  let tries = 0;
  await page.route("**/assets/TermsPage-*.js", (route) => {
    tries += 1;
    return route.fulfill({ status: 404 });
  });
  await page.getByRole("link", { name: "Termos de uso" }).first().click();

  await expect(page.getByRole("heading", { level: 1, name: "Algo deu errado" })).toBeVisible();
  expect(tries).toBe(2);
});
