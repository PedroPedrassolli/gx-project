import type { DrawnCard } from "./api.ts";

// Ordem das raridades, da mais comum para a mais rara.
export const RANK = ["common", "rare", "super_rare", "ultra_rare"];

// Uma linha do resumo: a carta numa raridade, quantas vieram e se alguma é nova.
export type SummaryRow = { id: number; rarity: string; count: number; isNew: boolean };

// O resumo da compra de vários pacotes (GXP-151), como o Master Duel: cada carta numa
// raridade vira uma linha, com quantas vieram. As novas primeiro, depois da mais rara para a
// mais comum; no empate, na ordem em que saíram.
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
