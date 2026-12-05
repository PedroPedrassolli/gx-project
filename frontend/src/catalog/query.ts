import { EMPTY_FILTERS, type Filters, type SortKey } from "./cards.ts";

const NAMES: [keyof Filters, string][] = [
  ["q", "busca"],
  ["cardType", "tipo"],
  ["attribute", "atributo"],
  ["race", "raca"],
  ["monsterType", "categoria"],
  ["level", "nivel"],
  ["atkMin", "atk-min"],
  ["atkMax", "atk-max"],
  ["defMin", "def-min"],
  ["defMax", "def-max"],
  ["banlist", "banlist"],
  ["sort", "ordem"],
  ["order", "sentido"],
];

const SORT_KEYS: SortKey[] = ["name", "atk", "def", "level", "type"];

export function filtersFromQuery(query: URLSearchParams): Filters {
  const filters = { ...EMPTY_FILTERS };
  for (const [key, name] of NAMES) {
    const value = query.get(name);
    if (value !== null && key !== "sort" && key !== "order") filters[key] = value;
  }
  const sort = query.get("ordem") as SortKey | null;
  if (sort && SORT_KEYS.includes(sort)) filters.sort = sort;
  const order = query.get("sentido");
  if (order === "asc" || order === "desc") filters.order = order;
  return filters;
}

export function filtersQuery(filters: Filters): Record<string, string> {
  return Object.fromEntries(
    NAMES.map(([key, name]) => [name, filters[key] === EMPTY_FILTERS[key] ? "" : filters[key]]),
  );
}

export function currentQuery() {
  return new URLSearchParams(location.search);
}

export function replaceQuery(changes: Record<string, string>) {
  const url = new URL(location.href);
  for (const [name, value] of Object.entries(changes)) {
    if (value === "") url.searchParams.delete(name);
    else url.searchParams.set(name, value);
  }
  history.replaceState(history.state, "", url);
}
