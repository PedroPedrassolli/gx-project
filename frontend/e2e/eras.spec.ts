import { expect, test } from "@playwright/test";
import { expectAccessible, mockSession } from "./support.ts";
import { mockApi } from "./layoutMocks.ts";
import { ERA_DATA, ERA_MATCH, ERA_MATERIALS, RECIPES } from "./eraMocks.ts";

test("as abas de época separam as cartas, e os filtros ganham Classe, escala e os tipos novos", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  await mockApi(page, 0, ERA_DATA);
  await page.goto("/cartas");

  const eras = page.getByRole("group", { name: "Época" });
  const status = page.getByRole("region", { name: "Cartas" }).getByRole("status");
  await expect(eras.getByRole("button")).toHaveText([
    /Todas/,
    /DM/,
    /GX/,
    /5D's/,
    /ZEXAL/,
    /Arc-V/,
  ]);
  await expect(status).toHaveText("5 cartas");
  await eras.getByRole("button", { name: "Arc-V" }).click();
  await expect(status).toHaveText("1 carta");
  await expect(page).toHaveURL(/epoca=arcv/);

  await eras.getByRole("button", { name: "Todas" }).click();
  await page.getByRole("button", { name: "Filtros", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Filtros" });
  await sheet.getByLabel("Nível ou Classe").selectOption("4");
  await sheet.getByLabel("Categoria").selectOption("Xyz");
  await expect(status).toHaveText("1 carta");
  await sheet.getByLabel("Categoria").selectOption("");
  await sheet.getByLabel("Nível ou Classe").selectOption("");
  await sheet.getByLabel("Escala de Pêndulo").selectOption("4");
  await expect(status).toHaveText("1 carta");
  await expectAccessible(page);
});

test("com 154 pacotes, o filtro e a coleção separam os pacotes por época", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await mockApi(page, 0, ERA_DATA);
  await page.goto("/cartas");
  await page.getByRole("button", { name: "Filtros", exact: true }).click();
  const groups = page.getByLabel("Pacote").locator("optgroup");
  await expect(groups).toHaveCount(5);
  await expect(groups.nth(2)).toHaveAttribute("label", "5D's");
  await expect(groups.nth(2).locator("option")).toHaveCount(3);

  await page.goto("/colecao/pacotes");
  const eras = page.getByRole("group", { name: "Época" });
  const shelf = page.locator(".pack-shelf").getByRole("listitem");
  await expect(eras.getByRole("button")).toHaveText([
    /14,3%$/,
    /33,7%$/,
    /26,2%$/,
    /5,5%$/,
    /1,2%$/,
    /0,2%$/,
  ]);
  await expect(shelf).toHaveCount(9);
  await eras.getByRole("button", { name: "5D's 5,5%" }).click();
  await expect(shelf).toHaveCount(3);
  await expect(page).toHaveURL(/epoca=5ds/);
  await expectAccessible(page);
});

test("escolher um pacote no filtro tira a época, que o pacote já define (GXP-362)", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  await mockApi(page, 0, ERA_DATA);
  await page.goto("/colecao");
  const eras = page.getByRole("group", { name: "Época" });
  await eras.getByRole("button", { name: "Arc-V" }).click();
  await expect(page).toHaveURL(/epoca=arcv/);

  await page.getByRole("button", { name: "Filtros", exact: true }).click();
  await page.getByLabel("Pacote").selectOption("Armadilhas da Cidade 2");
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL("/colecao?pacote=2");
  await expect(eras).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Armadilhas da Cidade 2" })).toBeVisible();

  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(eras).toBeVisible();
  await expect(page).toHaveURL("/colecao");
});

test("os textos chegam por época: os do começo antes do toque, os da época nova no toque", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  await mockApi(page, 0, ERA_DATA);
  const asked: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === "/api/cards/details") asked.push(url.search);
  });
  await page.goto("/cartas");
  await expect.poll(() => asked).toEqual(["?era=dm"]);

  await page.getByRole("button", { name: /Dragão Pêndulo/ }).click();
  await expect(page.locator("article.detail")).toContainText("Uma vez por turno");
  expect(asked).toEqual(["?era=dm", "?era=arcv"]);
});

