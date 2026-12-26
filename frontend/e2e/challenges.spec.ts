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

const eras = {
  done: 0,
  total: 1,
  challenges: [
    { number: 201, label: "Fazer 3 Invocações-Sincro num duelo", done: false, possible: true },
  ],
};

const HINT = "Conta a vitória de todo duelo com pelo menos 3 turnos e 1 minuto.";
const missions = [
  {
    id: "torneio_slifer_red",
    name: "Torneio Slifer Vermelho",
    goal: "Vença 10 duelos",
    reward: "Libera Teste de Sorte e Poder dos Heróis na loja",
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

const DAILY_HINT =
  "Contam os duelos do dia com pelo menos 3 turnos e 1 minuto. Missões novas à meia-noite (horário de Brasília).";
const daily = [
  {
    id: "jogar_2",
    name: "Jogar 2 duelos",
    difficulty: "facil",
    difficulty_label: "Fácil",
    dp: 100,
    progress: 1,
    target: 2,
    done: false,
  },
  {
    id: "dano_de_batalha_8000",
    name: "Causar 8.000 de dano de batalha",
    difficulty: "media",
    difficulty_label: "Média",
    dp: 250,
    progress: 8000,
    target: 8000,
    done: true,
  },
  {
    id: "dano_20000",
    name: "Causar 20.000 de dano",
    difficulty: "dificil",
    difficulty_label: "Difícil",
    dp: 500,
    progress: 12500,
    target: 20000,
    done: false,
  },
];

test("a lista mostra o progresso, os concluídos e os que ainda não dá para concluir", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  await page.route("**/api/missions", (route) =>
    route.fulfill({ json: { data: missions, meta: { hint: HINT } } }),
  );
  await page.route("**/api/daily_missions", (route) =>
    route.fulfill({ json: { data: daily, meta: { hint: DAILY_HINT } } }),
  );
  await page.route("**/api/challenges", (route) =>
    route.fulfill({ json: { data: { done: 1, total: 104, challenges, eras } } }),
  );
  await page.goto("/desafios");

  const today = page.getByRole("region", { name: "Missões de hoje" }).getByRole("listitem");
  await expect(today).toHaveText([
    "Jogar 2 duelosFácil1 de 2+100 DP",
    "Causar 8.000 de dano de batalhaMédiaConcluída✓ +250 DP",
    "Causar 20.000 de danoDifícil12.500 de 20.000+500 DP",
  ]);
  await expect(page.getByText(DAILY_HINT)).toBeVisible();

  await expect(page.getByText("1 de 104 desafios concluídos")).toBeVisible();
  const cards = page.getByRole("region", { name: "Missões", exact: true }).getByRole("listitem");
  await expect(cards.nth(0)).toContainText("Torneio Slifer Vermelho");
  await expect(cards.nth(0)).toContainText("Vença 10 duelos. Libera Teste de Sorte");
  await expect(cards.nth(0)).toContainText("4 de 10");
  await expect(cards.nth(1)).toContainText("Concluída nesta semana; volta na segunda-feira");
  await expect(page.getByText(HINT)).toBeVisible();
  const items = page.locator("ol.challenges").getByRole("listitem");
  await expect(items).toHaveText([
    "Fazer 3 Invocações-Sincro num duelo",
    "Causar 10.000 ou mais de dano de batalha num duelo✓ Concluído",
    "Vencer uma partida melhor de trêsEm breve",
    "Empatar um duelo",
  ]);
  await expectAccessible(page);

  await page.getByLabel("Só os que faltam").check();
  await expect(items).toHaveCount(3);
});

test("missão concluída mostra a barra cheia, mesmo com a contagem de agora menor", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  const obelisk = {
    id: "torneio_obelisk_blue",
    name: "Torneio Obelisco Azul",
    goal: "Vencer 60 duelos",
    reward: "Libera Banner of Courage e Sadie's Special Pack na loja",
    progress: 35,
    target: 60,
    done: true,
    repeats: false,
  };
  await page.route("**/api/missions", (route) =>
    route.fulfill({ json: { data: [obelisk], meta: { hint: HINT } } }),
  );
  await page.route("**/api/daily_missions", (route) =>
    route.fulfill({
      json: { data: [{ ...daily[2], progress: 12500, done: true }], meta: { hint: DAILY_HINT } },
    }),
  );
  await page.route("**/api/challenges", (route) =>
    route.fulfill({ json: { data: { done: 1, total: 104, challenges, eras } } }),
  );
  await page.goto("/desafios");

  const mission = page.getByRole("region", { name: "Missões", exact: true }).getByRole("listitem");
  await expect(mission).toContainText("Concluída");
  await expect(mission.locator("progress")).toHaveJSProperty("value", 60);
  const today = page.getByRole("region", { name: "Missões de hoje" }).getByRole("listitem");
  await expect(today).toContainText("Concluída");
  await expect(today.locator("progress")).toHaveJSProperty("value", 20000);
});

