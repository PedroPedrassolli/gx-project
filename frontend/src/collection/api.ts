import { useQuery, useQueryClient } from "@tanstack/react-query";
import { request } from "../api.ts";
import type { EraId } from "../eras/eras.ts";
import { queryKeys } from "../queryKeys.ts";

export type Progress = { owned: number; cards: number; percent: number };
export type Collection = {
  data: { card_id: number; quantity: number; obtained_at: string; new: boolean }[];
  meta: {
    total: Progress;
    packs: (Progress & { id: number })[];
    eras: (Progress & { id: EraId })[];
  };
};

export function useMarkSeen() {
  const client = useQueryClient();
  return (cardIds?: number[]) => {
    client.setQueryData<Collection>(queryKeys.collection, (old) =>
      old
        ? {
            ...old,
            data: old.data.map((row) =>
              !cardIds || cardIds.includes(row.card_id) ? { ...row, new: false } : row,
            ),
          }
        : old,
    );
    request("POST", "/api/collection/seen", cardIds ? { card_ids: cardIds } : {}).catch(() =>
      client.invalidateQueries({ queryKey: queryKeys.collection }),
    );
  };
}

export function useCollection(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.collection,
    queryFn: () => request<Collection>("GET", "/api/collection"),
    enabled,
  });
}
