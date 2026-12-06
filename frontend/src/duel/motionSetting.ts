import { PERSONAL } from "../browserData.ts";
import { readPreference, usePreference } from "../preferences.ts";

export type Motion = "normal" | "fast" | "off";

export const MOTIONS: [Motion, string][] = [
  ["normal", "Normais"],
  ["fast", "Rápidas"],
  ["off", "Desligadas"],
];

function motionFrom(stored: string | null): Motion {
  return stored === "fast" || stored === "off" ? stored : "normal";
}

export function savedMotion(): Motion {
  return motionFrom(readPreference(PERSONAL.motion));
}

export function useMotion(): [Motion, (value: Motion) => void] {
  return usePreference(PERSONAL.motion, motionFrom);
}
