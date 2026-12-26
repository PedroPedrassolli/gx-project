import { expect, test } from "@playwright/test";
import { expectAccessible, mockSession } from "./support.ts";
import { mockApi } from "./layoutMocks.ts";
import { ERA_DATA } from "./eraMocks.ts";

test("a loja tem a aba do DM, com os pacotes dele, e a do GX fica só com os do GX", async ({
  page,
}) => {
  await mockSession(page, { loggedIn: true });
  await mockApi(page, 0, ERA_DATA);
  await page.goto("/loja");

  const eras = page.getByRole("group", { name: "Época" });
  const status = page.getByRole("search").getByRole("status");
  const tiles = page.locator(".pack-tile h2");
  await expect(eras.getByRole("button")).toHaveCount(6);
  await expect(status).toHaveText("9 pacotes");
  await expect(page.locator(".pack-era").first()).toHaveText("DM");

  await eras.getByRole("button", { name: "DM", exact: true }).click();
  await expect(status).toHaveText("2 de 9 pacotes");
  await expect(tiles).toHaveText(["Beginner Monsters", "Beginner Traps"]);
  await expect(page).toHaveURL(/epoca=dm/);
  await page.getByText("Liberados", { exact: true }).click();
  await expect(tiles).toHaveText(["Beginner Monsters"]);
  await expectAccessible(page);

  await page.goto("/loja?epoca=gx");
  await expect(eras.getByRole("button", { name: "GX", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(tiles).toHaveText(["Poder dos Heróis"]);
});

test("a coleção mostra as cinco épocas, e Por pacote separa os do DM", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await mockApi(page, 0, ERA_DATA);
  await page.goto("/colecao");
  await expect(page.locator(".era-progress li")).toHaveText([
    /^DM\s*33,7%/,
    /^GX\s*26,2%/,
    /^5D's/,
    /^ZEXAL/,
    /^Arc-V/,
  ]);

  await page.goto("/colecao/pacotes");
  const shelf = page.locator(".pack-shelf").getByRole("listitem");
  await expect(shelf).toHaveCount(9);
  await page.getByRole("group", { name: "Época" }).getByRole("button", { name: /^DM / }).click();
  await expect(shelf).toHaveCount(2);
  await expectAccessible(page);
});

test("o DM tem a trilha dele, e o deck só do DM ganha mais também contra o GX", async ({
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
  await expect(
    page.getByRole("region", { name: "Deck inicial · DM Mago e Cavaleiro" }),
  ).toBeVisible();
  await expect(page.getByText("Deck velho, prêmio maior.")).toHaveCount(0);
  await eras.getByRole("button", { name: "GX 0 de 1" }).click();
  await expect(page.getByText("Deck velho, prêmio maior.")).toBeVisible();

  await page.getByRole("button", { name: "Duelar contra Chumley" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "DM 1 deck" }).click();
  await expect(dialog.getByRole("radio", { name: /DM · \+60 DP \(1 época atrás\)/ })).toBeChecked();
  await expectAccessible(page);
});

test("a sala pode aceitar só decks do DM, e o conversor junta o DM e o GX", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  await mockApi(page, 0, ERA_DATA);
  await page.goto("/salas");
  await expect(page.getByLabel("Limite de época").locator("option").first()).toHaveText(
    "Decks só de DM",
  );
  await expect(page.locator(".era-limit").first()).toHaveText("Decks só de DM");

  await page.goto("/loja/conversor");
  const eras = page.getByRole("group", { name: "Época da carta que sai" });
  await expect(eras.getByRole("button")).toHaveCount(4);
  await expect(eras.getByRole("button", { name: "DM e GX" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});
