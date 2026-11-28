import type { ChainLink, Place, Prompt } from "./api.ts";

// As listas da pergunta que apontam cartas (Duel::View::PROMPT_LISTS, menos as que a carta
// deixa de ser escolhida).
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

// Onde estão as cartas que a pergunta da vez deixa usar: "time-local-posição" para a carta
// e "time-local" para a pilha (cemitério, banidas, Extra, deck). A mesa faz essas cartas
// brilharem; escolher continua sendo nos botões da pergunta.
export function actionablePlaces(prompt?: Prompt): Set<string> {
  const places = new Set<string>();
  for (const key of LISTS) {
    const list = prompt?.[key];
    if (Array.isArray(list)) addPlaces(places, list as Place[]);
  }
  return places;
}

// Onde estão os alvos do último elo da corrente aberta (GXP-149), nas mesmas chaves: a mesa
// marca essas cartas enquanto a corrente está aberta.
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