test("a carta Pêndulo mostra a escala, a época e os dois textos; a Xyz mostra Classe", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  await mockApi(page, 0, ERA_DATA);
  await page.goto("/cartas?carta=4");

  const detail = page.locator("article.detail");
  await expect(detail).toContainText("★ Nível 7");
  await expect(detail).toContainText("◆ Escala 4");
  await expect(detail).toContainText("Arc-V");
  await expect(detail.getByRole("heading", { name: "Efeito de Pêndulo" })).toBeVisible();
  await expect(detail).toContainText("Uma vez por turno, durante a sua Fase Final.");
  await expect(detail.getByRole("heading", { name: "Efeito do monstro" })).toBeVisible();
  await expectAccessible(page);

  await page.goto("/cartas?carta=3");
  await expect(detail).toContainText("★ Classe 4");
  await expect(detail).not.toContainText("Efeito de Pêndulo");
});

test("a coleção conta cada época, e o deck diz a época mais nova e separa o Extra", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  await mockApi(page, 0, ERA_DATA);
  await page.goto("/colecao");
  const progress = page.locator(".era-progress li");
  await expect(progress).toHaveCount(5);
  await expect(progress.last()).toHaveText("Arc-V0,2%");
  const title = await page.getByRole("heading", { level: 1 }).boundingBox();
  const summary = await page.locator(".progress").boundingBox();
  expect(Math.abs((title?.y ?? 0) - (summary?.y ?? 99))).toBeLessThan(12);
  await expectAccessible(page);

  await page.goto("/decks");
  await expect(page.locator(".deck-tile-status").first()).toContainText("Arc-V");
  await page.goto("/decks/7");
  await expect(page.locator(".deck-status")).toContainText("Arc-V");
  await expect(page.getByRole("heading", { name: /^Sincro/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /^Xyz/ })).toBeVisible();
  await expectAccessible(page);
});

test("na mesa, as escalas, as matérias do Xyz e o Extra à vista aparecem para os dois lados", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  await mockApi(page, 0, { ...ERA_DATA, "/api/matches/5": ERA_MATCH });
  await page.goto("/duelo/5");

  const mine = page.getByRole("region", { name: /^Lado de/ }).last();
  const theirs = page.getByRole("region", { name: /^Lado de/ }).first();
  await expect(mine.getByRole("button", { name: /escala de Pêndulo 4$/ })).toBeVisible();
  await expect(
    mine.getByRole("button", { name: /escala de Pêndulo 12$/ }),
  ).not.toHaveAccessibleName(/ATK/);
  await expect(
    mine.getByRole("button", {
      name: /^Número 39: Utopia.*2 matérias Xyz: Mago Negro e Dragão da Poeira Estelar, efeito negado$/,
    }),
  ).toBeVisible();
  await expect(theirs.getByRole("button", { name: /Utopia.*sem matéria Xyz$/ })).toBeVisible();
  await expect(page.locator(".zone[data-scale]")).toHaveCount(4);
  await expectAccessible(page);

  await mine.getByRole("button", { name: /^Número 39: Utopia/ }).click();
  await expect(page.getByText("Matérias: Mago Negro e Dragão da Poeira Estelar")).toBeVisible();
  await page.keyboard.press("Escape");

  await theirs
    .getByRole("button", { name: /^Extra/ })
    .first()
    .click();
  const pile = page.getByRole("dialog", { name: /^Extra à vista de/ });
  await expect(pile.getByText("com a face para cima")).toBeVisible();
  await expect(pile.getByRole("group", { name: "Suas pilhas" })).toContainText("Extra 2");
  await expectAccessible(page);
});

