import { expect, test } from "@playwright/test";
import { layoutProblems, WIDTHS } from "./layoutCheck.ts";
import { expectAccessible, mockSession, PASSWORD, PLAYER } from "./support.ts";

const topbar = (page: import("@playwright/test").Page) =>
  page.getByRole("navigation", { name: "Principal" });

test("entra com e-mail e senha e vê o apelido na barra do topo", async ({ page }) => {
  await mockSession(page);
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(PLAYER.email);
  await page.getByLabel("Senha", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar" }).click();

  await expect(page).toHaveURL("/");
  await expect(page.getByRole("banner").getByRole("link", { name: "JadenYuki" })).toBeVisible();
});

test("no login, o e-mail usa o teclado de e-mail e a senha pode aparecer", async ({ page }) => {
  await mockSession(page);
  await page.goto("/entrar");
  const email = page.getByLabel("E-mail");
  const password = page.getByLabel("Senha", { exact: true });
  await expect(email).toHaveAttribute("type", "email");
  await expect(email).toHaveAttribute("autocomplete", "email");
  await expect(password).toHaveAttribute("autocomplete", "current-password");

  await password.fill(PASSWORD);
  await page.getByLabel("Mostrar senha").check();
  await expect(password).toHaveAttribute("type", "text");
  await expect(password).toHaveValue(PASSWORD);
  await page.getByLabel("Mostrar senha").uncheck();
  await expect(password).toHaveAttribute("type", "password");

  await expectAccessible(page);
});

test("no computador, a chamada com três cartas fica ao lado do formulário; no celular, cabe sem rolar", async ({
  page,
}) => {
  await mockSession(page);
  await page.goto("/entrar");
  const main = page.getByRole("main");
  const fan = main.locator(".sign-in-fan");
  await expect(fan.locator("img")).toHaveCount(3);
  await expect(fan).toBeVisible();
  const call = await main.getByText("Duele com as cartas da era GX").boundingBox();
  const panel = await main.getByRole("region", { name: "Entrar" }).boundingBox();
  expect(panel?.x ?? 0).toBeGreaterThan((call?.x ?? 0) + (call?.width ?? 0) - 1);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(fan).toBeHidden();
  await expect(main.getByRole("link", { name: "Criar conta" })).toBeInViewport();
  await expect(main.getByRole("button", { name: "Entrar" })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await expectAccessible(page);
});

test("com as novas eras abertas, a chamada fala das cartas até o Arc-V e cabe ao lado do formulário", async ({
  page,
}) => {
  await mockSession(page, { new_eras: true });
  await page.goto("/entrar");
  const main = page.getByRole("main");
  const headline = main.getByText("Duele com as cartas do primeiro anime até o Arc-V");
  const panel = main.getByRole("region", { name: "Entrar" });
  await expect(headline).toBeVisible();

  for (const width of [1024, 1280, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const call = await headline.boundingBox();
    const form = await panel.boundingBox();
    expect((call?.x ?? 0) + (call?.width ?? 0)).toBeLessThanOrEqual((form?.x ?? 0) + 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(main.getByRole("button", { name: "Entrar" })).toBeInViewport();
  await expect(main.getByRole("link", { name: "Criar conta" })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("mostra o erro do login e fica na página", async ({ page }) => {
  await mockSession(page);
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(PLAYER.email);
  await page.getByLabel("Senha", { exact: true }).fill("errada123");
  await page.getByRole("button", { name: "Entrar" }).click();

  await expect(page.getByRole("alert")).toHaveText("E-mail ou senha incorretos.");
  await expect(page).toHaveURL("/entrar");
});

test("quem não tem conta acha o cadastro no topo e no entrar", async ({ page }) => {
  await mockSession(page);
  await page.goto("/");
  await topbar(page).getByRole("link", { name: "Criar conta" }).click();
  await expect(page).toHaveURL("/cadastro");

  await page.goto("/entrar");
  await page.getByRole("main").getByRole("link", { name: "Criar conta" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Criar conta" })).toBeVisible();
});

test("sai pela página da conta", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await page.goto("/conta");
  await page.getByRole("main").getByRole("button", { name: "Sair da conta" }).click();

  await expect(topbar(page).getByRole("link", { name: "Entrar" })).toBeVisible();
});

test("página que não existe avisa e leva de volta", async ({ page }) => {
  await mockSession(page);
  await page.goto("/nada-aqui");

  await expect(
    page.getByRole("heading", { level: 1, name: "Página não encontrada" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Voltar para o começo" })).toHaveAttribute(
    "href",
    "/",
  );
});

test("a página de entrar passa no axe, também com erro na tela", async ({ page }) => {
  await mockSession(page);
  await page.goto("/entrar");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("alert")).toBeVisible();

  await expectAccessible(page);
});

test.describe("cadastro", () => {
  test.beforeEach(async ({ page }) => {
    await mockSession(page);
    await page.route("**/api/registrations", (route) => {
      const form = route.request().postDataJSON();
      if (!form.terms_accepted) {
        return route.fulfill({
          status: 422,
          json: {
            error: {
              status: 422,
              message: "Confira os campos.",
              fields: {
                terms: ["aceite os termos de uso e a política de privacidade para criar a conta"],
              },
            },
          },
        });
      }
      if (form.nickname === "Mestre_Porra") {
        return route.fulfill({
          status: 422,
          json: {
            error: {
              status: 422,
              message: "Confira os campos.",
              fields: {
                nickname: ["não é permitido"],
                birth_date: ["precisa ser de quem tem 13 anos ou mais"],
              },
            },
          },
        });
      }
      return route.fulfill({ status: 201, json: { user: PLAYER } });
    });
    await page.goto("/cadastro");
  });

  const terms = (page: import("@playwright/test").Page) =>
    page.getByRole("checkbox", { name: /Li e aceito os Termos de uso/ });

  async function fill(page: import("@playwright/test").Page, nickname: string, accept = true) {
    await page.getByLabel("E-mail").fill(PLAYER.email);
    await page.getByLabel("Senha", { exact: true }).fill(PASSWORD);
    await page.getByLabel("Apelido").fill(nickname);
    await page.getByLabel("Data de nascimento").fill("2010-05-01");
    if (accept) await terms(page).check();
    await page.getByRole("main").getByRole("button", { name: "Criar conta" }).click();
  }

  test("o apelido não vira o usuário do gerenciador de senhas, e a senha pode aparecer", async ({
    page,
  }) => {
    await expect(page.getByLabel("E-mail")).toHaveAttribute("autocomplete", "email");
    await expect(page.getByLabel("Senha", { exact: true })).toHaveAttribute(
      "autocomplete",
      "new-password",
    );
    await expect(page.getByLabel("Apelido")).toHaveAttribute("autocomplete", "nickname");

    await page.getByLabel("Senha", { exact: true }).fill(PASSWORD);
    await page.getByLabel("Mostrar senha").check();
    await expect(page.getByLabel("Senha", { exact: true })).toHaveAttribute("type", "text");
  });

  test("cria a conta e pede para confirmar o e-mail", async ({ page }) => {
    await fill(page, "JadenYuki");

    await expect(page.getByRole("heading", { level: 1, name: "Conta criada!" })).toBeVisible();
    await expect(page.getByRole("status")).toContainText(PLAYER.email);
    await expect(page.getByRole("status")).toContainText("Procure por “Duel Project” no spam");
  });

  test("no celular, o aviso de conta criada fica à vista e leva ao primeiro duelo", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await fill(page, "JadenYuki");

    await expect(page.getByRole("heading", { level: 1, name: "Conta criada!" })).toBeInViewport();
    await expect(page.getByRole("status")).toBeFocused();
    await expect(page.getByRole("link", { name: "Jogar o primeiro duelo" })).toHaveAttribute(
      "href",
      "/jogar",
    );
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      expect(await layoutProblems(page), `${width}px`).toEqual([]);
    }
  });

  test("pede o aceite dos termos, com os links para ler antes", async ({ page }) => {
    await expect(page.getByRole("link", { name: "Termos de uso" }).first()).toHaveAttribute(
      "target",
      "_blank",
    );
    await expect(page.getByRole("link", { name: "Termos de uso" }).first()).toHaveAccessibleName(
      "Termos de uso (abre em outra aba)",
    );
    await fill(page, "JadenYuki", false);

    await expect(terms(page)).toHaveAttribute("aria-invalid", "true");
    await expect(terms(page)).toBeFocused();
    await expect(terms(page)).toHaveAccessibleDescription(
      "Aceite os termos de uso e a política de privacidade para criar a conta.",
    );
    await terms(page).check();
    await page.getByRole("main").getByRole("button", { name: "Criar conta" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Conta criada!" })).toBeVisible();
  });

  test("mostra o erro de cada campo ao lado dele, e passa no axe", async ({ page }) => {
    await fill(page, "Mestre_Porra");

    await expect(page.getByLabel("Apelido")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByLabel("Apelido")).toBeFocused();
    await expect(page.getByLabel("Apelido")).toHaveAccessibleDescription(/Não é permitido\./);
    await expect(page.getByLabel("Data de nascimento")).toHaveAccessibleDescription(
      /Precisa ser de quem tem 13 anos ou mais\./,
    );
    await expect(page.getByLabel("E-mail")).not.toHaveAttribute("aria-invalid", "true");

    await expectAccessible(page);
  });
});

test("pede para confirmar o e-mail e manda o link de novo", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await page.route("**/api/email_verification", (route) => route.fulfill({ status: 202 }));
  await page.goto("/");

  const notice = page.getByRole("status").filter({ hasText: "Confirme seu e-mail" });
  await expect(notice).toContainText(PLAYER.email);
  await expect(notice).toContainText("Procure por “Duel Project” no spam");
  await notice.getByRole("button", { name: "Mandar de novo" }).click();
  await expect(notice).toContainText("Mandamos de novo.");

  await expectAccessible(page);
});
