import { useState } from "react";
import { deckEra, ERAS, fitsEraLimit, type EraId } from "../eras/eras.ts";
import type { DeckSummary } from "./api.ts";
import { deckSizeProblem, lastUsedDeck } from "./deck.ts";

export type DeckChoice = {
  era: EraId;
  listed: DeckSummary[];
  deck: DeckSummary | undefined;
};

export const deckArt = (deck: DeckSummary | undefined) =>
  deck?.cover?.[0] === undefined ? undefined : { image: deck.cover[0] };

export function decksByEra(decks: DeckSummary[]) {
  return Object.fromEntries(
    ERAS.map(({ id }) => {
      const count = decks.filter((deck) => deckEra(deck) === id).length;
      return [id, count === 1 ? "1 deck" : `${count} decks`];
    }),
  );
}

export function chooseDeck(decks: DeckSummary[], deckId: string, wanted?: EraId): DeckChoice {
  const find = (list: DeckSummary[]) => list.find((deck) => String(deck.id) === deckId) ?? list[0];
  const era = wanted ?? deckEra(find(decks));
  const listed = decks.filter((deck) => deckEra(deck) === era);
  return { era, listed, deck: find(listed) };
}

export function suggestedDeck(decks: DeckSummary[], limit: EraId | null | undefined) {
  const usable = decks.filter(
    (deck) => fitsEraLimit(deckEra(deck), limit) && !deckSizeProblem(deck.counts),
  );
  const last = lastUsedDeck(usable);
  return usable.find((deck) => deck.id === last) ?? usable[0] ?? decks[0];
}

export function useDeckChoice(decks: DeckSummary[], start: string) {
  const [deckId, setDeckId] = useState(start);
  const [era, setEra] = useState<EraId>();
  return { ...chooseDeck(decks, deckId, era), pick: setDeckId, setEra };
}
