import { type ReactNode } from "react";
import type { CardSummary } from "../catalog/api.ts";
import type { Language } from "../catalog/cards.ts";
import type { Sleeve } from "../sleeve.ts";
import type { ChainLink, DuelEvent, HandCard, View } from "./api.ts";
import type { CombatSummary } from "./combatSummary.ts";
import type { ZonePick } from "./zonePick.ts";

export type Props = {
  view: View;
  names: string[];
  sleeves?: (Sleeve | undefined)[];
  cards: Map<number, CardSummary>;
  language: Language;
  onCard: (code: number) => void;
  finished?: boolean;
  playNote?: string;
  freshPlace?: string;
  offline?: boolean;
  lpChanges?: Map<number, DuelEvent>;
  actionable?: Set<string>;
  chosen?: Set<string>;
  emotes?: Map<number, string>;
  portraits?: Map<number, number>;
  onCardAt?: (place: string, code: number) => void;
  zones?: ZonePick;
  onZone?: (place: string) => void;
  center?: ReactNode;
  chain?: ChainLink[];
  combat?: CombatSummary;
  track?: boolean;
  phases?: boolean;
};

export type Pile = { title: string; cards: { card: HandCard; place: string }[] };
