import { PERSONAL } from "../browserData.ts";
import { readPreference, usePreference } from "../preferences.ts";

export type ChainMode = "auto" | "always" | "never";

export const CHAIN_MODES: [ChainMode, string][] = [
  ["auto", "Automático"],
  ["always", "Sempre"],
  ["never", "Nunca"],
];

function chainModeFrom(stored: string | null): ChainMode {
  return CHAIN_MODES.find(([mode]) => mode === stored)?.[0] ?? "auto";
}

export function savedChainMode(): ChainMode {
  return chainModeFrom(readPreference(PERSONAL.chainMode));
}

export function useChainMode(): [ChainMode, (mode: ChainMode) => void] {
  return usePreference(PERSONAL.chainMode, chainModeFrom);
}

export function useSelfChain(): [boolean, (ask: boolean) => void] {
  const [stored, store] = usePreference(PERSONAL.ownChain, (value) =>
    value === "ask" ? "ask" : "skip",
  );
  return [stored === "ask", (ask) => store(ask ? "ask" : "skip")];
}

export function useChooseOrder(): [boolean, (choose: boolean) => void] {
  const [stored, store] = usePreference(PERSONAL.effectOrder, (value) =>
    value === "choose" ? "choose" : "auto",
  );
  return [stored === "choose", (choose) => store(choose ? "choose" : "auto")];
}
