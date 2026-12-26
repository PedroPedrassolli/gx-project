import { replaceEqualDeep } from "@tanstack/react-query";
import type { MatchState } from "./api.ts";

const isBehind = (next: MatchState, shown: MatchState) =>
  next.seq < shown.seq || (shown.status === "finished" && next.status === "dueling");

export const newestMatch = (shown: unknown, next: unknown) =>
  shown && isBehind(next as MatchState, shown as MatchState)
    ? shown
    : replaceEqualDeep(shown, next);
