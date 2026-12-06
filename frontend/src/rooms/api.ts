import { useQuery } from "@tanstack/react-query";
import { request, type Avatar } from "../api.ts";
import { POLL_MS, type RealtimeMode } from "../realtime/useRealtime.ts";
import { queryKeys } from "../queryKeys.ts";

export type RoomSummary = {
  code: string;
  owner: string;
  owner_avatar: Avatar | null;
  players: number;
  seats: number;
  banlist: boolean;
  destiny_draw: boolean;
  decision_seconds: number | null;
  duel_minutes: number | null;
};

export type RoomList = { open: RoomSummary[]; mine: Room | null };

export function useOpenRooms(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.rooms,
    queryFn: () => request<{ data: RoomSummary[]; mine?: Room | null }>("GET", "/api/rooms"),
    select: (body): RoomList => ({ open: body.data, mine: body.mine ?? null }),
    refetchInterval: 10_000,
    enabled,
  });
}

export type RoomPlayer = {
  seat: number;
  user_id: number;
  nickname: string;
  avatar?: Avatar | null;
  ready: boolean;
  deck_chosen: boolean;
  deck_id?: number;
};

export type Hand = "rock" | "paper" | "scissors";

export type Opening = {
  hand: Hand | null;
  chosen: number[];
  last: Record<string, Hand> | null;
  chooser_seat: number | null;
};

export type Room = {
  code: string;
  public: boolean;
  mode: string;
  banlist: boolean;
  destiny_draw: boolean;
  decision_seconds: number | null;
  duel_minutes: number | null;
  status: "waiting" | "dueling";
  owner_id: number;
  seats: number;
  players: RoomPlayer[];
  match_id?: number;
  opening?: Opening;
  expires_at?: string;
};

export type RoomFlags = { public: boolean; banlist: boolean; destiny_draw: boolean };

export type RoomOptions = RoomFlags & Pick<Room, "decision_seconds" | "duel_minutes">;

export function useRoom(code: string, mode: RealtimeMode, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.room(code),
    queryFn: async () => (await request<{ data: Room }>("GET", `/api/rooms/${code}`)).data,
    refetchInterval: mode === "live" ? 30_000 : POLL_MS,
    retry: false,
    enabled,
  });
}

export const createRoom = async (body: RoomOptions & { replace?: boolean }) =>
  (await request<{ data: Room }>("POST", "/api/rooms", body)).data;

export const roomAction = async (code: string, action: string, body?: unknown) =>
  (await request<{ data: Room } | undefined>("POST", `/api/rooms/${code}/${action}`, body))?.data;
