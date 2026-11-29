export const REASONS = [
  ["card_rules", "Carta com efeito ou regra errada"],
  ["card_text", "Texto ou tradução errada"],
  ["card_image", "Imagem da carta errada ou faltando"],
  ["screen", "Tela quebrada ou difícil de usar"],
  ["error", "Erro ou travou"],
  ["duel", "Algo estranho no duelo"],
  ["other", "Outro"],
] as const;

export type Reason = (typeof REASONS)[number][0];

export const reasonLabel = (reason: string) =>
  REASONS.find(([value]) => value === reason)?.[1] ?? reason;
