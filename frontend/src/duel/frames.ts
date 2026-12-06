import { useEffect, useEffectEvent, useState } from "react";
import type { Frame, MatchState } from "./api.ts";
import { lastId } from "./motion.ts";
import type { Motion } from "./motionSetting.ts";
import { SEEN_STEP } from "../browserData.ts";

const STEP_MS: Record<Motion, number> = { normal: 1000, fast: 500, off: 0 };

const NO_FRAMES: Frame[] = [];

export function playFrames(frames: Frame[], delay: number, show: (frame: Frame | null) => void) {
  const timers = [...frames, null].map((frame, index) =>
    setTimeout(() => show(frame), index * delay),
  );
  return () => timers.forEach((timer) => clearTimeout(timer));
}

export function shownState(state: MatchState, frame: Frame): MatchState {
  const upTo = lastId(frame.view.events ?? []);
  return {
    ...state,
    status: "dueling",
    view: {
      ...frame.view,
      waiting_for: 1 - state.you,
      events: (state.view.events ?? []).filter((event) => event.id <= upTo),
    },
  };
}

function seenStep(id: number) {
  try {
    return Number(sessionStorage.getItem(`${SEEN_STEP}-${id}`) ?? 0);
  } catch {
    return 0;
  }
}

function saveSeen(id: number, step: number) {
  try {
    sessionStorage.setItem(`${SEEN_STEP}-${id}`, String(step));
    return true;
  } catch {
    return false;
  }
}

export function usePlayback(state: MatchState | undefined, motion: Motion) {
  const frames = state?.frames ?? NO_FRAMES;
  const latest = frames.at(-1)?.step ?? 0;
  const [seen, setSeen] = useState<number | null>(null);
  const [shown, setShown] = useState<number | null>(null);
  if (state && seen === null) setSeen(seenStep(state.id));
  if (seen !== null && motion === "off" && seen < latest) setSeen(latest);
  const queue = seen === null ? NO_FRAMES : frames.filter((frame) => frame.step > seen);
  const playing = queue.length > 0;
  const frame = playing ? (queue.find((item) => item.step === shown) ?? queue[0]) : null;

  const play = useEffectEvent(() => {
    if (state) saveSeen(state.id, latest);
    return playFrames(queue, STEP_MS[motion], (next) => {
      if (next) {
        setShown(next.step);
      } else {
        setShown(null);
        setSeen(latest);
      }
    });
  });
  useEffect(() => {
    if (playing) return play();
  }, [playing, latest]);

  return {
    frame,
    skip: () => {
      setShown(null);
      setSeen(latest);
    },
  };
}
