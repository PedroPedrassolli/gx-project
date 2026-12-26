import { expect, test } from "@playwright/test";
import { signIn, surrender, whileDeclining } from "./support.ts";

test("com a era DM só para admins, o jogador vê o site de sempre", async ({ page }) => {
  await signIn(page, "bastion@example.com");

  await page.goto("/personagens");
  const eras = page.getByRole("group", { name: "Época" });
  await expect(eras.getByRole("button", { name: /^DM e GX/ })).toBeVisible();
  await expect(eras.getByRole("button")).toHaveCount(4);
  await expect(page.getByRole("region", { name: /^Deck inicial/ })).toHaveCount(0);

  await page.goto("/loja?epoca=gx");
  await expect(page.getByText("50 de 125 pacotes")).toBeVisible();
});

test("e o admin já joga a era inteira: loja, trilha, deck inicial e duelo", async ({ page }) => {
  await signIn(page, "crowler@example.com");

  await page.goto("/loja");
  const shelves = page.getByRole("group", { name: "Época" });
  await shelves.getByRole("button", { name: "DM", exact: true }).click();
  await expect(page.getByText("41 de 154 pacotes")).toBeVisible();
  await shelves.getByRole("button", { name: "GX", exact: true }).click();
  await expect(page.getByText("38 de 154 pacotes")).toBeVisible();

  await page.goto("/personagens");
  const eras = page.getByRole("group", { name: "Época" });
  await expect(eras.getByRole("button", { name: "DM 0 de 24" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const starter = page.getByRole("region", { name: /^Deck inicial/ });
  await expect(starter).toHaveCount(0);
  await eras.getByRole("button", { name: /^GX/ }).click();
  await expect(starter).toContainText("Heróis e Fusão");
  await eras.getByRole("button", { name: /^DM/ }).click();

  await page.getByRole("button", { name: "Duelar contra Téa" }).click();
  const choice = page.getByRole("dialog", { name: "Duelar contra Téa" });
  await expect(choice.getByRole("radio", { name: /^Mago e Cavaleiro/ })).toBeChecked();
  await choice.getByRole("button", { name: "Começar o duelo" }).click();
  await expect(page).toHaveURL(/\/duelo\/\d+$/, { timeout: 15_000 });

  const skip = page.getByRole("button", { name: "Pular a jogada de Téa" });
  await whileDeclining(page, async () => {
    if (await skip.isVisible()) await skip.click({ timeout: 2_000 });
    await expect(page.getByText(/^Turno \d+, vez de Crowler$/).first()).toBeVisible({
      timeout: 2_000,
    });
  });
  await surrender(page);
  await expect(page.getByRole("dialog", { name: "Téa venceu." })).toBeVisible({ timeout: 15_000 });
});
