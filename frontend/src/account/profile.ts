import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { request, type Avatar, type User } from "../api.ts";
import { queryKeys } from "../queryKeys.ts";

type Results = { wins: number; losses: number; draws: number };

type AvatarChoice = {
  key: string;
  label: string;
  unlocked: boolean;
  image?: number | null;
};

export type Profile = {
  nickname: string;
  avatar: Avatar | null;
  member_since: string;
  level: number;
  dp: number;
  next_level: { earned: number; from: number; to: number } | null;
  record: {
    player: Results;
    character: Results;
    surrenders: number;
    streak: number;
    best_streak: number;
  };
  characters: { beaten: number; total: number; cards: { name: string; image: number | null }[] };
  challenges: { done: number; total: number };
  collection: { owned: number; cards: number; percent: number };
  decks: number;
  avatars: AvatarChoice[];
};

export type DpMovement = {
  id: number;
  amount: number;
  balance_after: number;
  reason: string;
  note: string | null;
  created_at: string;
};

export function useProfile(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.profile,
    queryFn: async () => (await request<{ data: Profile }>("GET", "/api/me/profile")).data,
    enabled,
  });
}

export function useDpHistory(enabled: boolean) {
  return useInfiniteQuery({
    queryKey: queryKeys.dpHistory,
    queryFn: ({ pageParam }) =>
      request<{ data: DpMovement[]; meta: { next: number | null } }>(
        "GET",
        pageParam ? `/api/me/dp?before=${pageParam}` : "/api/me/dp",
      ),
    initialPageParam: 0,
    getNextPageParam: (page) => page.meta.next ?? undefined,
    enabled,
  });
}

export const chooseAvatar = async (avatar: string) =>
  (await request<{ user: User }>("PATCH", "/api/me/avatar", { avatar })).user;

export function duelTotals(record: Profile["record"]) {
  const sides = [record.player, record.character];
  const wins = sides.reduce((sum, side) => sum + side.wins, 0);
  const duels = sides.reduce((sum, side) => sum + side.wins + side.losses + side.draws, 0);
  return { duels, wins, rate: duels === 0 ? 0 : Math.round((wins * 100) / duels) };
}

export function levelProgress(next: Profile["next_level"]) {
  if (!next) return null;
  const span = next.to - next.from;
  const done = Math.min(Math.max(next.earned - next.from, 0), span);
  return { done, span, missing: Math.max(next.to - next.earned, 0) };
}
