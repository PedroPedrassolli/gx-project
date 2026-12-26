import type { Prompt } from "./api.ts";
import { list } from "./promptParts.ts";

type FieldPick = { place: string };

const PICK_PROMPTS = ["select_card", "select_tribute", "select_sum"];

export function pickIndexAt(prompt: Prompt | undefined, place: string) {
  if (!prompt || !PICK_PROMPTS.includes(prompt.type)) return -1;
  return list(prompt, "cards").findIndex(
    (card) => `${card.controller}-${card.location}-${card.sequence}` === place,
  );
}

export function withPick(chosen: number[], index: number, single: boolean) {
  if (index < 0) return chosen;
  if (single) return [index];
  return chosen.includes(index) ? chosen : [...chosen, index];
}
