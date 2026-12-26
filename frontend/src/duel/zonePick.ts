import type { Prompt } from "./api.ts";
import { freeZones, type Zone } from "./announce.ts";

export type ZonePick = { free: Map<string, Zone>; suggested?: string };

const MIDDLE_FIRST = [2, 1, 3, 0, 4, 5];

function zonePlace(zone: Zone) {
  return `${zone.player}-${zone.location}-${zone.sequence}`;
}

export function suggestedZone(prompt: Prompt, zones: Zone[]): Zone | undefined {
  if (prompt.type !== "select_place") return undefined;
  const own = zones.filter((zone) => zone.player === prompt.player);
  for (const sequence of MIDDLE_FIRST) {
    const zone = own.find((item) => item.sequence === sequence);
    if (zone) return zone;
  }
  return undefined;
}

export function zonePick(prompt?: Prompt): ZonePick | undefined {
  if (!prompt || Number(prompt.count) !== 1) return undefined;
  if (prompt.type !== "select_place" && prompt.type !== "select_disfield") return undefined;
  const zones = freeZones(prompt);
  const suggested = suggestedZone(prompt, zones);
  return {
    free: new Map(zones.map((zone) => [zonePlace(zone), zone])),
    suggested: suggested && zonePlace(suggested),
  };
}