for (const width of [360, 1280]) {
  test(`em ${width}px, a mesa mostra o nível mudado e o que está em vigor sem um selo cobrir o outro`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await mockSession(page, { loggedIn: true });
    await mockApi(page, 0, { ...ERA_DATA, "/api/matches/5": ERA_MATCH });
    await page.goto("/duelo/5");

    const mine = page.getByRole("region", { name: /^Lado de/ }).last();
    const stardust = mine.getByRole("button", {
      name: /^Dragão da Poeira Estelar.*Nível 6 agora, 2 marcadores$/,
    });
    await expect(mine.getByRole("button", { name: /Utopia.*Classe 5 agora/ })).toBeVisible();
    await expect(mine.locator(".card-level")).toHaveText(["★5", "★6"]);
    const covered = await page.evaluate(() => {
      const marks = [
        ".card-level",
        ".card-materials",
        ".card-counters",
        ".card-stats",
        ".card-hint",
      ];
      return [...document.querySelectorAll(".zone")].flatMap((zone) => {
        const boxes = [...zone.querySelectorAll(marks.join())].map((mark) => ({
          name: mark.className,
          box: mark.getBoundingClientRect(),
        }));
        return boxes.flatMap((a, index) =>
          boxes
            .slice(index + 1)
            .filter(
              (b) =>
                a.box.left < b.box.right &&
                b.box.left < a.box.right &&
                a.box.top < b.box.bottom &&
                b.box.top < a.box.bottom,
            )
            .map((b) => `${a.name} x ${b.name}`),
        );
      });
    });
    expect(covered).toEqual([]);
    await expectAccessible(page);

    await stardust.click();
    await expect(page.getByText("Nível 6 agora", { exact: true })).toBeVisible();
    for (const note of ["Não pode ser destruída em batalha", "Não pode atacar"]) {
      await expect(page.getByText(`Em vigor: ${note}`, { exact: true })).toBeVisible();
    }
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: /^Em vigor para .*2 efeitos$/ }).click();
    const notes = page.getByRole("dialog", { name: /^Em vigor para/ });
    await expect(notes.getByRole("listitem")).toHaveText([
      "Não pode ativar Armadilhas",
      "Não pode atacar diretamente",
    ]);
    await expectAccessible(page);
    await notes.getByRole("button", { name: "Fechar" }).click();
    await expect(notes).toBeHidden();
    await expect(mine.getByRole("button", { name: /^Em vigor para .*1 efeito$/ })).toBeVisible();
  });
}

test("a carta Pêndulo da mão vai para a zona dela, e a escala faz a Invocação-Pêndulo", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  await mockApi(page, 0, { ...ERA_DATA, "/api/matches/5": ERA_MATCH });
  await page.goto("/duelo/5");

  const name = /^Dragão Pêndulo de Olhos Anômalos/;
  await page.getByRole("list", { name: "Sua mão" }).getByRole("button", { name }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Colocar na Zona de Pêndulo" })).toBeVisible();
  await dialog.getByRole("button", { name: "Cancelar" }).click();

  await page.locator('[data-place="0-8-0"] button.card').click();
  await expect(dialog.getByRole("button", { name: "Fazer a Invocação-Pêndulo" })).toBeVisible();
});

test("ao desanexar, a pergunta mostra cada matéria e de qual zona ela sai", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await mockApi(page, 0, { ...ERA_DATA, "/api/matches/5": ERA_MATERIALS });
  await page.goto("/duelo/5");

  const dialog = page.getByRole("dialog", { name: "Escolha a Matéria Xyz para desanexar" });
  await expect(dialog.getByRole("radio")).toHaveCount(2);
  await expect(dialog).toContainText("Mago Negro (matéria na sua zona de monstro, 3ª da esquerda)");
});

test("a novidade da era DM aparece mesmo para quem já fechou a anterior, até a pessoa fechar", async ({
  page,
}) => {
  await mockSession(page);
  await mockApi(page, 0, ERA_DATA);
  await page.goto("/");
  await expect(page.locator("body")).toContainText("do primeiro anime até o Arc-V");
  const news = page.getByRole("region", { name: "Chegou a era DM" });
  await expect(news).toHaveCount(0);

  await mockSession(page, { loggedIn: true });
  await page.evaluate(() => localStorage.setItem("gx-novidade-das-epocas", "vista"));
  await page.reload();
  await expect(news.getByRole("link", { name: "Ver os rivais novos" })).toHaveAttribute(
    "href",
    "/personagens?epoca=dm",
  );
  await expectAccessible(page);
  await news.getByRole("button", { name: "Fechar" }).click();
  await expect(news).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(news).toHaveCount(0);
});

