import { expect, test } from "@playwright/test";
import { expectAccessible, mockSession } from "./support.ts";

test.beforeEach(async ({ page }) => mockSession(page));

const NEEDS_ACCOUNT = [
  "/colecao",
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
  await expect(page).toHaveTitle("GX Project");

  await page.goto("/entrar");
  await expect(page).toHaveTitle("Entrar · GX Project");

  await page.goto("/termos");
  await expect(page).toHaveTitle("Termos de uso · GX Project");

  await page.goto("/nada-aqui");
  await expect(page).toHaveTitle("Página não encontrada · GX Project");
});

test("ao navegar, o foco vai para o título da página nova", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Principal" })
    .getByRole("link", { name: "Entrar" })
    .click();

  await expect(page.getByRole("heading", { level: 1, name: "Entrar" })).toBeFocused();
  await expect(page).toHaveTitle("Entrar · GX Project");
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
