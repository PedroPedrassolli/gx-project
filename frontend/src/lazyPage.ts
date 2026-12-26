import { type ComponentType, lazy } from "react";

const RELOADED_AT = "gx-tela-recarregada";
const LOOP_MS = 10_000;

function canReload() {
  try {
    const last = Number(sessionStorage.getItem(RELOADED_AT));
    sessionStorage.setItem(RELOADED_AT, String(Date.now()));
    return navigator.onLine && Date.now() - last > LOOP_MS;
  } catch {
    return false;
  }
}

function openNewVersion(error: unknown): Promise<never> {
  if (!canReload()) throw error;
  location.reload();
  return new Promise(() => undefined);
}

export const lazyPage = <Name extends string>(
  load: () => Promise<Record<Name, ComponentType>>,
  name: Name,
) => lazy(() => load().then((module) => ({ default: module[name] }), openNewVersion));
