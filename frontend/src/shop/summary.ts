import type { DrawnCard } from "./api.ts";

export const RANK = ["common", "rare", "super_rare", "ultra_rare"];

export type SummaryRow = { id: number; rarity: string; count: number; isNew: boolean };

export function summarize(openings: DrawnCard[][]): SummaryRow[] {
  const rows = new Map<string, SummaryRow>();
  for (const drawn of openings.flat()) {
    const key = `${drawn.id}-${drawn.rarity}`;
    const row = rows.get(key) ?? { id: drawn.id, rarity: drawn.rarity, count: 0, isNew: false };
    rows.set(key, { ...row, count: row.count + 1, isNew: row.isNew || drawn.new });
  }
  const rank = (row: SummaryRow) => RANK.indexOf(row.rarity);
  return [...rows.values()].sort((a, b) => Number(b.isNew) - Number(a.isNew) || rank(b) - rank(a));
}
