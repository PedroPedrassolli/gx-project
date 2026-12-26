import type { Pack } from "../catalog/api.ts";
import { plain } from "../catalog/cards.ts";
import { isEra, type EraId } from "../eras/eras.ts";
import { formatNumber } from "../format.ts";
import type { Progress } from "./api.ts";

export const SHELF_SORTS = {
  "": "Perto de completar",
  jogo: "Ordem do jogo",
  faltam: "Mais cartas faltando",
};

export type ShelfPack = Pack & Progress;
export type ShelfFilters = { q: string; era: EraId | ""; sort: keyof typeof SHELF_SORTS };

export function shelfFilters(params: URLSearchParams): ShelfFilters {
  const era = params.get("epoca");
  const sort = params.get("ordem") ?? "";
  return {
    q: params.get("busca") ?? "",
    era: isEra(era) ? era : "",
    sort: Object.hasOwn(SHELF_SORTS, sort) ? (sort as ShelfFilters["sort"]) : "",
  };
}

export const shelfQuery = ({ q, era, sort }: ShelfFilters) => ({
  busca: q,
  epoca: era,
  ordem: sort,
});

const missingCards = ({ cards, owned }: Progress) => cards - owned;
export const isComplete = (pack: Progress) => pack.cards > 0 && missingCards(pack) === 0;

export function missingText(pack: Progress) {
  if (isComplete(pack)) return "Completo";
  const missing = missingCards(pack);
  return missing === 1 ? "Falta 1" : `Faltam ${formatNumber(missing)}`;
}

export function countText(packs: Progress[]) {
  const complete = packs.filter(isComplete).length;
  const total = packs.length === 1 ? "1 pacote" : `${packs.length} pacotes`;
  if (complete === 0) return total;
  return `${total}, ${complete} ${complete === 1 ? "completo" : "completos"}`;
}

const closeness = (pack: Progress) => (isComplete(pack) ? -1 : pack.owned / (pack.cards || 1));

const ORDERS: Record<ShelfFilters["sort"], (one: ShelfPack, other: ShelfPack) => number> = {
  "": (one, other) => closeness(other) - closeness(one),
  jogo: () => 0,
  faltam: (one, other) => missingCards(other) - missingCards(one),
};

export function shelf(
  packs: Pack[],
  progress: (Progress & { id: number })[],
  filters: ShelfFilters,
): ShelfPack[] {
  const byId = new Map(packs.map((pack) => [pack.id, pack]));
  const name = plain(filters.q.trim());
  return progress
    .flatMap((row) => {
      const pack = byId.get(row.id);
      return pack && row.cards > 0 ? [{ ...pack, ...row }] : [];
    })
    .filter(
      (pack) => plain(pack.name).includes(name) && (filters.era === "" || pack.era === filters.era),
    )
    .sort((one, other) => ORDERS[filters.sort](one, other) || one.position - other.position);
}
