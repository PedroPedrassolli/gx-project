import { displayName, levelText, typeLine, type Language } from "../catalog/cards.ts";
import type { CardSummary } from "../catalog/api.ts";
import { ATTRIBUTES, label } from "../catalog/labels.ts";

export type Section = "main" | "extra";
export type DeckRow = { card_id: number; section: Section; quantity: number; destiny: boolean };

export const SECTIONS: Record<Section, { title: string; min: number; max: number }> = {
  main: { title: "Main Deck", min: 40, max: 60 },
  extra: { title: "Extra Deck", min: 0, max: 15 },
};
const MAX_COPIES = 3;
const BANLIST_COPIES = { forbidden: 0, limited: 1, semi_limited: 2 };
const EXTRA_DECK_TYPES = ["Fusion", "Synchro", "Xyz"];

export function goesToExtra(card: CardSummary) {
  return (card.monster_types ?? []).some((type) => EXTRA_DECK_TYPES.includes(type));
}

export function startingRows(card: CardSummary, owned: number): DeckRow[] {
  const limit = card.banlist ? BANLIST_COPIES[card.banlist] : MAX_COPIES;
  const extra = goesToExtra(card);
  return [
    {
      card_id: card.id,
      section: extra ? "extra" : "main",
      quantity: extra ? 1 : Math.min(owned, limit),
      destiny: false,
    },
  ];
}

export function sectionCount(rows: DeckRow[], section: Section) {
  return rows.filter((row) => row.section === section).reduce((sum, row) => sum + row.quantity, 0);
}

export function copies(rows: DeckRow[], cardId: number) {
  return rows.filter((row) => row.card_id === cardId).reduce((sum, row) => sum + row.quantity, 0);
}

export function typeCounts(rows: DeckRow[], cards: Map<number, CardSummary>, section: Section) {
  const counts = { Monster: 0, Spell: 0, Trap: 0 };
  for (const row of rows) {
    const type = cards.get(row.card_id)?.card_type;
    if (row.section === section && type) counts[type] += row.quantity;
  }
  return counts;
}

const LEVEL_TIERS = [
  { label: "Nível 1 a 4", min: 1, max: 4 },
  { label: "Nível 5 e 6", min: 5, max: 6 },
  { label: "Nível 7 ou mais", min: 7, max: Infinity },
];

export function levelCounts(rows: DeckRow[], cards: Map<number, CardSummary>) {
  const counts = LEVEL_TIERS.map((tier) => ({ label: tier.label, count: 0 }));
  for (const row of rows) {
    const level = cards.get(row.card_id)?.level;
    if (row.section !== "main" || level === undefined) continue;
    const index = LEVEL_TIERS.findIndex((tier) => level >= tier.min && level <= tier.max);
    if (index >= 0) counts[index]!.count += row.quantity;
  }
  return counts.filter((tier) => tier.count > 0);
}

const TYPE_ORDER = ["Monster", "Spell", "Trap"];

export function deckOrder(rows: DeckRow[], cards: Map<number, CardSummary>, language: Language) {
  const type = (row: DeckRow) => TYPE_ORDER.indexOf(cards.get(row.card_id)?.card_type ?? "");
  const name = (row: DeckRow) => {
    const card = cards.get(row.card_id);
    return card ? displayName(card, language) : "";
  };
  return [...rows].sort((a, b) => type(a) - type(b) || name(a).localeCompare(name(b), "pt-BR"));
}

const MAIN_GROUPS = [
  { type: "Monster", title: "Monstros", frame: "effect" },
  { type: "Spell", title: "Magias", frame: "spell" },
  { type: "Trap", title: "Armadilhas", frame: "trap" },
] as const;

export type DeckGroup = { type: string; title: string; frame: string; rows: DeckRow[] };

