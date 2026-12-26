import type { Sleeve } from "../sleeve.ts";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { request, type Avatar } from "../api.ts";
import type { CardDetail } from "../catalog/api.ts";
import type { ChainMode } from "./chainSetting.ts";
import type { EmotePlayer } from "./emotes.ts";
import { POLL_MS } from "../realtime/poll.ts";
import type { RealtimeMode } from "../realtime/useRealtime.ts";
import { queryKeys } from "../queryKeys.ts";
import { newestMatch } from "./newestMatch.ts";

export type CardHint = {
  kind: "turn" | "card" | "race" | "attribute" | "number" | "coin";
  value: number;
  limit?: number;
};

export type ControlNote = {
  source: number;
  until: "end_phase" | "battle_end" | "next_end_phase" | "while_source";
};

type CardLink = { team: number; zone: "monsters" | "spells"; sequence: number };

export type FieldCard = {
  code?: number;
  face_down: boolean;
  defense: boolean;
  atk?: number;
  def?: number;
  base_atk?: number;
  base_def?: number;
  level?: number;
  counters?: number;
  overlay?: number[];
  scale?: number;
  owner?: number;
  disabled?: boolean;
  links?: CardLink[];
  hint?: CardHint;
  control?: ControlNote;
  notes?: string[];
};

export type HandCard = { code?: number; hidden?: boolean; public?: boolean; up?: boolean };

export type Side = {
  team: number;
  lp: number;
  deck: number;
  deck_top?: number;
  extra: number;
  hand: HandCard[];
  monsters: (FieldCard | null)[];
  spells: (FieldCard | null)[];
  field_spell?: FieldCard;
  grave: HandCard[];
  banished: HandCard[];
  extra_cards?: HandCard[];
  extra_up?: HandCard[];
  notes?: string[];
};

export type Prompt = { type: string; player: number } & Record<string, unknown>;

export type Place = {
  controller: number;
  location: number;
  sequence: number;
  position: number;
  code?: number;
};
export type DuelEvent = { id: number; type: string } & Record<string, unknown>;

export type ChainLink = Place & {
  code: number;
  link: number;
  description?: number;
  text?: string | null;
  negated?: boolean;
  targets?: Pick<Place, "controller" | "location" | "sequence">[];
};

export type EngineCard = Omit<CardDetail, "id"> & { code: number };

export type View = {
  you: number;
  pendulum?: boolean;
  turn: number;
  turn_team: number;
  phase?: "draw" | "standby" | "main1" | "battle" | "main2" | "end";
  sides: [Side, Side];
  waiting_for?: number;
  prompt?: Prompt;
  events?: DuelEvent[];
  chain?: ChainLink[];
  cards?: Record<string, EngineCard>;
};

export type RewardLine = { key: string; label: string; dp: number };
export type Rewards = {
  lines: RewardLine[];
  cuts: RewardLine[];
  daily?: RewardLine[];
  level_ups: RewardLine[];
  challenges?: { number: number; label: string }[];
  missions?: { name: string; card: string | null; packs: string[] }[];
  card?: { id: number; name: string; name_pt?: string; image?: number };
  unlocked?: { id: string; name: string };
  total: number;
  level: number;
  balance: number;
};

export type Frame = { step: number; view: View };

export type MatchState = {
  id: number;
  status: "dueling" | "finished";
  winner_team: number | null;
  finish_reason?: "duel" | "surrender" | "timeout" | "time_limit" | "admin" | null;
  room_code?: string | null;
  character?: string | null;
  deadline_at?: string | null;
  turn_time_left?: number;
  ends_at?: string | null;
  chain_mode?: ChainMode;
  self_chain?: boolean;
  choose_order?: boolean;
  rewards?: Rewards | null;
  seq: number;
  you: number;
  players: ({ team: number; nickname: string; emote?: string; emote_at?: string } & Sleeve)[];
  view: View;
  frames?: Frame[];
};

export function useMatch(id: string, mode: RealtimeMode, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.match(id),
    queryFn: async () => (await request<{ data: MatchState }>("GET", `/api/matches/${id}`)).data,
    refetchInterval: (query) => {
      const deadline = query.state.data?.deadline_at;
      if (deadline && Date.parse(deadline) < Date.now()) return POLL_MS;
      if (query.state.data?.character) return false;
      return mode === "live" ? 10_000 : POLL_MS;
    },
    structuralSharing: newestMatch,
    retry: false,
    enabled,
  });
}

export const surrender = async (id: string) =>
  (await request<{ data: MatchState }>("POST", `/api/matches/${id}/surrender`)).data;

export const respond = async (id: string, seq: number, response: Record<string, unknown>) =>
  (await request<{ data: MatchState }>("POST", `/api/matches/${id}/responses`, { seq, response }))
    .data;

export type ReplayTurn = {
  id: number;
  turn: number;
  turns: number;
  you: number;
  players: { team: number; nickname: string }[];
  frames: { step: number; view: View }[];
};

export function useReplayTurn(id: string, turn: number, side: string | null, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.replay(id, turn, side),
    queryFn: async () => {
      const params = new URLSearchParams({ turn: String(turn), ...(side && { team: side }) });
      return (await request<{ data: ReplayTurn }>("GET", `/api/matches/${id}/replay?${params}`))
        .data;
    },
    staleTime: Infinity,
    placeholderData: keepPreviousData,
    retry: false,
    enabled,
  });
}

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

type MatchPage = { data: MatchSummary[]; meta: { next: number | null; keep_days: number } };

export function useMatchList(against: Against, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: queryKeys.replays(against),
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams();
      if (against) params.set("against", against);
      if (pageParam) params.set("before", String(pageParam));
      const query = params.toString();
      return request<MatchPage>("GET", query ? `/api/matches?${query}` : "/api/matches");
    },
    initialPageParam: 0,
    getNextPageParam: (page) => page.meta.next ?? undefined,
    enabled,
  });
}

export type DuelSettings = { chain_mode: ChainMode; self_chain: boolean; choose_order: boolean };

export const saveDuelSettings = (id: string, settings: DuelSettings) =>
  request("POST", `/api/matches/${id}/settings`, settings);

export const sendEmote = async (id: string, emote: string) =>
  (
    await request<{ data: Required<EmotePlayer> }>("POST", `/api/matches/${id}/emotes`, {
      emote,
    })
  ).data;
