import { useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { NetworkError, request } from "../api.ts";
import type { CardSummary } from "../catalog/api.ts";
import type { EraId } from "../eras/eras.ts";
import { queryKeys } from "../queryKeys.ts";

export type ShopPack = {
  id: number;
  name: string;
  era: EraId;
  price: number;
  cards_per_pack: number;
  available: boolean;
  hint: string | null;
  progress: number | null;
  new: boolean;
  card_count: number;
  missing: number;
  ultra_left: number | null;
  chances: Record<string, number>;
};

export type Shop = { balance: number; level: number; packs: ShopPack[] };

export type DrawnCard = { id: number; rarity: string; new: boolean; rare_slot?: boolean };

export function useShop(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.shop,
    queryFn: async () => (await request<{ data: Shop }>("GET", "/api/shop")).data,
    enabled,
  });
}

export async function markPacksSeen() {
  await request("POST", "/api/shop/seen");
}

export type CodeResult = { packs: string[]; again: boolean; dp: number; cards: CardSummary[] };

export async function redeemCode(code: string) {
  const response = await request<{ data: CodeResult }>("POST", "/api/shop/codes", { code });
  return response.data;
}

export type Converter = {
  min: number;
  max: number;
  cards: { card_id: number; quantity: number; kept: number }[];
};

export function useConverter(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.converter,
    queryFn: async () => (await request<{ data: Converter }>("GET", "/api/shop/converter")).data,
    enabled,
  });
}

export function useConverterGroup(amount: number, era: EraId, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.converterGroup(amount, era),
    queryFn: async () =>
      (
        await request<{ data: { cards: number[] } }>(
          "GET",
          `/api/shop/converter/groups/${amount}?era=${era}`,
        )
      ).data.cards,
    enabled,
    staleTime: Infinity,
  });
}

export async function convertCards(cards: Record<number, number>, era: EraId, key: string) {
  const body = {
    cards: Object.entries(cards).map(([id, quantity]) => ({ id: Number(id), quantity })),
    era,
    key,
  };
  const response = await request<{ data: { card_id: number; amount: number; new: boolean } }>(
    "POST",
    "/api/shop/conversions",
    body,
  );
  return response.data;
}

export async function buyPacks(pack: ShopPack, count: 1 | 10, key: string) {
  const body = { pack_id: pack.id, count, key };
  const response = await request<{ data: { balance: number; openings: DrawnCard[][] } }>(
    "POST",
    "/api/shop/purchases",
    body,
  );
  return response.data;
}

export function useRetryKey() {
  const saved = useRef<{ request: string; key: string } | null>(null);
  return {
    take(request: string) {
      if (saved.current?.request !== request) saved.current = { request, key: crypto.randomUUID() };
      return saved.current.key;
    },
    keepOnlyIfOffline(error: unknown) {
      if (!(error instanceof NetworkError)) saved.current = null;
    },
    done() {
      saved.current = null;
    },
  };
}