export function typeGroups(list: DeckRow[], cards: Map<number, CardSummary>): DeckGroup[] {
  const type = (row: DeckRow) => cards.get(row.card_id)?.card_type;
  const known: string[] = MAIN_GROUPS.map((group) => group.type);
  const groups: DeckGroup[] = MAIN_GROUPS.map((group) => ({
    ...group,
    rows: list.filter((row) => type(row) === group.type),
  }));
  groups.push({
    type: "Other",
    title: "Outras",
    frame: "token",
    rows: list.filter((row) => !known.includes(type(row) ?? "")),
  });
  return groups.filter((group) => group.rows.length > 0);
}

const EXTRA_GROUPS = [
  { type: "Fusion", title: "Fusão", frame: "fusion" },
  { type: "Synchro", title: "Sincro", frame: "synchro" },
  { type: "Xyz", title: "Xyz", frame: "xyz" },
];

export function extraGroups(list: DeckRow[], cards: Map<number, CardSummary>): DeckGroup[] {
  return EXTRA_GROUPS.map((group) => ({
    ...group,
    rows: list.filter((row) => cards.get(row.card_id)?.monster_types?.includes(group.type)),
  })).filter((group) => group.rows.length > 0);
}

export function groupCount(group: DeckGroup) {
  return group.rows.reduce((sum, row) => sum + row.quantity, 0);
}

export const HAND_SIZE = 5;

export function drawHand(rows: DeckRow[], random: () => number = Math.random): number[] {
  const pile = rows
    .filter((row) => row.section === "main")
    .flatMap((row) => Array.from({ length: row.quantity }, () => row.card_id));
  for (let index = pile.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    const current = pile[index] as number;
    pile[index] = pile[other] as number;
    pile[other] = current;
  }
  return pile.slice(0, HAND_SIZE);
}

function capitalized(text: string) {
  return text.charAt(0) + text.slice(1).toLocaleLowerCase("pt-BR");
}

