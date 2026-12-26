import type { CardDetail, CardSummary } from "./api.ts";
import { CARD_TYPES, MONSTER_TYPES, PROPERTIES, RACES, label } from "./labels.ts";

export function cardText(card: CardDetail, language: Language): { text?: string; note?: string } {
  if (language === "en") return { text: card.text };
  if (!card.text_pt) {
    return { text: card.text, note: "Sem texto em português: este é o texto em inglês." };
  }
  if (card.text_pt_unofficial) {
    return { text: card.text_pt, note: "Tradução não oficial, feita pelo projeto." };
  }
  return { text: card.text_pt };
}

export type Language = "pt" | "en";
export type SortKey = "name" | "atk" | "def" | "level" | "type";

export type Filters = {
  q: string;
  cardType: string;
  attribute: string;
  race: string;
  monsterType: string;
  level: string;
  scale: string;
  era: string;
  atkMin: string;
  atkMax: string;
  defMin: string;
  defMax: string;
  banlist: string;
  sort: SortKey;
  order: "asc" | "desc";
};

export const EMPTY_FILTERS: Filters = {
  q: "",
  cardType: "",
  attribute: "",
  race: "",
  monsterType: "",
  level: "",
  scale: "",
  era: "",
  atkMin: "",
  atkMax: "",
  defMin: "",
  defMax: "",
  banlist: "",
  sort: "name",
  order: "asc",
};

export function filtersChanged(filters: Filters, pack: string) {
  const keys = Object.keys(EMPTY_FILTERS) as (keyof Filters)[];
  return pack !== "" || keys.some((key) => filters[key] !== EMPTY_FILTERS[key]);
}

const IMAGES_SITE = "https://gx-project-imagens.pages.dev";
const NEW_IMAGES_SITE = "https://duel-project-imagens.pages.dev";
const FIRST_NEW_IMAGE = 1_000_000_000;
export const IMAGE_WIDTHS = { p: 112, m: 268, g: 813 };
export const FIRST_TILES = 6;

export function imageUrl(code: number, size: keyof typeof IMAGE_WIDTHS): string {
  const site = code < FIRST_NEW_IMAGE ? IMAGES_SITE : NEW_IMAGES_SITE;
  return `${site}/cards/${size}/${code}.webp`;
}

export function displayName(card: CardSummary, language: Language): string {
  return language === "pt" ? (card.name_pt ?? card.name) : card.name;
}

export function plain(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Mn}/gu, "")
    .toLowerCase();
}

function inRange(value: number | undefined, min: string, max: string): boolean {
  if (min === "" && max === "") return true;
  if (value === undefined) return false;
  return value >= (min === "" ? 0 : Number(min)) && value <= (max === "" ? Infinity : Number(max));
}

const searchable = new WeakMap<CardSummary, string>();

function searchText(card: CardSummary): string {
  let text = searchable.get(card);
  if (text === undefined) {
    text = plain(`${card.name}\n${card.name_pt ?? ""}`);
    searchable.set(card, text);
  }
  return text;
}

let lastQuery = { typed: "", plain: "" };

function plainQuery(typed: string): string {
  if (typed !== lastQuery.typed) lastQuery = { typed, plain: plain(typed.trim()) };
  return lastQuery.plain;
}

export function hasName(card: CardSummary, typed: string): boolean {
  const query = plainQuery(typed);
  return query === "" || searchText(card).includes(query);
}

export function matches(card: CardSummary, filters: Filters): boolean {
  return (
    hasName(card, filters.q) &&
    (filters.cardType === "" || card.card_type === filters.cardType) &&
    (filters.attribute === "" || card.attribute === filters.attribute) &&
    (filters.race === "" || card.race === filters.race) &&
    (filters.monsterType === "" || (card.monster_types ?? []).includes(filters.monsterType)) &&
    (filters.level === "" || card.level === Number(filters.level)) &&
    (filters.scale === "" || card.scale === Number(filters.scale)) &&
    (filters.era === "" || card.era === filters.era) &&
    inRange(card.atk, filters.atkMin, filters.atkMax) &&
    inRange(card.def, filters.defMin, filters.defMax) &&
    (filters.banlist === "" || card.banlist === filters.banlist)
  );
}

const SORT_VALUE: Record<
  Exclude<SortKey, "name">,
  (card: CardSummary) => number | string | undefined
> = {
  atk: (card) => card.atk,
  def: (card) => card.def,
  level: (card) => card.level,
  type: (card) => card.card_type,
};

const COLLATOR = new Intl.Collator("pt-BR");

export function sortCards(
  cards: CardSummary[],
  filters: Filters,
  language: Language,
): CardSummary[] {
  const byName = (a: CardSummary, b: CardSummary) =>
    COLLATOR.compare(displayName(a, language), displayName(b, language));
  const direction = filters.order === "desc" ? -1 : 1;
  if (filters.sort === "name") return [...cards].sort((a, b) => byName(a, b) * direction);

  const value = SORT_VALUE[filters.sort];
  return [...cards].sort((a, b) => {
    const [first, second] = [value(a), value(b)];
    if (first === undefined || second === undefined) {
      return first === second ? byName(a, b) : first === undefined ? 1 : -1;
    }
    return (first < second ? -1 : first > second ? 1 : 0) * direction || byName(a, b);
  });
}

export function visibleCards(
  cards: CardSummary[],
  filters: Filters,
  options: {
    pack: string;
    rarities?: ReadonlyMap<number, string> | null;
    language: Language;
    keep?: (card: CardSummary) => boolean;
  },
): CardSummary[] {
  const { pack, rarities, language, keep } = options;
  if (pack !== "" && !rarities) return [];
  const list = cards.filter(
    (card) =>
      (!keep || keep(card)) && matches(card, filters) && (!rarities || rarities.has(card.id)),
  );
  return sortCards(list, filters, language);
}

export function frame(card: CardSummary): string {
  if (card.card_type === "Spell") return "spell";
  if (card.card_type === "Trap") return "trap";
  const types = card.monster_types ?? [];
  return (
    ["Fusion", "Ritual", "Synchro", "Xyz", "Token", "Normal"]
      .find((type) => types.includes(type))
      ?.toLowerCase() ?? "effect"
  );
}

export const isXyz = (card: CardSummary) => card.monster_types?.includes("Xyz") ?? false;

export function levelText(card: CardSummary): string | undefined {
  if (card.level === undefined) return undefined;
  return `${isXyz(card) ? "Classe" : "Nível"} ${card.level}`;
}

export function pendulumText(card: CardDetail, language: Language): string | undefined {
  return language === "pt" ? (card.pendulum_text_pt ?? card.pendulum_text) : card.pendulum_text;
}

export function typeLine(card: CardSummary): string {
  if (card.card_type !== "Monster") {
    return `${label(CARD_TYPES, card.card_type)} ${label(PROPERTIES, card.property)}`.trim();
  }
  const types = (card.monster_types ?? []).map((type) => label(MONSTER_TYPES, type));
  return [label(RACES, card.race), ...types].filter(Boolean).join(" / ");
}
