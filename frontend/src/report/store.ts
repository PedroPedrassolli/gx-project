import { useSyncExternalStore } from "react";
import type { CrashInfo } from "./journal.ts";

export type ReportedCard = { id: number; name: string };
export type ReportRequest = { card?: ReportedCard; crash?: CrashInfo };

let current: ReportRequest | null = null;
const listeners = new Set<() => void>();

function publish(next: ReportRequest | null) {
  current = next;
  for (const listener of listeners) listener();
}

export const openReport = (request: ReportRequest = {}) => publish(request);
export const closeReport = () => publish(null);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useReportRequest = () => useSyncExternalStore(subscribe, () => current);
