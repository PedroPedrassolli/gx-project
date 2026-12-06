import { expect, test } from "@playwright/test";
import { expectAccessible, mockSession } from "./support.ts";

const challenges = [
  {
    number: 1,
    label: "Causar 10.000 ou mais de dano de batalha num duelo",
    done: true,
    possible: true,
  },
  { number: 25, label: "Vencer uma partida melhor de três", done: false, possible: false },
  { number: 26, label: "Empatar um duelo", done: false, possible: true },
];

const HINT = "Conta a vitória de todo duelo com pelo menos 3 turnos e 1 minuto.";
const missions = [
  {
    id: "torneio_slifer_red",
    name: "Torneio Slifer Red",
    goal: "Vença 10 duelos",
    reward: "Libera os pacotes Test of Luck e Power of the Heroes",
    progress: 4,
    target: 10,
    done: false,
    repeats: false,
  },
  {
    id: "carta_da_semana",
    name: "Carta da semana",
    goal: "Vença 5 duelos na mesma semana",
    reward: "Dá a carta da vez",
    progress: 5,
    target: 5,
    done: true,
    repeats: true,
  },
];

test("a lista mostra o progresso, os concluídos e os que ainda não dá para concluir", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  await page.route("**/api/missions", (route) =>
    route.fulfill({ json: { data: missions, meta: { hint: HINT } } }),
  );
  await page.route("**/api/challenges", (route) =>
    route.fulfill({ json: { data: { done: 1, total: 104, challenges } } }),
  );
  await page.goto("/desafios");

  await expect(
    page.getByRole("heading", { name: "Você concluiu 1 de 104 desafios" }),
  ).toBeVisible();
  const cards = page.locator("ul.missions").getByRole("listitem");
  await expect(cards.nth(0)).toContainText("Torneio Slifer Red");
  await expect(cards.nth(0)).toContainText("Vença 10 duelos. Libera os pacotes");
  await expect(cards.nth(0)).toContainText("4 de 10");
  await expect(cards.nth(1)).toContainText("Concluída nesta semana; volta na segunda-feira");
  await expect(page.getByText(HINT)).toBeVisible();
  const items = page.locator("ol.challenges").getByRole("listitem");
  await expect(items).toHaveText([
    "Causar 10.000 ou mais de dano de batalha num dueloConcluído",
    "Vencer uma partida melhor de trêsEm breve",
    "Empatar um duelo",
  ]);
  await expectAccessible(page);

  await page.getByLabel("Só os que faltam").check();
  await expect(items).toHaveCount(2);
});

test("a conta leva para os desafios", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await page.route("**/api/challenges", (route) =>
    route.fulfill({ json: { data: { done: 0, total: 104, challenges: [] } } }),
  );
  await page.goto("/conta");
  await page.getByRole("link", { name: "Ver as missões e os desafios" }).click();

  await expect(page).toHaveURL("/desafios");
});

test("sem conexão, missões e desafios dizem o que houve e tentam de novo", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  let offline = true;
  await page.route("**/api/missions", (route) =>
    offline
      ? route.abort("internetdisconnected")
      : route.fulfill({ json: { data: missions, meta: { hint: HINT } } }),
  );
  await page.route("**/api/challenges", (route) =>
    offline
      ? route.abort("internetdisconnected")
      : route.fulfill({ json: { data: { done: 1, total: 104, challenges } } }),
  );
  await page.goto("/desafios");

  const alerts = page.getByRole("main").getByRole("alert");
  await expect(alerts).toHaveCount(2);
  await expect(alerts.first()).toContainText("Não deu para carregar as missões. Sem conexão");
  await expect(alerts.last()).toContainText("Não deu para carregar os desafios. Sem conexão");
  await expectAccessible(page);

  offline = false;
  const retry = page.getByRole("button", { name: "Tentar de novo" });
  await retry.first().click();
  await expect(retry).toHaveCount(1);
  await retry.click();
  await expect(alerts).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Você concluiu 1 de 104 desafios" }),
  ).toBeVisible();
});
