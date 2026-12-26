import type { Prompt } from "./api.ts";
import { list } from "./promptParts.ts";

const PICK_PROMPTS = ["select_card", "select_tribute", "select_sum"];

const pickPlaces = (prompt: Prompt | undefined) =>
  prompt && PICK_PROMPTS.includes(prompt.type)
    ? list(prompt, "cards").map((card) => `${card.controller}-${card.location}-${card.sequence}`)
    : [];

export const pickIndexAt = (prompt: Prompt | undefined, place: string) =>
  pickPlaces(prompt).indexOf(place);

export const chosenPlaces = (prompt: Prompt | undefined, chosen: number[]) =>
  new Set(pickPlaces(prompt).filter((_place, index) => chosen.includes(index)));

export const picksOne = (prompt: Prompt) =>
  prompt.type !== "select_sum" && Number(prompt.max) === 1;

export function withPick(chosen: number[], index: number, single: boolean) {
  if (single) return [index];
  return chosen.includes(index) ? chosen : [...chosen, index];
}
