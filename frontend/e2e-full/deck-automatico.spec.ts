import { expect, test } from "@playwright/test";
import { signIn, surrender, whileDeclining } from "./support.ts";

test("monta um deck em volta de uma carta da coleção, cria e duela com ele", async ({ page }) => {
  await signIn(page, "chazz@example.com");
  await page.goto("/decks");
  await page.getByRole("button", { name: "Montar deck automático" }).click();
  const dialog = page.getByRole("dialog", { name: "Montar deck automático" });
  await dialog.getByLabel("Nome da carta").fill("Dark Magician");
  await dialog.getByRole("list", { name: "Suas cartas" }).getByRole("button").first().click();
  await expect(dialog.getByRole("list", { name: /^Monstros \d+$/ })).toBeVisible();
  await dialog.getByRole("button", { name: "Criar este deck" }).click();

  await expect(page).toHaveURL(/\/decks\/\d+$/);
  await expect(page.getByText(/^Válido · 40 no Main/)).toBeVisible();
  const name = await page.getByRole("heading", { level: 1 }).textContent();
  expect(name).toMatch(/^Deck de /);

  await page.goto("/personagens?epoca=gx");
  await page.getByRole("button", { name: "Duelar contra Chumley" }).click();
  const choice = page.getByRole("dialog", { name: "Duelar contra Chumley" });
  await choice.getByRole("radio", { name: new RegExp(`^${name}`) }).check();
  await choice.getByRole("button", { name: "Começar o duelo" }).click();
  await expect(page).toHaveURL(/\/duelo\/\d+$/, { timeout: 15_000 });

  const skip = page.getByRole("button", { name: "Pular a jogada de Chumley" });
  await whileDeclining(page, async () => {
    if (await skip.isVisible()) await skip.click({ timeout: 2_000 });
    await expect(page.getByText(/^Turno \d+, vez de Chazz$/).first()).toBeVisible({
      timeout: 2_000,
    });
  });
  await surrender(page);
  await expect(page.getByRole("dialog", { name: "Chumley venceu." })).toBeVisible({
    timeout: 15_000,
  });
});
