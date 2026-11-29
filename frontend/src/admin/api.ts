import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { request } from "../api.ts";

export type Ban = { at: string; until: string | null; reason: string };

export type AdminUser = {
  id: number;
  nickname: string;
  email: string;
  role: string;
  level: number;
  dp: number;
  created_at: string;
  last_login_at: string | null;
  email_verified: boolean;
  banned: Ban | null;
};

export type AdminAction = {
  id: number;
  kind: "promote" | "demote" | "ban" | "unban" | "adjust_dp" | "end_match" | "setting";
  reason: string;
  before: Record<string, unknown>;
  after: Record<string, unknown>;
  match_id?: number | null;
  created_at: string;
  admin: string | null;
  user?: string | null;
  user_id?: number | null;
};

export type AdminMatch = {
  id: number;
  status: "dueling" | "finished";
  finish_reason: string | null;
  started_at: string;
  finished_at: string | null;
  won: boolean | null;
  opponent: string | null;
};

export type AdminUserDetail = {
  user: AdminUser;
  decks: { id: number; name: string; updated_at: string }[];
  collection: { cards: number; copies: number };
  matches: AdminMatch[];
  dp: {
    amount: number;
    balance_after: number;
    reason: string;
    note: string | null;
    created_at: string;
  }[];
  characters: { name: string; wins: number; first_win_at: string }[];
  actions: AdminAction[];
};

export type ActionFilters = { kind?: string; user_id?: string; from?: string; to?: string };

export const adminUserKey = (id: string) => ["admin", "user", id];

export function useAdminUsers(query: string) {
  return useQuery({
    queryKey: ["admin", "users", query],
    queryFn: async () =>
      (
        await request<{ data: AdminUser[] }>(
          "GET",
          `/api/admin/users?${new URLSearchParams({ q: query })}`,
        )
      ).data,
  });
}

export function useAdminUser(id: string) {
  return useQuery({
    queryKey: adminUserKey(id),
    queryFn: async () =>
      (await request<{ data: AdminUserDetail }>("GET", `/api/admin/users/${id}`)).data,
    retry: false,
  });
}

export function useAdminActions(filters: ActionFilters) {
  const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
  return useInfiniteQuery({
    queryKey: ["admin", "actions", params],
    queryFn: ({ pageParam }) =>
      request<{ data: AdminAction[]; meta: { next: number | null } }>(
        "GET",
        `/api/admin/actions?${new URLSearchParams(pageParam ? { ...params, before: String(pageParam) } : params)}`,
      ),
    initialPageParam: 0,
    getNextPageParam: (page) => page.meta.next ?? undefined,
  });
}

export const userAction = async (id: number, action: "ban" | "unban" | "dp", body: object) =>
  (await request<{ data: AdminUserDetail }>("POST", `/api/admin/users/${id}/${action}`, body)).data;

export const finishMatch = (id: number, reason: string) =>
  request("POST", `/api/admin/matches/${id}/finish`, { reason });

export const confirmPassword = (password: string) =>
  request("POST", "/api/admin/confirmation", { password });

export type Setting = {
  key: string;
  value: Record<string, number | boolean | string>;
  default: Record<string, number | boolean | string>;
  version: number;
  changed_by: string | null;
  changed_at: string | null;
};

export const SETTINGS_KEY = ["admin", "settings"];

export function useSettings() {
  return useQuery({
    queryKey: SETTINGS_KEY,
    queryFn: async () => (await request<{ data: Setting[] }>("GET", "/api/admin/settings")).data,
  });
}

export const saveSetting = async (setting: Setting, value: object, reason: string) =>
  (
    await request<{ data: Setting[] }>("PUT", `/api/admin/settings/${setting.key}`, {
      value,
      reason,
      version: setting.version,
    })
  ).data;

export const resetSetting = async (setting: Setting, reason: string) =>
  (
    await request<{ data: Setting[] }>("DELETE", `/api/admin/settings/${setting.key}`, {
      reason,
      version: setting.version,
    })
  ).data;
