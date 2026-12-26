import type { CardSummary } from "../catalog/api.ts";

export const ERAS = [
  { id: "dm", name: "DM", short: "DM" },
  { id: "gx", name: "GX", short: "GX" },
  { id: "5ds", name: "5D's", short: "5D's" },
  { id: "zexal", name: "ZEXAL", short: "ZEXAL" },
  { id: "arcv", name: "Arc-V", short: "Arc-V" },
] as const;

export type EraId = (typeof ERAS)[number]["id"];
export type Era = { id: EraId; name: string; short: string };

export const FIRST_ERA = ERAS[0].id;

export const isEra = (value: string | null | undefined): value is EraId =>
  ERAS.some((era) => era.id === value);

export const eraName = (id: EraId) => ERAS.find((era) => era.id === id)?.name;

export function groupByEra<T extends { era: EraId }>(items: T[]) {
  return ERAS.map(({ id, name }) => ({
    id,
    name,
    items: items.filter((item) => item.era === id),
  })).filter((group) => group.items.length > 0);
}

const eraIndex = (id: EraId) => ERAS.findIndex((era) => era.id === id);

export const deckEra = (deck: { era?: EraId } | undefined): EraId => deck?.era ?? "gx";

export const erasBehind = (deck: EraId, rival: EraId) =>
  Math.max(eraIndex(rival) - eraIndex(deck), 0);

export function eraLimitText(limit: EraId) {
  if (limit === "dm") return "Decks só de DM";
  return limit === "gx" ? "Decks só de DM e GX" : `Decks até o ${eraName(limit)}`;
}

export const fitsEraLimit = (deck: EraId, limit: EraId | null | undefined) =>
  !limit || eraIndex(limit) >= eraIndex(deck);

export function eraLimitProblem(deck: EraId, limit: EraId | null | undefined) {
  if (!limit || fitsEraLimit(deck, limit)) return undefined;

  const accepted = { dm: "DM", gx: "DM e GX" }[limit as string] ?? `até o ${eraName(limit)}`;
  return `Este deck tem carta do ${eraName(deck)}, e a sala só aceita ${accepted}.`;
}

export const eraBonus = (bonus: number, behind: number, percent: number) =>
  Math.round((bonus * behind * percent) / 100);

export const newestEra = (cards: (CardSummary | undefined)[]) =>
  ERAS.findLast((era) => cards.some((card) => card?.era === era.id))?.id;
