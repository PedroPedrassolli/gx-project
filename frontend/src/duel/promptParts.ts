import type { CardSummary } from "../catalog/api.ts";
import { type Language, displayName } from "../catalog/cards.ts";
import type { Prompt } from "./api.ts";
import { placeLabel, onField } from "./zones.ts";

export type Answer = (response: Record<string, unknown>) => void;

export type PromptCard = {
  code: number;
  controller: number;
  location: number;
  sequence: number;
  position?: number;
  description?: number;
  text?: string | null;
  materials?: string;
};

export type PromptProps = {
  prompt: Prompt;
  you: number;
  cards: Map<number, CardSummary>;
  language: Language;
  pending: boolean;
  onAnswer: Answer;
  onCard?: (code: number) => void;
  reason?: string | null;
  chained?: boolean;
  combat?: (card: PromptCard) => string | null;
  chosen?: number[];
  onChoose?: (chosen: number[]) => void;
  extra?: number[];
  names?: string[];
  portraits?: Map<number, number>;
  shown?: ReadonlySet<number>;
};

export function cardLabel(
  card: PromptCard,
  props: Pick<PromptProps, "you" | "cards" | "language">,
) {
  const name = cardName(card, props);
  const place = placeLabel(card, props.you);
  return place ? `${name} (${place})` : name;
}

export function cardName(card: PromptCard, props: Pick<PromptProps, "cards" | "language">) {
  if (card.code === 0) return onField(card) ? "Carta virada" : "Carta escondida";
  const data = props.cards.get(card.code);
  return data ? displayName(data, props.language) : `Carta ${card.code}`;
}

export const list = (prompt: Prompt, key: string) =>
  (prompt[key] as PromptCard[] | undefined) ?? [];
