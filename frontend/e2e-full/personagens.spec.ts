import { expect, test, type Page } from "@playwright/test";
import { answerWhatIsAsked, signIn, surrender, whileDeclining } from "./support.ts";

async function surrenderDuelFromEarlierRun(page: Page) {
  const backToTable = page.getByRole("link", { name: "Voltar para a mesa" }).first();
  if (!(await backToTable.isVisible())) return;
  await backToTable.click();
  await surrender(page);
  await page.goto("/personagens?epoca=gx");
}

test("duelo contra personagem: o computador joga o turno dele e o resultado leva de volta", async ({
  page,
}) => {
  await signIn(page, "bastion@example.com");

  await page.goto("/personagens?epoca=gx");
  await expect(page.locator("ol.characters > li").first()).toContainText("Chumley");
  await surrenderDuelFromEarlierRun(page);
  await page.getByRole("button", { name: "Duelar contra Chumley" }).click();
  await page
    .getByRole("dialog", { name: "Duelar contra Chumley" })
    .getByRole("button", { name: "Começar o duelo" })
    .click();
  await expect(page).toHaveURL(/\/duelo\/\d+$/, { timeout: 15_000 });

  const skip = page.getByRole("button", { name: "Pular a jogada de Chumley" });
  const untilVisible = (text: string | RegExp) =>
    whileDeclining(page, async () => {
      if (await skip.isVisible()) await skip.click({ timeout: 2_000 });
      await expect(page.getByText(text).first()).toBeVisible({ timeout: 2_000 });
    });
  const turn = page.getByText(/^Turno \d+, vez de Bastion$/);
  await untilVisible(/^Turno \d+, vez de Bastion$/);
  const before = Number((await turn.textContent())?.match(/\d+/)?.[0]);
  await expect(page.getByRole("button", { name: "Frases" })).toHaveCount(0);

  const endTurn = page.getByRole("button", { name: "Encerrar o turno" });
  const stillMine = page.getByText(`Turno ${before}, vez de Bastion`, { exact: true });
  const next = new RegExp(`^(Turno ${before + 2}, vez de Bastion|Chumley venceu\\.)$`);
  await whileDeclining(page, async () => {
    if (await skip.isVisible()) await skip.click({ timeout: 2_000 });
    else if ((await stillMine.isVisible()) && (await endTurn.isVisible())) {
      await endTurn.click({ timeout: 2_000 });
    }
    await expect(page.getByText(next).first()).toBeVisible({ timeout: 2_000 });
  });

  const result = page.getByRole("dialog", { name: "Chumley venceu." });
  const lostInTheirTurn = await result.isVisible();
  if (!lostInTheirTurn) await surrender(page);
  await expect(result).toBeVisible({ timeout: 15_000 });
  const table = result.getByRole("table", { name: "DP do duelo" });
  await expect(table).toBeVisible();
  if (!lostInTheirTurn) await expect(table).toContainText("+10 DP");
  await result.getByRole("link", { name: "Duelar de novo" }).click();
  await expect(page.getByRole("dialog", { name: "Duelar contra Chumley" })).toBeVisible();
});

async function playUntilTheEnd(page: Page) {
  const result = page.getByRole("dialog", { name: /venceu\.$|^Empate/ });
  const skip = page.getByRole("button", { name: /^Pular a jogada de / });
  const reopen = page.getByRole("button", { name: /^Responder:/ });
  const endTurn = page.getByRole("button", { name: "Encerrar o turno" });
  await expect(async () => {
    if (await skip.isVisible()) await skip.click({ timeout: 2_000 });
    else if (await answerWhatIsAsked(page)) await page.waitForTimeout(100);
    else if (await reopen.isVisible()) await reopen.click({ timeout: 2_000 });
    else if (await endTurn.isVisible()) await endTurn.click({ timeout: 2_000 });
    await expect(result).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 300_000, intervals: [250] });
  return result;
}

test("duelo inteiro contra o computador, até alguém vencer, e o replay dele", async ({ page }) => {
  test.setTimeout(360_000);
  await signIn(page, "bastion@example.com");

  await page.goto("/personagens?epoca=gx");
  await expect(page.locator("ol.characters > li").first()).toContainText("Chumley");
  await expect(page.getByRole("link", { name: "Bastion" })).toBeVisible();
  await surrenderDuelFromEarlierRun(page);
  await page.getByRole("button", { name: "Duelar contra Chumley" }).click();
  await page
    .getByRole("dialog", { name: "Duelar contra Chumley" })
    .getByRole("button", { name: "Começar o duelo" })
    .click();
  await expect(page).toHaveURL(/\/duelo\/\d+$/, { timeout: 15_000 });

  const result = await playUntilTheEnd(page);
  await expect(result.getByRole("table", { name: "DP do duelo" })).toBeVisible();
  await expect(result).not.toContainText("desistiu");
  await result.getByRole("link", { name: "Ver o replay" }).click();
  await expect(page.getByText(/^Turno 1 de \d+$/)).toBeVisible();
  await page.getByLabel("Velocidade").selectOption("Muito rápida");
  await page.getByRole("button", { name: "Reproduzir" }).click();
  await expect(page.getByRole("button", { name: "Pausar" })).toBeVisible();
});
