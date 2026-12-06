import { useEffect, useRef, useState, type RefObject } from "react";
import { useMutation, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { ApiError, request } from "../api.ts";
import { useRealtime } from "../realtime/useRealtime.ts";
import { respond, surrender, useMatch, type DuelEvent, type MatchState } from "./api.ts";
import { useChainMode, useChooseOrder, useSelfChain, type ChainMode } from "./chainSetting.ts";
import { withEmote, type EmotePlayer } from "./emotes.ts";
import { DURATION, lastId, play } from "./motion.ts";
import type { Motion } from "./motionSetting.ts";
import { useDuelReportInfo } from "./reportInfo.ts";
import { queryKeys } from "../queryKeys.ts";

export function useDuelMatch(id: string, userId: number | undefined) {
  const client = useQueryClient();
  const addEmote = (emote: Required<EmotePlayer>) =>
    client.setQueryData(
      queryKeys.match(id),
      (old: MatchState | undefined) => old && withEmote(old, emote),
    );
  const mode = useRealtime(userId, (event, data) => {
    if (event === "duel.updated" && String((data as MatchState).id) === id) {
      client.setQueryData(queryKeys.match(id), data);
    }
    if (event === "duel.emote" && String((data as { id: number }).id) === id) {
      addEmote(data as Required<EmotePlayer>);
    }
  });
  const match = useMatch(id, mode, Boolean(userId));
  useDuelReportInfo(match.data);
  const status = match.data?.status;
  useEffect(() => {
    if (status) void client.invalidateQueries({ queryKey: queryKeys.session });
  }, [client, status]);
  return { match, addEmote };
}

export function useDuelActions(
  id: string,
  match: UseQueryResult<MatchState>,
  addEmote: (emote: Required<EmotePlayer>) => void,
) {
  const client = useQueryClient();
  const say = useMutation({
    mutationFn: async (emote: string) =>
      (
        await request<{ data: Required<EmotePlayer> }>("POST", `/api/matches/${id}/emotes`, {
          emote,
        })
      ).data,
    onSuccess: addEmote,
  });
  const giveUp = useMutation({
    mutationFn: () => surrender(id),
    onSuccess: (data) => client.setQueryData(queryKeys.match(id), data),
  });
  const answerKey = queryKeys.answer(id);
  const answer = useMutation({
    mutationKey: answerKey,
    mutationFn: (response: Record<string, unknown>) => respond(id, match.data?.seq ?? 0, response),
    onSuccess: (data) => client.setQueryData(queryKeys.match(id), data),
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) void match.refetch();
    },
  });
  const send = (response: Record<string, unknown>) => {
    if (client.isMutating({ mutationKey: answerKey }) === 0) answer.mutate(response);
  };
  return { say, giveUp, answer, send };
}

export function useChainSettings(id: string, server: MatchState | undefined) {
  const client = useQueryClient();
  const [chainMode, setChainMode] = useChainMode();
  const [selfChain, setSelfChain] = useSelfChain();
  const [chooseOrder, setChooseOrder] = useChooseOrder();
  const [holding, setHolding] = useState(false);
  const wanted: ChainMode = holding ? "always" : chainMode;
  const { mutate: saveChain, isPending: savingChain } = useMutation({
    mutationFn: (value: { chain_mode: ChainMode; self_chain: boolean; choose_order: boolean }) =>
      request("POST", `/api/matches/${id}/settings`, value),
    onSuccess: (_, value) =>
      client.setQueryData(queryKeys.match(id), (old: MatchState | undefined) =>
        old ? { ...old, ...value } : old,
      ),
  });
  const dueling = server?.status === "dueling";
  useEffect(() => {
    if (!dueling || server?.chain_mode === undefined || savingChain) return;
    const differs =
      server.chain_mode !== wanted ||
      server.self_chain !== selfChain ||
      server.choose_order !== chooseOrder;
    if (differs)
      saveChain({ chain_mode: wanted, self_chain: selfChain, choose_order: chooseOrder });
  }, [dueling, server, wanted, selfChain, chooseOrder, savingChain, saveChain]);
  return {
    chainMode,
    setChainMode,
    selfChain,
    setSelfChain,
    chooseOrder,
    setChooseOrder,
    holding,
    setHolding,
  };
}

export function useTableAnimations(
  page: RefObject<HTMLElement | null>,
  motion: Motion,
  hasData: boolean,
  fresh: DuelEvent[],
  you: number,
) {
  useEffect(() => {
    const main = page.current;
    if (!main) return;
    const frame = requestAnimationFrame(() => (main.dataset.motion = motion));
    return () => cancelAnimationFrame(frame);
  }, [page, motion, hasData]);
  const played = useRef(0);
  useEffect(() => {
    const latest = lastId(fresh);
    if (!page.current || latest <= played.current) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const news = fresh.filter((event) => event.id > played.current);
    if (motion !== "off" && !still) play(page.current, news, you, DURATION[motion]);
    played.current = latest;
  }, [page, fresh, motion, you]);
}
