import type { QueryClient } from "@tanstack/react-query";
import { queryKeys } from "../queryKeys.ts";
import type { MatchState } from "./api.ts";
import { withEmote, type EmotePlayer } from "./emotes.ts";

export function showEmote(client: QueryClient, id: string, emote: Required<EmotePlayer>) {
  client.setQueryData(
    queryKeys.match(id),
    (old: MatchState | undefined) => old && withEmote(old, emote),
  );
}

export function followDuel(client: QueryClient, id: string, event: string, data: unknown) {
  if (!event.startsWith("duel.") || String((data as { id: number }).id) !== id) return;
  if (event === "duel.updated") client.setQueryData(queryKeys.match(id), data);
  if (event === "duel.ended") void client.invalidateQueries({ queryKey: queryKeys.match(id) });
  if (event === "duel.emote") showEmote(client, id, data as Required<EmotePlayer>);
}
