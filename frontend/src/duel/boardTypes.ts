import { type ReactNode } from "react";
import { type CardSummary, type Language } from "../catalog/cards.ts";
import type { ChainLink, DuelEvent, HandCard, View } from "./api.ts";

export type Props = {
  view: View;
  names: string[];
  cards: Map<number, CardSummary>;
  language: Language;
  onCard: (code: number) => void;
  // No fim, a mesa fica como acabou, sem "vez de" nem fase marcada.
  finished?: boolean;
  // A última mudança de PV de cada time (animação), sem nada quando as animações estão
  // desligadas.
  lpChanges?: Map<number, DuelEvent>;
  // Onde estão as cartas que a pergunta da vez deixa usar (actionablePlaces): brilham.
  actionable?: Set<string>;
  // A frase que cada time mandou e ainda aparece (emotes).
  emotes?: Map<number, string>;
  // Tocar numa carta com a chave dela ("time-local-posição"): no duelo, a carta que brilha
  // abre as ações e as outras, o detalhe (GXP-99). Sem isso, toda carta abre o detalhe.
  onCardAt?: (place: string, code: number) => void;
  // O que vai na faixa das fases, embaixo da lista das fases (os botões da vez).
  center?: ReactNode;
  // A corrente aberta, que aparece por cima do meio da mesa.
  chain?: ChainLink[];
  // false: a faixa das fases não fica no meio da mesa, porque a página a põe na coluna da
  // direita (no computador, GXP-135) com o PhaseTrack.
  track?: boolean;
};

// Uma pilha aberta: o título e as cartas, de cima (a última que entrou) para baixo, cada uma
// com a chave dela (a posição na pilha é a da engine).
export type Pile = { title: string; cards: { card: HandCard; place: string }[] };