test("quem nunca venceu um personagem não vê a novidade, e o primeiro duelo fica à vista no celular", async ({
  page,
}) => {
  const { characters } = ERA_DATA["/api/characters"];
  const rivals = characters.map((rival) => ({ ...rival, wins: 0 }));
  await page.setViewportSize({ width: 360, height: 640 });
  await mockSession(page, { loggedIn: true });
  await mockApi(page, 0, {
    ...ERA_DATA,
    "/api/characters": { characters: rivals, starters: [] },
  });
  await page.goto("/");

  await expect(page.getByRole("link", { name: /^Duelar contra/ })).toBeInViewport();
  await expect(page.getByRole("region", { name: "Chegou a era DM" })).toHaveCount(0);
});

test("cada época tem a própria trilha de personagens, e o deck velho mostra o prêmio maior", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  await mockApi(page, 0, ERA_DATA);
  await page.goto("/personagens");

  const eras = page.getByRole("group", { name: "Época" });
  await expect(eras.getByRole("button", { name: "DM 1 de 2" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByText("Deck velho, prêmio maior.")).toHaveCount(0);
  await eras.getByRole("button", { name: "Arc-V 0 de 2" }).click();
  await expect(page).toHaveURL(/epoca=arcv/);
  await expect(page.getByText("Deck velho, prêmio maior.")).toBeVisible();
  await expect(page.getByText("Vença Yuya para liberar.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Trudge" })).toHaveCount(0);
  await expectAccessible(page);

  await page.getByRole("button", { name: "Duelar contra Yuya" }).click();
  const dialog = page.getByRole("dialog");
  const deckEras = dialog.getByRole("group", { name: "Época" });
  await expect(deckEras.getByRole("button")).toHaveText([
    /1 deck$/,
    /0 decks$/,
    /0 decks$/,
    /0 decks$/,
    /1 deck$/,
  ]);
  await expect(dialog.getByRole("radio")).toHaveCount(1);
  await expect(dialog.getByRole("radio", { name: /Arc-V · \+2\.250 DP/ })).toBeChecked();
  await deckEras.getByRole("button", { name: "DM 1 deck" }).click();
  await expect(
    dialog.getByRole("radio", { name: /DM · \+6\.750 DP \(4 épocas atrás\)/ }),
  ).toBeChecked();
  await deckEras.getByRole("button", { name: "5D's 0 decks" }).click();
  await expect(dialog.getByRole("button", { name: "Começar o duelo" })).toHaveCount(0);
  await expect(dialog.getByRole("link", { name: "Monte um deck" })).toHaveAttribute(
    "href",
    "/decks",
  );
  await expectAccessible(page);
});

test("a loja separa os pacotes por época, e o do topo diz quem vencer", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await mockApi(page, 0, ERA_DATA);
  await page.goto("/loja");

  const eras = page.getByRole("group", { name: "Época" });
  const status = page.getByRole("search").getByRole("status");
  const tiles = page.locator(".pack-tile");
  await expect(status).toHaveText("9 pacotes");
  await expect(tiles.first().locator(".pack-era")).toHaveText("DM");

  await eras.getByRole("button", { name: "5D's" }).click();
  await expect(status).toHaveText("3 de 9 pacotes");
  await expect(page).toHaveURL(/epoca=5ds/);
  await expect(page.locator(".pack-era")).toHaveCount(0);
  await expect(tiles.filter({ hasText: "Jardim de Espinhos" })).toContainText("Vença Akiza.");
  await expectAccessible(page);

  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await page.getByLabel("Buscar pacote ou carta").fill("utopia");
  await expect(status).toHaveText("2 de 9 pacotes");
  await expect(tiles.first()).toContainText("Tem Número 39: Utopia");
});

