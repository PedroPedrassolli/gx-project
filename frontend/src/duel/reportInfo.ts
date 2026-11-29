import { useEffect } from "react";
import { noteDuel, type DuelInfo } from "../report/journal.ts";
import type { MatchState } from "./api.ts";

const EVENTS_KEPT = 10;

export function duelInfo(match: MatchState): DuelInfo {
  return {
    match_id: match.id,
    seq: match.seq,
    turn: match.view.turn,
    phase: match.view.phase,
    prompt: match.view.prompt?.type,
    events: (match.view.events ?? [])
      .slice(-EVENTS_KEPT)
      .map((event) => `${event.id} ${event.type}`),
  };
}

export function useDuelReportInfo(match: MatchState | undefined) {
  useEffect(() => noteDuel(match && duelInfo(match)), [match]);
  useEffect(() => () => noteDuel(undefined), []);
}
