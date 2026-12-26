import type { Sleeve } from "../sleeve.ts";
import { useQuery } from "@tanstack/react-query";
import { request } from "../api.ts";
import type { DeckRow } from "./deck.ts";
import type { EraId } from "../eras/eras.ts";
import { queryKeys } from "../queryKeys.ts";

export type DeckSummary = {
  id: number;
  name: string;
  updated_at: string;
  last_used_at?: string | null;
  counts: { main: number; extra: number };
  valid?: boolean;
  cover?: number[];
  era?: EraId;
};
export type Deck = {
  id: number;
  name: string;
  updated_at: string;
  cards: DeckRow[];
  valid: boolean;
  errors: string[];
} & Sleeve;

export const DECK_LIMIT = 50;

export function useDecks(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.decks,
    queryFn: async () => (await request<{ data: DeckSummary[] }>("GET", "/api/decks")).data,
    enabled,
  });
}

export function useDeck(id: number) {
  return useQuery({
    queryKey: queryKeys.deck(id),
    queryFn: async () => (await request<{ data: Deck }>("GET", `/api/decks/${id}`)).data,
    retry: false,
  });
}

export type CreatedDeck = { data: Deck; meta?: { warnings: string[] } };

export type BuiltDeck = {
  cards: DeckRow[];
  matching: number;
  weak: boolean;
  stuck: number[];
  missing: number[];
};

export const completeDeck = async (cards: DeckRow[]) =>
  (await request<{ data: BuiltDeck }>("POST", "/api/decks/build", { cards })).data;

export const saveNewDeck = (name: string, cards: DeckRow[]) =>
  request<CreatedDeck>("POST", "/api/decks", { name, cards });

export const createDeck = () => saveNewDeck("Deck novo", []);

const MORE_THAN_A_DECK = 60_000;

export const importDeckList = (kind: string, content: string) =>
  request<CreatedDeck>("POST", "/api/decks/import", {
    name: "",
    kind,
    content: content.slice(0, MORE_THAN_A_DECK),
  });

export const saveDeck = (id: number, name: string, cards: DeckRow[], sleeve: string) =>
  request<{ data: Deck }>("PATCH", `/api/decks/${id}`, { name, cards, sleeve });

export const deleteDeck = (id: number) => request("DELETE", `/api/decks/${id}`);