test("as missões Fora de época ficam num grupo só delas, e os desafios novos numa lista à parte", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  await mockApi(page, 0, ERA_DATA);
  await page.goto("/desafios");

  const outOfTime = page.getByRole("region", { name: "Fora de época" });
  await expect(outOfTime.getByRole("listitem")).toHaveCount(2);
  await expect(outOfTime).toContainText("Dá uma Ultra rara do 5D's.");
  await expect(page.getByRole("region", { name: "Missões", exact: true })).toContainText(
    "Torneio Slifer Vermelho",
  );
  const challenges = page.getByRole("region", { name: "Desafios" });
  await expect(
    challenges.getByRole("heading", { name: /^Das épocas novas 1 de 2$/ }),
  ).toBeVisible();
  await expect(challenges.getByRole("listitem")).toHaveCount(3);
  await challenges.getByLabel("Só os que faltam").check();
  await expect(challenges.getByRole("listitem")).toHaveCount(2);
  await expectAccessible(page);
});

test("quem copiar sai separado por época, com quantos a pessoa venceu em cada uma (GXP-354)", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  await mockApi(page, 0, { ...ERA_DATA, ...RECIPES });
  await page.goto("/decks");
  await page.getByRole("button", { name: "Copiar deck de personagem" }).click();

  const dialog = page.getByRole("dialog");
  const eras = dialog.getByRole("group", { name: "Época" });
  await expect(eras.getByRole("button")).toHaveText([
    /0 de 1$/,
    /0 de 1$/,
    /2 de 3$/,
    /0 de 1$/,
    /1 de 2$/,
  ]);
  await expect(dialog).toHaveAccessibleName("Copiar o deck de Trudge");
  await expect(dialog.getByRole("radio")).toHaveCount(2);
  await dialog.getByRole("radio", { name: /^Leo/ }).check();
  await expect(dialog).toHaveAccessibleName("Copiar o deck de Leo");

  await eras.getByRole("button", { name: "Arc-V 1 de 2" }).click();
  await expect(dialog.getByRole("radio")).toHaveCount(1);
  await expect(dialog).toHaveAccessibleName("Copiar o deck de Yuya");
  await expectAccessible(page);

  await eras.getByRole("button", { name: "ZEXAL 0 de 1" }).click();
  await expect(dialog.getByRole("radio")).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: "Criar o deck" })).toHaveCount(0);
  await expect(dialog).toContainText("nenhum personagem da época ZEXAL");
  await expect(dialog.getByRole("link", { name: "Personagens" })).toHaveAttribute(
    "href",
    "/personagens?epoca=zexal",
  );
  await expectAccessible(page);
});

test("no conversor, a época escolhida muda as cartas que podem sair e vai no pedido", async ({
  page,
}) => {
  const sent: unknown[] = [];
  await mockSession(page, { loggedIn: true });
  await mockApi(page, 0, ERA_DATA);
  await page.route("**/api/shop/converter/groups/10?*", (route) => {
    const zexal = route.request().url().endsWith("era=zexal");
    return route.fulfill({ json: { data: { amount: 10, cards: [zexal ? 3 : 1] } } });
  });
  await page.route("**/api/shop/conversions", (route) => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ status: 201, json: { data: { card_id: 3, amount: 10, new: true } } });
  });
  await page.goto("/loja/conversor");

  await page.getByRole("button", { name: "Escolher", exact: true }).click();
  await page.getByText("Ver as cartas que podem sair com 10").click();
  await expect(page.locator(".converter-group li")).toHaveText(["Mago Negro"]);
  const eras = page.getByRole("group", { name: "Época da carta que sai" });
  await expect(eras.getByRole("button")).toHaveCount(4);
  const [group, last] = await Promise.all([
    eras.boundingBox(),
    eras.getByRole("button", { name: "Arc-V" }).boundingBox(),
  ]);
  const gap = (group?.x ?? 0) + (group?.width ?? 0) - (last?.x ?? 0) - (last?.width ?? 0);
  expect(gap, "as abas vão até o fim da barra").toBeLessThan(5);
  await eras.getByRole("button", { name: "ZEXAL" }).click();
  await expect(page.locator(".converter-group li")).toHaveText(["Número 39: Utopia"]);
  await expectAccessible(page);

  await page.getByRole("button", { name: "Converter 10 cartas" }).click();
  await expect(page.getByRole("heading", { name: "Você trocou 10 cartas por:" })).toBeVisible();
  expect(sent).toEqual([expect.objectContaining({ era: "zexal" })]);
});
