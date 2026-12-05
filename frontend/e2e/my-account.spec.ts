import { expect, test } from "@playwright/test";
import { expectAccessible, mockSession, PASSWORD } from "./support.ts";

test("mostra os dados da conta, o link para baixar e passa no axe", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await page.goto("/");
  await page.getByRole("banner").getByRole("link", { name: "JadenYuki" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Meu perfil" })).toBeVisible();
  await expect(page.getByText("jaden@example.com (ainda não confirmado)")).toBeVisible();
  await expect(page.getByText("13 a 17 anos")).toBeVisible();
  // O topo da conta: o nível e o saldo, como na barra.
  const main = page.getByRole("main");
  await expect(main.getByText("Nível 2", { exact: true })).toBeVisible();
  await expect(main.getByText("1.234 DP", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Baixar meus dados" })).toHaveAttribute(
    "href",
    "/api/me/export",
  );
  await expect(main).toContainText("duelos, DP, reports");
  await expect(main).toContainText("os duelos com outros jogadores ficam sem o seu nome");

  await expectAccessible(page);
});

test("exclui a conta com a senha, depois de confirmar", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  let password: string | undefined;
  await page.route("**/api/me", (route) => {
    password = route.request().postDataJSON().password;
    return route.fulfill({ status: 204 });
  });
  await page.goto("/conta");
  await page.getByLabel("Senha", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Excluir minha conta" }).click();
  await page.getByRole("button", { name: "Confirmar: excluir minha conta" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Conta excluída" })).toBeVisible();
  expect(password).toBe(PASSWORD);
});

test("avisa da senha errada", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await page.route("**/api/me", (route) =>
    route.fulfill({
      status: 422,
      json: {
        error: { status: 422, message: "Confira a senha.", fields: { password: ["não confere"] } },
      },
    }),
  );
  await page.goto("/conta");
  await page.getByLabel("Senha", { exact: true }).fill("errada123");
  await page.getByRole("button", { name: "Excluir minha conta" }).click();
  await page.getByRole("button", { name: "Confirmar: excluir minha conta" }).click();

  await expect(page.getByLabel("Senha", { exact: true })).toHaveAccessibleDescription(
    /Não confere\./,
  );
  await expect(page.getByLabel("Senha", { exact: true })).toBeFocused();
});
