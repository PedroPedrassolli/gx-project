import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { request } from "../api.ts";
import type { ReportContext } from "../report/journal.ts";
import { queryKeys } from "../queryKeys.ts";

type Ban = { at: string; until: string | null; reason: string };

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
  kind:
    "promote" | "demote" | "ban" | "unban" | "adjust_dp" | "end_match" | "setting" | "bug_report";
  reason: string;
  before: Record<string, unknown>;
  after: Record<string, unknown>;
  match_id?: number | null;
  created_at: string;
  admin: string | null;
  user?: string | null;
  user_id?: number | null;
  bug_report_id?: number | null;
};

type AdminMatch = {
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

export function useAdminUsers(query: string) {
  return useQuery({
    queryKey: queryKeys.admin.users(query),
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
    queryKey: queryKeys.admin.user(id),
    queryFn: async () =>
      (await request<{ data: AdminUserDetail }>("GET", `/api/admin/users/${id}`)).data,
    retry: false,
  });
}

export function useAdminActions(filters: ActionFilters) {
  const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
  return useInfiniteQuery({
    queryKey: queryKeys.admin.actions(params),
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

export type VitalMetric = "lcp" | "inp" | "cls" | "fcp" | "ttfb";

export type VitalRow = {
  route: string;
  visits: number;
  metrics: Record<VitalMetric, { p75: number | null; count: number }>;
};

export function useVitals(days: number, device: string) {
  return useQuery({
    queryKey: queryKeys.admin.vitals(days, device),
    queryFn: async () =>
      (
        await request<{ data: VitalRow[] }>(
          "GET",
          `/api/admin/vitals?${new URLSearchParams(device ? { days: String(days), device } : { days: String(days) })}`,
        )
      ).data,
  });
}

export function useSettings() {
  return useQuery({
    queryKey: queryKeys.admin.settings,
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

export type ReportState = "new" | "seen" | "resolved" | "discarded";

export type BugReport = {
  id: number;
  state: ReportState;
  reason: string;
  note: string;
  route: string | null;
  card: { id: number; name: string } | null;
  user: { id: number; nickname: string } | null;
  created_at: string;
};

export type BugReportDetail = BugReport & {
  admin_note: string;
  context: Partial<ReportContext>;
  user_agent: string;
  request_id: string;
  updated_at: string;
  closed_at: string | null;
  match: { id: number; team: number | null } | null;
  history: {
    kind: string;
    before: Record<string, string>;
    after: Record<string, string>;
    created_at: string;
    admin: string | null;
  }[];
};

export type ReportFilters = {
  state?: string;
  reason?: string;
  card_id?: string;
  from?: string;
  to?: string;
};

type ReportPage = {
  data: BugReport[];
  meta: { next: number | null; counts: Record<ReportState, number> };
};

const reportsPath = (params: Record<string, string>) =>
  `/api/admin/bug_reports?${new URLSearchParams(params)}`;

export function useBugReports(filters: ReportFilters) {
  const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
  return useInfiniteQuery({
    queryKey: queryKeys.admin.reportList(params),
    queryFn: ({ pageParam }) =>
      request<ReportPage>(
        "GET",
        reportsPath(pageParam ? { ...params, before: String(pageParam) } : params),
      ),
    initialPageParam: 0,
    getNextPageParam: (page) => page.meta.next ?? undefined,
  });
}

export function useNewReportCount() {
  return useQuery({
    queryKey: queryKeys.admin.newReports,
    queryFn: async () =>
      (await request<ReportPage>("GET", reportsPath({ state: "new" }))).meta.counts.new,
    staleTime: 60_000,
  });
}

export function useBugReport(id: string) {
  return useQuery({
    queryKey: queryKeys.admin.report(id),
    queryFn: async () =>
      (await request<{ data: BugReportDetail }>("GET", `/api/admin/bug_reports/${id}`)).data,
    retry: false,
  });
}

export const updateBugReport = async (
  id: number,
  body: { state: ReportState; admin_note: string },
) => (await request<{ data: BugReportDetail }>("PATCH", `/api/admin/bug_reports/${id}`, body)).data;
