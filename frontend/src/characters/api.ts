import { useQuery } from "@tanstack/react-query";
import { request } from "../api.ts";
import { queryKeys } from "../queryKeys.ts";
import { ERAS, type EraId } from "../eras/eras.ts";

type CharacterStatus = "beaten" | "unlocked" | "locked";
type SignatureCard = { id: number; name: string; name_pt?: string; image?: number };
export type Character = {
  id: string;
  position: number;
  name: string;
  description: string;
  era: EraId;
  era_bonus: number;
  group: { id: string; name: string; short: string };
  deck: string;
  level: number;
  bonus: number;
  signature?: SignatureCard;
  wins: number;
  status: CharacterStatus;
  unlock_hint?: string;
};
export type Starter = {
  era: EraId;
  name: string;
  owner: string;
  mechanic: string;
  steps: string[];
  cover: number[];
  received: boolean;
};
export type Characters = { characters: Character[]; starters: Starter[] };

export function nextCharacter(characters: Character[]) {
  return characters.find((character) => character.status === "unlocked");
}

export function rematchCharacter(characters: Character[]) {
  return characters
    .filter((character) => character.status === "beaten")
    .reduce<Character | undefined>(
      (best, character) => (best && best.bonus > character.bonus ? best : character),
      undefined,
    );
}

export function useCharacters(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.characters,
    queryFn: async () => (await request<{ data: Characters }>("GET", "/api/characters")).data,
    enabled,
  });
}

export async function startDuel(character: string, deckId: string, replace = false) {
  const body = await request<{ data: { match_id: number } }>(
    "POST",
    `/api/characters/${character}/duels`,
    replace ? { deck_id: deckId, replace } : { deck_id: deckId },
  );
  return body.data.match_id;
}

export const receiveStarter = async (era: EraId) =>
  (await request<{ data: { deck_id: number | null } }>("POST", "/api/starter_decks", { era })).data
    .deck_id;

export type RecipeMissing = {
  card_id: number;
  quantity: number;
  packs: { id: number; name: string }[];
};
export type Recipe = { deck_id: number; name: string; missing: RecipeMissing[] };
export type RecipePreview = { cards: number; owned: number; missing: RecipeMissing[] };

export type RecipeStock = { id: string; cards: number; owned: number };

export function useRecipeStock() {
  return useQuery({
    queryKey: queryKeys.recipes,
    queryFn: async () =>
      (await request<{ data: RecipeStock[] }>("GET", "/api/characters/recipes")).data,
  });
}

export function recipeStatus({ cards, owned }: RecipeStock) {
  const missing = cards - owned;
  if (missing === 0) return { ok: true, label: "Completo" };
  return { ok: false, label: missing === 1 ? "Falta 1 carta" : `Faltam ${missing} cartas` };
}

export function useRecipePreview(character: string) {
  return useQuery({
    queryKey: queryKeys.recipe(character),
    queryFn: async () =>
      (await request<{ data: RecipePreview }>("GET", `/api/characters/${character}/recipe`)).data,
    enabled: character !== "",
  });
}

export async function createRecipe(character: string) {
  return (await request<{ data: Recipe }>("POST", `/api/characters/${character}/recipe`)).data;
}

export type CharacterGroup = Character["group"] & { characters: Character[] };

export function byGroup(characters: Character[]) {
  const groups: CharacterGroup[] = [];
  for (const character of characters) {
    const last = groups.at(-1);
    if (last?.id === character.group.id) last.characters.push(character);
    else groups.push({ ...character.group, characters: [character] });
  }
  return groups;
}

export function trailOf(characters: Character[], wanted: string | null | undefined) {
  const start = characters.find((character) => character.era === wanted);
  return (start ?? nextCharacter(characters) ?? characters[0])?.era;
}

export function beatenByEra(characters: Character[]) {
  return Object.fromEntries(
    ERAS.map(({ id }) => {
      const trail = characters.filter((character) => character.era === id);
      const beaten = trail.filter((character) => character.status === "beaten");
      return [id, `${beaten.length} de ${trail.length}`];
    }),
  );
}

export function pickGroup(groups: CharacterGroup[], wanted: (string | null | undefined)[]) {
  for (const id of wanted) {
    const group = groups.find((item) => item.id === id);
    if (group) return group;
  }
  return groups[0];
}
