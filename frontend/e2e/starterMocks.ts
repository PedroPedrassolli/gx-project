import { expect, type Page } from "@playwright/test";
import { apiError } from "./support.ts";
import { ERA_DATA } from "./eraMocks.ts";
import type { OpenState } from "./layoutMocks.ts";

export const FULL = "Você chegou ao limite de 50 decks: apague um para receber este.";

export const refuseDeck = async (page: Page) => {
  await page.route("**/api/starter_decks", (route) => route.fulfill(apiError(422, FULL)));
  await page.getByRole("button", { name: "Receber o deck" }).click();
  await expect(page.getByRole("alert")).toHaveText(FULL);
};

export const receiveDeck = async (page: Page) => {
  await page.getByRole("button", { name: "Receber o deck" }).click();
  await expect(page.getByRole("dialog", { name: "Deck recebido" })).toBeVisible();
};

export const STARTER_STATES: OpenState[] = [
  {
    name: "Deck inicial da época esperando na aba",
    path: "/personagens?epoca=arcv",
    overrides: ERA_DATA,
    open: (page) => expect(page.getByRole("button", { name: "Receber o deck" })).toBeVisible(),
  },
  {
    name: "Deck inicial recusado, com os decks da conta cheios",
    path: "/personagens?epoca=arcv",
    overrides: ERA_DATA,
    open: refuseDeck,
  },
  {
    name: "Deck inicial recebido, com os três passos",
    path: "/personagens?epoca=arcv",
    overrides: ERA_DATA,
    open: receiveDeck,
  },
];
