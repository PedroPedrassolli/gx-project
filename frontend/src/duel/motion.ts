import { useState } from "react";
import type { DuelEvent, Place } from "./api.ts";
import type { Motion } from "./motionSetting.ts";

export const DURATION: Record<Motion, number> = { normal: 300, fast: 150, off: 0 };

export function useFreshEvents(events: DuelEvent[] | undefined): DuelEvent[] {
  const [openedAt, setOpenedAt] = useState<number | null>(null);
  if (openedAt === null && events) setOpenedAt(lastId(events));
  if (openedAt === null || !events) return [];
  return events.filter((event) => event.id > openedAt);
}

export function lastId(events: DuelEvent[]) {
  return events.reduce((last, event) => Math.max(last, event.id), 0);
}

export function lpChanges(events: DuelEvent[]) {
  const changes = new Map<number, DuelEvent>();
  for (const event of events) if (event.type === "lp") changes.set(Number(event.team), event);
  return changes;
}

const MONSTERS = 0x04;
const GRAVE = 0x10;

export function play(root: HTMLElement, events: DuelEvent[], you: number, duration: number) {
  for (const event of events) {
    if (event.type === "attack") {
      const attacker = event.attacker as Place;
      const card = root.querySelector(
        `[data-place="${attacker.controller}-${MONSTERS}-${attacker.sequence}"] .card`,
      );
      const step = attacker.controller === you ? "-0.75rem" : "0.75rem";
      card?.animate([{ translate: "0 0" }, { translate: `0 ${step}` }, { translate: "0 0" }], {
        duration,
        easing: "ease-in-out",
      });
    }
    const to = event.to as Place | undefined;
    if (event.type === "move" && to?.location === GRAVE) {
      root
        .querySelector(`[data-place="${to.controller}-${GRAVE}"]`)
        ?.animate([{ scale: 1 }, { scale: 1.12 }, { scale: 1 }], { duration, easing: "ease-out" });
    }
  }
}
