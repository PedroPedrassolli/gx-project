import { CardImage } from "../catalog/CardImage.tsx";
import { displayName, type CardSummary, type Language } from "../catalog/cards.ts";
import type { Prompt } from "./api.ts";
import { onField, placeLabel } from "./zones.ts";

export type Answer = (response: Record<string, unknown>) => void;

export type PromptCard = {
  code: number;
  controller: number;
  location: number;
  sequence: number;
  position?: number;
  description?: number;
  text?: string | null;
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

export function CardThumb(props: { card: PromptCard; cards: Map<number, CardSummary> }) {
  if (props.card.code === 0) return <span className="pick-thumb back" aria-hidden="true" />;
  return (
    <CardImage
      card={props.cards.get(props.card.code)}
      size="p"
      width={28}
      height={41}
      className="pick-thumb"
    />
  );
}

export const list = (prompt: Prompt, key: string) =>
  (prompt[key] as PromptCard[] | undefined) ?? [];

export function Choice(props: {
  label: string;
  detail?: string | null;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" disabled={props.disabled} onClick={props.onClick}>
      {props.label}
      {props.detail && <span className="choice-detail">{props.detail}</span>}
    </button>
  );
}
