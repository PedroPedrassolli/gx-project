import { displayName, plain, type Language } from "../catalog/cards.ts";
import type { CardSummary } from "../catalog/api.ts";
import { ATTRIBUTES, RACES } from "../catalog/labels.ts";
import type { DuelEvent, Prompt, Side } from "./api.ts";
import { zoneName } from "./zones.ts";

export type Zone = { player: number; location: number; sequence: number; label: string };

const MZONE = 0x04;
const SZONE = 0x08;

function zoneLabel(location: number, sequence: number, mine: boolean) {
  const name = zoneName(location, sequence, mine);
  return `${name[0]?.toUpperCase()}${name.slice(1)}`;
}

export function freeZones(prompt: Prompt): Zone[] {
  const flag = Number(prompt.flag);
  const zones: Zone[] = [];
  for (const side of [0, 1]) {
    const player = side === 0 ? prompt.player : 1 - prompt.player;
    const groups: [number, number, number][] = [
      [MZONE, 0, 5],
      [SZONE, 8, 6],
    ];
    for (const [location, firstBit, size] of groups) {
      for (let sequence = 0; sequence < size; sequence++) {
        if ((flag & (1 << (firstBit + sequence + 16 * side))) === 0)
          zones.push({
            player,
            location,
            sequence,
            label: zoneLabel(location, sequence, side === 0),
          });
      }
    }
  }
  return zones;
}

const RACE_BITS: [number, string][] = [
  [0x1, "Warrior"],
  [0x2, "Spellcaster"],
  [0x4, "Fairy"],
  [0x8, "Fiend"],
  [0x10, "Zombie"],
  [0x20, "Machine"],
  [0x40, "Aqua"],
  [0x80, "Pyro"],
  [0x100, "Rock"],
  [0x200, "Winged Beast"],
  [0x400, "Plant"],
  [0x800, "Insect"],
  [0x1000, "Thunder"],
  [0x2000, "Dragon"],
  [0x4000, "Beast"],
  [0x8000, "Beast-Warrior"],
  [0x10000, "Dinosaur"],
  [0x20000, "Fish"],
  [0x40000, "Sea Serpent"],
  [0x80000, "Reptile"],
  [0x100000, "Psychic"],
  [0x200000, "Divine-Beast"],
  [0x400000, "Creator God"],
  [0x800000, "Wyrm"],
  [0x1000000, "Cyberse"],
  [0x2000000, "Illusion"],
];
const OTHER_RACES: Record<string, string> = {
  "Creator God": "Deus Criador",
  Cyberse: "Ciberso",
};

const ATTRIBUTE_BITS: [number, string][] = [
  [0x1, "EARTH"],
  [0x2, "WATER"],
  [0x4, "FIRE"],
  [0x8, "WIND"],
  [0x10, "LIGHT"],
  [0x20, "DARK"],
  [0x40, "DIVINE"],
];

export type Option = { bit: number; label: string };

function bitOptions(race: boolean, bits: number): Option[] {
  const labels: Record<string, string> = race ? { ...RACES, ...OTHER_RACES } : ATTRIBUTES;
  return (race ? RACE_BITS : ATTRIBUTE_BITS)
    .filter(([bit]) => (bits & bit) !== 0)
    .map(([bit, name]) => ({ bit, label: labels[name] ?? name }));
}

export function announceOptions(prompt: Prompt): Option[] {
  return bitOptions(prompt.type === "announce_race", Number(prompt.available));
}

export function declaredLabels(kind: "race" | "attribute", bits: number) {
  return bitOptions(kind === "race", bits).map((option) => option.label);
}

export function searchCards(
  cards: Iterable<CardSummary>,
  query: string,
  language: Language,
  shown: ReadonlySet<number> = new Set(),
  limit = 8,
) {
  const wanted = plain(query.trim());
  if (wanted.length < 2) return [];
  const seen = (card: CardSummary) => (card.code !== undefined && shown.has(card.code) ? 0 : 1);
  const found = [...cards].filter(
    (card) =>
      card.code !== undefined &&
      [card.name, card.name_pt ?? ""].some((name) => plain(name).includes(wanted)),
  );
  const starts = (card: CardSummary) =>
    plain(displayName(card, language)).startsWith(wanted) ? 0 : 1;
  return found
    .sort(
      (a, b) =>
        seen(a) - seen(b) ||
        starts(a) - starts(b) ||
        displayName(a, language).localeCompare(displayName(b, language), "pt"),
    )
    .slice(0, limit);
}

export function matchParts(label: string, query: string): [string, string, string] | null {
  const wanted = plain(query.trim());
  if (!wanted) return null;
  const chars = [...label];
  const flat = chars.map((char) => plain(char));
  if (flat.some((char) => char.length !== 1)) return null;
  const start = flat.join("").indexOf(wanted);
  if (start < 0) return null;
  const end = start + [...wanted].length;
  return [
    chars.slice(0, start).join(""),
    chars.slice(start, end).join(""),
    chars.slice(end).join(""),
  ];
}

const SHOWING_PLAYS = ["summon", "chain"];

export function opponentShownCodes(sides: Side[], you: number, events: DuelEvent[] = []) {
  const codes = new Set<number>();
  const add = (code: unknown) => {
    if (typeof code === "number" && code > 0) codes.add(code);
  };
  for (const side of sides) {
    if (side.team === you) continue;
    for (const card of [...side.monsters, ...side.spells, side.field_spell]) {
      if (card && !card.face_down) add(card.code);
    }
    for (const card of [...side.grave, ...side.banished]) add(card.code);
  }
  for (const event of events) {
    if (SHOWING_PLAYS.includes(event.type) && Number(event.controller) !== you) add(event.code);
    if (event.type !== "reveal") continue;
    for (const card of event.cards as { code?: number; controller?: number }[]) {
      if (Number(card.controller) !== you) add(card.code);
    }
  }
  return codes;
}
