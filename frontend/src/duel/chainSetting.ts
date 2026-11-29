import { useState } from "react";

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

const KEY = "gx-corrente-do-duelo";

export function savedChainMode(): ChainMode {
  try {
    const value = localStorage.getItem(KEY);
    return CHAIN_MODES.find(([mode]) => mode === value)?.[0] ?? "auto";
  } catch {
    return "auto";
  }
}

export function useChainMode(): [ChainMode, (mode: ChainMode) => void] {
  const [mode, setMode] = useState(savedChainMode);

  function choose(value: ChainMode) {
    setMode(value);
    try {
      localStorage.setItem(KEY, value);
    } catch {
      // Sem armazenamento (aba anônima, por exemplo): vale só nesta visita.
    }
  }

  return [mode, choose];
}

// Perguntar para encadear nos próprios efeitos (GXP-146): desligado, como o Self Chain do
// Master Duel no Automático, a mesa não pergunta quando o último elo da corrente é seu.
const SELF_KEY = "gx-corrente-propria";

export function useSelfChain(): [boolean, (ask: boolean) => void] {
  const [ask, setAsk] = useState(() => {
    try {
      return localStorage.getItem(SELF_KEY) === "ask";
    } catch {
      return false;
    }
  });

  function choose(value: boolean) {
    setAsk(value);
    try {
      localStorage.setItem(SELF_KEY, value ? "ask" : "skip");
    } catch {
      // Sem armazenamento: vale só nesta visita.
    }
  }

  return [ask, choose];
}

// A ordem dos efeitos que ativam juntos (GXP-148): como no Master Duel, a engine decide; quem
// liga "Eu escolho" ordena na tela, como antes.
const ORDER_KEY = "gx-ordem-dos-efeitos";

export function useChooseOrder(): [boolean, (choose: boolean) => void] {
  const [choose, setChoose] = useState(() => {
    try {
      return localStorage.getItem(ORDER_KEY) === "choose";
    } catch {
      return false;
    }
  });

  function update(value: boolean) {
    setChoose(value);
    try {
      localStorage.setItem(ORDER_KEY, value ? "choose" : "auto");
    } catch {
      // Sem armazenamento: vale só nesta visita.
    }
  }

  return [choose, update];
}