test("as listas só aparecem quando as três chegam, para a de cima não empurrar as outras", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/daily_missions", async (route) => {
    await held;
    await route.fulfill({ json: { data: daily, meta: { hint: DAILY_HINT } } });
  });
  await page.route("**/api/missions", (route) =>
    route.fulfill({ json: { data: missions, meta: { hint: HINT } } }),
  );
  await page.route("**/api/challenges", (route) =>
    route.fulfill({ json: { data: { done: 1, total: 104, challenges, eras } } }),
  );
  await page.goto("/desafios");

  await expect(page.getByText("Carregando as missões e os desafios…")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Missões", exact: true })).toHaveCount(0);
  release();
  await expect(page.getByRole("heading", { name: "Missões de hoje" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Missões", exact: true })).toBeVisible();
  await expect(page.getByText("Carregando as missões e os desafios…")).toHaveCount(0);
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
  await page.route("**/api/daily_missions", (route) =>
    offline
      ? route.abort("internetdisconnected")
      : route.fulfill({ json: { data: daily, meta: { hint: DAILY_HINT } } }),
  );
  await page.route("**/api/missions", (route) =>
    offline
      ? route.abort("internetdisconnected")
      : route.fulfill({ json: { data: missions, meta: { hint: HINT } } }),
  );
  await page.route("**/api/challenges", (route) =>
    offline
      ? route.abort("internetdisconnected")
      : route.fulfill({ json: { data: { done: 1, total: 104, challenges, eras } } }),
  );
  await page.goto("/desafios");

  const alerts = page.getByRole("main").getByRole("alert");
  await expect(alerts).toHaveCount(3);
  await expect(alerts.nth(0)).toContainText(
    "Não deu para carregar as missões de hoje. Sem conexão",
  );
  await expect(alerts.nth(1)).toContainText("Não deu para carregar as missões. Sem conexão");
  await expect(alerts.nth(2)).toContainText("Não deu para carregar os desafios. Sem conexão");
  await expectAccessible(page);

  offline = false;
  const retry = page.getByRole("button", { name: "Tentar de novo" });
  await retry.first().click();
  await expect(retry).toHaveCount(2);
  await retry.first().click();
  await expect(retry).toHaveCount(1);
  await retry.click();
  await expect(alerts).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Missões de hoje" })).toBeVisible();
  await expect(page.getByText("1 de 104 desafios concluídos")).toBeVisible();
});

test("cada missão é uma linha com a arte; duas colunas no computador e uma no celular", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  await page.route("**/api/missions", (route) =>
    route.fulfill({ json: { data: missions, meta: { hint: HINT } } }),
  );
  await page.route("**/api/daily_missions", (route) =>
    route.fulfill({ json: { data: daily, meta: { hint: DAILY_HINT } } }),
  );
  await page.route("**/api/challenges", (route) =>
    route.fulfill({ json: { data: { done: 1, total: 104, challenges, eras } } }),
  );
  const rows = page.getByRole("region", { name: "Missões de hoje" }).getByRole("listitem");
  const tops = () =>
    rows.evaluateAll((items) => items.map((item) => Math.round(item.getBoundingClientRect().top)));

  await page.goto("/desafios");
  await expect(rows.first().locator(".mission-art img")).toHaveAttribute("src", /40640057/);
  const wide = await tops();
  expect(wide[0]).toBe(wide[1]);
  expect(wide[2]).toBeGreaterThan(wide[0] ?? 0);
  await expect(rows.nth(1).locator(".mission-prize")).toHaveCSS("color", "rgb(111, 224, 176)");

  await page.setViewportSize({ width: 390, height: 844 });
  const narrow = await tops();
  expect(narrow[1]).toBeGreaterThan(narrow[0] ?? 0);
  const title = await page.getByRole("heading", { level: 1 }).boundingBox();
  const total = await page.getByText("1 de 104 desafios concluídos").boundingBox();
  expect(total?.y ?? 0).toBeGreaterThan((title?.y ?? 0) + (title?.height ?? 0) - 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await expectAccessible(page);
});