export function cardFacts(card: CardSummary): string {
  if (card.card_type !== "Monster") return typeLine(card);
  const stat = (value: number | undefined) => (value === undefined ? "?" : String(value));
  return [
    card.attribute && capitalized(label(ATTRIBUTES, card.attribute)),
    levelText(card),
    card.scale !== undefined && `Escala ${card.scale}`,
    `ATK ${stat(card.atk)} / DEF ${stat(card.def)}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function sectionFull(rows: DeckRow[], section: Section) {
  return sectionCount(rows, section) >= SECTIONS[section].max;
}

export function deckSizeProblem(counts: Record<Section, number>) {
  const { main, extra } = SECTIONS;
  if (counts.main < main.min || counts.main > main.max) {
    return `O Main Deck tem ${counts.main} cartas: precisa ter de ${main.min} a ${main.max}.`;
  }
  if (counts.extra > extra.max) {
    return `O Extra Deck tem ${counts.extra} cartas: pode ter até ${extra.max}.`;
  }
  return undefined;
}

export function addBlocked(rows: DeckRow[], cardId: number, section: Section) {
  if (copies(rows, cardId) >= MAX_COPIES) return `Já tem ${MAX_COPIES} no deck.`;
  if (sectionFull(rows, section)) return `${SECTIONS[section].title} cheio.`;
  return undefined;
}

export type DeckEdit =
  | { type: "add"; cardId: number; section: Section }
  | { type: "remove"; cardId: number; section: Section }
  | { type: "destiny"; cardId: number };

export function editDeck(rows: DeckRow[], edit: DeckEdit): DeckRow[] {
  switch (edit.type) {
    case "add":
      if (addBlocked(rows, edit.cardId, edit.section)) return rows;
      return change(rows, edit.cardId, edit.section, +1);
    case "remove":
      return change(rows, edit.cardId, edit.section, -1);
    case "destiny":
      return rows.map((row) =>
        row.card_id === edit.cardId && row.section === "main"
          ? { ...row, destiny: !row.destiny }
          : row,
      );
  }
}

function change(rows: DeckRow[], cardId: number, section: Section, amount: number): DeckRow[] {
  const found = rows.some((row) => row.card_id === cardId && row.section === section);
  const changed = found
    ? rows.map((row) =>
        row.card_id === cardId && row.section === section
          ? { ...row, quantity: row.quantity + amount }
          : row,
      )
    : [...rows, { card_id: cardId, section, quantity: amount, destiny: false }];
  return changed.filter((row) => row.quantity > 0);
}

export function deckErrors(
  rows: DeckRow[],
  cards: Map<number, CardSummary>,
  owned: Map<number, number>,
  language: Language,
): string[] {
  const sizes = (Object.keys(SECTIONS) as Section[]).flatMap((section) => {
    const { title, min, max } = SECTIONS[section];
    const count = sectionCount(rows, section);
    if (count >= min && count <= max) return [];
    return min === 0
      ? [`O ${title} pode ter até ${max} cartas (tem ${count}).`]
      : [`O ${title} precisa ter de ${min} a ${max} cartas (tem ${count}).`];
  });

  const ids = [...new Set(rows.map((row) => row.card_id))].filter((id) => cards.has(id));
  const named = ids
    .map((id) => ({ id, card: cards.get(id) as CardSummary }))
    .map((item) => ({ ...item, name: displayName(item.card, language) }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));

  return [
    ...sizes,
    ...named.flatMap(({ id, card, name }) =>
      cardErrors(
        rows.filter((row) => row.card_id === id),
        card,
        name,
        owned.get(id) ?? 0,
      ),
    ),
  ];
}

function cardErrors(rows: DeckRow[], card: CardSummary, name: string, owned: number): string[] {
  const count = rows.reduce((sum, row) => sum + row.quantity, 0);
  const errors: string[] = [];
  if (count > MAX_COPIES)
    errors.push(`${name}: no máximo ${MAX_COPIES} cópias somando Main e Extra (tem ${count}).`);
  if (card.banlist === "forbidden") errors.push(`${name} está proibida.`);
  if (card.banlist === "limited" && count > BANLIST_COPIES.limited)
    errors.push(`${name} é limitada: no máximo 1 cópia (tem ${count}).`);
  if (card.banlist === "semi_limited" && count > BANLIST_COPIES.semi_limited)
    errors.push(`${name} é semi-limitada: no máximo 2 cópias (tem ${count}).`);
  if (count > owned) errors.push(`${name}: você tem ${owned} e o deck usa ${count}.`);
  for (const row of rows) {
    if (goesToExtra(card) && row.section === "main")
      errors.push(`${name} vai no Extra Deck, e não no Main.`);
    if (!goesToExtra(card) && row.section === "extra")
      errors.push(`${name} vai no Main Deck, e não no Extra.`);
  }
  for (const row of rows) {
    if (row.destiny && row.section !== "main")
      errors.push(`${name} só pode ser Destiny no Main Deck.`);
  }
  return errors;
}

type ListedDeck = {
  id: number;
  counts: { main: number; extra: number };
  valid?: boolean;
  last_used_at?: string | null;
};

function cards(count: number) {
  return `${count} ${count === 1 ? "carta" : "cartas"}`;
}

export function deckStatus(deck: ListedDeck): { ok: boolean; label: string; sizes: string } {
  const { main, extra } = deck.counts;
  const sizes = [`${main} no Main`, ...(extra > 0 ? [`${extra} no Extra`] : [])].join(" · ");
  const { min, max } = SECTIONS.main;
  if (main < min) return { ok: false, label: `Faltam ${cards(min - main)}`, sizes };
  if (main > max) return { ok: false, label: `${cards(main - max)} a mais`, sizes };
  if (deck.valid === false) return { ok: false, label: "Precisa de ajuste", sizes };
  return { ok: true, label: "Válido", sizes };
}

export function lastUsedDeck(decks: ListedDeck[]): number | undefined {
  return decks
    .filter((deck) => deck.last_used_at)
    .toSorted((a, b) => (b.last_used_at ?? "").localeCompare(a.last_used_at ?? ""))[0]?.id;
}
