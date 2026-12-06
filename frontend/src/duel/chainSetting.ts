import { PERSONAL } from "../browserData.ts";
import { readPreference, usePreference } from "../preferences.ts";

// O modo da corrente (escopo 3.7; GXP-145), como no Master Duel:
// - Automático (GXP-143): a mesa só pergunta quando alguma carta tem motivo para responder;
// - Sempre (GXP-84): pergunta em toda janela, até sem nada para encadear, e o oponente não
//   fica sabendo pelo passe automático;
// - Nunca: só a ativação obrigatória pergunta.
// Fica no navegador, como as animações; a mesa manda a escolha para cada duelo.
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
