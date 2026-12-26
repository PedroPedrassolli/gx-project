import { useQuery } from "@tanstack/react-query";
import { request } from "../api.ts";
import { queryKeys } from "../queryKeys.ts";

export type Challenge = { number: number; label: string; done: boolean; possible: boolean };
export type Challenges = { done: number; total: number; challenges: Challenge[] };

export type Mission = {
  id: string;
  name: string;
  goal: string;
  reward: string;
  progress: number;
  target: number;
  done: boolean;
  repeats: boolean;
  eras?: boolean;
};

type DailyMission = {
  id: string;
  name: string;
  difficulty: "facil" | "media" | "dificil";
  difficulty_label: string;
  dp: number;
  progress: number;
  target: number;
  done: boolean;
};

export function useChallenges(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.challenges,
    queryFn: async () =>
      (await request<{ data: Challenges & { eras: Challenges } }>("GET", "/api/challenges")).data,
    enabled,
  });
}

export function useMissions(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.missions,
    queryFn: () => request<{ data: Mission[]; meta: { hint: string } }>("GET", "/api/missions"),
    select: (body) => ({ list: body.data, hint: body.meta.hint }),
    enabled,
  });
}

export function useDailyMissions(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.dailyMissions,
    queryFn: () =>
      request<{ data: DailyMission[]; meta: { hint: string } }>("GET", "/api/daily_missions"),
    select: (body) => ({ list: body.data, hint: body.meta.hint }),
    enabled,
  });
}
