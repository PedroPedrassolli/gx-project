import { expect, test, type Browser, type Page } from "@playwright/test";
import { signIn } from "./support.ts";

async function player(browser: Browser, email: string) {
  const page = await (await browser.newContext()).newPage();
  await signIn(page, email);
  return page;
}

const ready = (page: Page) => page.getByRole("button", { name: "Estou pronto" }).click();

test("duelo 1x1: sala com limite de época, os dois prontos, jogadas, desistência, resultado e replay", async ({
  browser,
}) => {
  const jaden = await player(browser, "jaden@example.com");
  const syrus = await player(browser, "syrus@example.com");

  await jaden.getByRole("link", { name: "Jogar" }).first().click();
  await jaden.getByRole("link", { name: "Criar ou entrar" }).click();
  await jaden.getByLabel("Limite de época").selectOption("Decks até o 5D's");
  await jaden.getByRole("button", { name: "Criar sala" }).click();
  const title = jaden.getByRole("heading", { level: 1 });
  await expect(title).toHaveText(/^Sala [A-Z2-9]{6}$/);
  const code = (await title.textContent())?.slice(-6) ?? "";

  await syrus.goto("/salas");
  await syrus.getByLabel("Código da sala").fill(code);
  await syrus.getByRole("button", { name: "Ir para a sala" }).click();
  await expect(syrus.getByRole("heading", { name: `Sala ${code}` })).toBeVisible();
  await expect(syrus.getByText("Decks até o 5D's", { exact: true })).toBeVisible();
  await syrus.getByRole("button", { name: "Entrar na sala" }).click();
  await expect(syrus.getByRole("list", { name: "Lugares" })).toContainText("Jaden");

  await syrus.getByRole("button", { name: "Trocar deck" }).click();
  const choice = syrus.getByRole("dialog");
  await choice.getByRole("button", { name: "Arc-V 1 deck" }).click();
  await expect(choice.getByRole("radio", { name: /^Deck do Arc-V/ })).toBeChecked();
  await expect(choice.getByRole("button", { name: "Usar este deck" })).toBeDisabled();
  await expect(choice.getByText(/^Este deck tem carta do Arc-V/)).toBeVisible();
  await choice.getByRole("button", { name: /^DM / }).click();
  await choice.getByRole("button", { name: "Usar este deck" }).click();

  await ready(jaden);
  await ready(syrus);
  await jaden
    .getByRole("group", { name: "Sua mão" })
    .getByRole("button", { name: "Pedra" })
    .click();
  await syrus
    .getByRole("group", { name: "Sua mão" })
    .getByRole("button", { name: "Tesoura" })
    .click();
  await jaden.getByRole("button", { name: "Começar", exact: true }).click();
  for (const page of [jaden, syrus])
    await expect(page).toHaveURL(/\/duelo\/\d+$/, { timeout: 15_000 });

  const status = (page: Page) => page.getByRole("status").filter({ hasText: /Sua vez|Vez de/ });
  await expect(status(jaden)).toHaveText("Sua vez.");
  const [first, second] = [jaden, syrus];
  const firstName = "Jaden";

  await first.getByRole("button", { name: "Todas as ações" }).click();
  const set = first
    .getByRole("dialog", { name: "Fase principal: o que fazer?" })
    .getByRole("button", { name: /^Baixar .+ \(mão\)/ })
    .first();
  if ((await set.count()) === 0) await first.keyboard.press("Escape");
  if ((await set.count()) > 0) {
    await set.click();
    const field = second
      .getByRole("list", { name: `Monstros de ${firstName}` })
      .or(second.getByRole("list", { name: `Magias e armadilhas de ${firstName}` }))
      .or(second.getByRole("group", { name: `Campo de ${firstName}` }));
    await expect(field.getByRole("img", { name: "Carta virada para baixo" })).toHaveCount(1, {
      timeout: 15_000,
    });
  }
  await first.getByRole("button", { name: "Encerrar o turno" }).click();
  await expect(second.getByText(/^Turno 2, vez de/)).toBeVisible({ timeout: 15_000 });

  await second.getByRole("button", { name: "Desistir" }).click();
  await second
    .getByRole("dialog", { name: "Desistir do duelo?" })
    .getByRole("button", { name: "Desistir" })
    .click();
  await expect(second.getByRole("heading", { name: /venceu\./ })).toBeVisible();
  await expect(first.getByRole("heading", { name: "Você venceu!" })).toBeVisible({
    timeout: 15_000,
  });
  await expect(first.getByText(/desistiu\./)).toBeVisible();

  await first.getByRole("link", { name: "Ver o replay" }).click();
  await expect(first.getByText(/Turno 1 de 2/)).toBeVisible();
  await first.getByLabel("Ir para o turno").selectOption("2");
  await expect(first.getByText(/Turno 2 de 2/)).toBeVisible();

  await second.getByRole("button", { name: "Revanche" }).click();
  await expect(second).toHaveURL(new RegExp(`/salas/${code}$`));
  await expect(second.getByRole("button", { name: "Não estou pronto" })).toBeVisible();
});
