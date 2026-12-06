import type { ChainLink, Place, Prompt } from "./api.ts";

const LISTS = [
  "summonable",
  "spsummonable",
  "repositionable",
  "msetable",
  "ssetable",
  "activatable",
  "attackable",
  "cards",
  "must",
  "selectable",
  "chains",
];

export function actionablePlaces(prompt?: Prompt): Set<string> {
  const places = new Set<string>();
  for (const key of LISTS) {
    const list = prompt?.[key];
    if (Array.isArray(list)) addPlaces(places, list as Place[]);
  }
  return places;
}

export function targetPlaces(chain: ChainLink[] = []): Set<string> {
  return addPlaces(new Set<string>(), chain.at(-1)?.targets ?? []);
}

function addPlaces(
  places: Set<string>,
  cards: Pick<Place, "controller" | "location" | "sequence">[],
) {
  for (const card of cards) {
    places.add(`${card.controller}-${card.location}-${card.sequence}`);
    places.add(`${card.controller}-${card.location}`);
  }
  return places;
}
