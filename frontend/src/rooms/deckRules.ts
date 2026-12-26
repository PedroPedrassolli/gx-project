import type { DeckSummary } from "../decks/api.ts";
import { deckStatus } from "../decks/deck.ts";
import { deckEra, fitsEraLimit } from "../eras/eras.ts";
import type { Room } from "./api.ts";

export type RoomRules = Pick<Room, "banlist" | "max_era">;

export function roomDeckStatus(deck: DeckSummary, { banlist, max_era }: RoomRules) {
  if (!fitsEraLimit(deckEra(deck), max_era)) return { ok: false, label: "Passa do limite" };
  return deckStatus(banlist ? deck : { ...deck, valid: true });
}
