import { useQuery } from "@tanstack/react-query";
import { request } from "../api.ts";
import type { CardDetail } from "../catalog/cards.ts";
import type { ChainMode } from "./chainSetting.ts";
import { POLL_MS, type RealtimeMode } from "../realtime/useRealtime.ts";
import { queryKeys } from "../queryKeys.ts";

export type FieldCard = {
  code?: number;
  face_down: boolean;
  defense: boolean;
  atk?: number;
  def?: number;
};

export type HandCard = { code?: number; hidden?: boolean; public?: boolean };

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
  players: { team: number; nickname: string; emote?: string; emote_at?: string }[];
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
    retry: false,
    enabled,
  });
}

export const surrender = async (id: string) =>
  (await request<{ data: MatchState }>("POST", `/api/matches/${id}/surrender`)).data;

export const respond = async (id: string, seq: number, response: Record<string, unknown>) =>
  (await request<{ data: MatchState }>("POST", `/api/matches/${id}/responses`, { seq, response }))
    .data;
