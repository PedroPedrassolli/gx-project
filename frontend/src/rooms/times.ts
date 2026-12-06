export const DECISION_SECONDS = [30, 60, 90, 180];
export const DUEL_MINUTES = [20, 40, 60, 90];

export function decisionText(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return [minutes ? `${minutes} min` : "", rest ? `${rest} s` : ""].filter(Boolean).join(" ");
}

export const decisionChip = (seconds: number | null) =>
  seconds === null ? "Resposta sem limite" : `${decisionText(seconds)} por resposta`;

export const duelChip = (minutes: number | null) =>
  minutes === null ? "Duelo sem limite" : `Duelo de ${minutes} min`;

export const fromSelect = (value: string) => (value === "" ? null : Number(value));

export const expiryText = (expiresAt: string, timeZone?: string) =>
  `Se ninguém mexer nela, a sala fecha sozinha em ${new Date(expiresAt).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  })}.`;
