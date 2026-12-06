import { useInfiniteQuery } from "@tanstack/react-query";
import { request, type Avatar } from "../api.ts";
import { queryKeys } from "../queryKeys.ts";

export type Against = "" | "player" | "character";

export type MatchSummary = {
  id: number;
  result: "win" | "loss" | "draw";
  finish_reason: string | null;
  win_reason: number | null;
  seconds: number;
  deck: string | null;
  dp: number | null;
  team: number;
  finished_at: string;
  opponent: { nickname: string; avatar?: Avatar | null; character?: string; image?: number | null };
};

type Page = { data: MatchSummary[]; meta: { next: number | null; keep_days: number } };

export function useMatchList(against: Against, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: queryKeys.replays(against),
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams();
      if (against) params.set("against", against);
      if (pageParam) params.set("before", String(pageParam));
      const query = params.toString();
      return request<Page>("GET", query ? `/api/matches?${query}` : "/api/matches");
    },
    initialPageParam: 0,
    getNextPageParam: (page) => page.meta.next ?? undefined,
    enabled,
  });
}

export const RESULTS: Record<MatchSummary["result"], string> = {
  win: "Vitória",
  loss: "Derrota",
  draw: "Empate",
};

const ENDINGS: Record<string, string> = {
  duel: "No duelo",
  surrender: "Desistência",
  timeout: "Tempo da jogada",
  time_limit: "Limite do duelo",
  admin: "Encerrado pela moderação",
};

export const ending = (reason: string | null) => ENDINGS[reason ?? ""] ?? "No duelo";

export function duration(seconds: number) {
  if (seconds < 60) return "menos de 1 min";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return rest === 0 ? `${minutes / 60} h` : `${Math.floor(minutes / 60)} h ${rest} min`;
}
