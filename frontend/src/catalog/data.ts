import { useEffect } from "react";
import { queryOptions, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { request } from "../api.ts";
import { type CardDetail, type CardSummary, type Pack } from "./cards.ts";
import { readStored, writeStored } from "./stored.ts";
import { noteCatalogVersion } from "../report/journal.ts";
import { queryKeys } from "../queryKeys.ts";

const HOUR = 60 * 60 * 1000;

async function data<T>(path: string, priority?: RequestPriority): Promise<T> {
  return (await request<{ data: T }>("GET", path, undefined, { priority })).data;
}

const STORED_CATALOG = "/dados/catalogo.json";
const STORED_DETAILS = "/dados/detalhes.json";

function buildCatalog(cards: CardSummary[], packs: Pack[]) {
  const byId = new Map(cards.map((card) => [card.id, card]));
  const byCode = new Map<number, CardSummary>();
  for (const card of cards) if (card.code !== undefined) byCode.set(card.code, card);
  const packNames = new Map(packs.map((pack) => [pack.id, pack.name]));
  return { cards, packs, byId, byCode, packNames };
}

export const catalogQuery = queryOptions({
  queryKey: queryKeys.catalog,
  queryFn: async () => {
    const [catalog, packs] = await Promise.all([
      request<{ data: CardSummary[]; meta?: { version?: string } }>("GET", "/api/cards"),
      data<Pack[]>("/api/packs"),
    ]);
    const version = catalog.meta?.version;
    noteCatalogVersion(version);
    writeStored(STORED_CATALOG, { cards: catalog.data, packs, version });
    return buildCatalog(catalog.data, packs);
  },
  staleTime: HOUR,
  gcTime: Infinity,
});

export const packsQuery = queryOptions({
  queryKey: queryKeys.packs,
  queryFn: () => data<Pack[]>("/api/packs"),
  staleTime: HOUR,
});

export function useCatalog({ prefetchDetails = true } = {}) {
  const client = useQueryClient();
  useEffect(() => {
    void restoreCatalog(client);
  }, [client]);
  const catalog = useQuery(catalogQuery);
  const ready = prefetchDetails && catalog.isSuccess;
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => void client.prefetchQuery(detailsQuery), 1000);
    return () => clearTimeout(timer);
  }, [client, ready]);
  return catalog;
}

export const NO_CARDS = new Map<number, CardSummary>();
export const NO_PACKS = new Map<number, string>();

export function usePackRarities(pack: string) {
  return useQuery({
    queryKey: queryKeys.pack(pack),
    queryFn: async () => {
      const cards = await data<CardSummary[]>(`/api/cards?pack=${pack}`);
      return new Map(cards.map((card) => [card.id, card.rarity ?? ""]));
    },
    enabled: pack !== "",
    staleTime: HOUR,
  });
}

type CardExtra = Omit<CardDetail, keyof CardSummary>;

function buildDetails(extras: Record<string, CardExtra>) {
  return new Map(Object.entries(extras).map(([id, extra]) => [Number(id), extra]));
}

const detailsQuery = queryOptions({
  queryKey: queryKeys.cardDetails,
  queryFn: async () => {
    const extras = await data<Record<string, CardExtra>>("/api/cards/details", "low");
    writeStored(STORED_DETAILS, extras);
    return buildDetails(extras);
  },
  staleTime: HOUR,
  gcTime: Infinity,
  retry: 3,
});

let catalogRestore: Promise<void> | undefined;
let detailsRestore: Promise<void> | undefined;

export function restoreCatalog(client: QueryClient) {
  catalogRestore ??= readStored<{ cards: CardSummary[]; packs: Pack[]; version?: string }>(
    STORED_CATALOG,
  ).then((catalog) => {
    if (!catalog || client.getQueryData(catalogQuery.queryKey)) return;
    noteCatalogVersion(catalog.version);
    client.setQueryData(catalogQuery.queryKey, buildCatalog(catalog.cards, catalog.packs), {
      updatedAt: 0,
    });
  });
  return catalogRestore;
}

function restoreDetails(client: QueryClient) {
  detailsRestore ??= readStored<Record<string, CardExtra>>(STORED_DETAILS).then((details) => {
    if (!details || client.getQueryData(detailsQuery.queryKey)) return;
    client.setQueryData(detailsQuery.queryKey, buildDetails(details), { updatedAt: 0 });
  });
  return detailsRestore;
}

const cardDetailQuery = (id: number) =>
  queryOptions({
    queryKey: queryKeys.card(id),
    queryFn: () => data<CardDetail>(`/api/cards/${id}`),
    retry: 2,
    staleTime: HOUR,
  });

export function useCardDetail(id: number) {
  const client = useQueryClient();
  useEffect(() => {
    void restoreCatalog(client);
    void restoreDetails(client);
  }, [client]);
  const summary = useQuery(catalogQuery).data?.byId.get(id);
  const all = useQuery(detailsQuery);
  const extra = all.data?.get(id);
  const single = useQuery({ ...cardDetailQuery(id), enabled: id > 0 && !(summary && extra) });
  const data: CardDetail | undefined = summary && extra ? { ...summary, ...extra } : single.data;
  return { data, isError: !data && single.isError && !all.isPending };
}
