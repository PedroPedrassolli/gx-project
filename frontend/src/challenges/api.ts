import { useQuery } from "@tanstack/react-query";
import { request } from "../api.ts";
import { queryKeys } from "../queryKeys.ts";

type Challenge = { number: number; label: string; done: boolean; possible: boolean };
type Challenges = { done: number; total: number; challenges: Challenge[] };

export function useChallenges(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.challenges,
    queryFn: async () => (await request<{ data: Challenges }>("GET", "/api/challenges")).data,
    enabled,
  });
}
