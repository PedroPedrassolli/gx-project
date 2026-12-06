export type SpareRow = { id: number; name: string; spare: number };

export function spareAfterKeeping(row: { quantity: number; kept: number }, keep: number) {
  return row.quantity + row.kept - Math.max(keep, row.kept);
}

export function mostSpareFirst(a: SpareRow, b: SpareRow) {
  return b.spare - a.spare || a.name.localeCompare(b.name);
}

export function pickSpares(rows: SpareRow[], amount: number) {
  const picked: Record<number, number> = {};
  let left = amount;
  for (const row of [...rows].sort(mostSpareFirst)) {
    if (left <= 0) break;
    const count = Math.min(row.spare, left);
    picked[row.id] = count;
    left -= count;
  }
  return picked;
}

export function keepWithin(chosen: Record<number, number>, spare: Map<number, number>) {
  const kept: Record<number, number> = {};
  for (const [id, count] of Object.entries(chosen)) {
    const allowed = Math.min(count, spare.get(Number(id)) ?? 0);
    if (allowed > 0) kept[Number(id)] = allowed;
  }
  return kept;
}
