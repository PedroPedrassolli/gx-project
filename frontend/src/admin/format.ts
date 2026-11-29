import type { AdminAction } from "./api.ts";

export const LEDGER: Record<string, string> = {
  duel: "Duelo",
  pack: "Pacotes",
  level_up: "Subida de nível",
  admin: "Ajuste do admin",
};

export const KINDS: Record<AdminAction["kind"], string> = {
  promote: "Virou admin",
  demote: "Deixou de ser admin",
  ban: "Banimento",
  unban: "Desbanimento",
  adjust_dp: "Ajuste de DP",
  end_match: "Duelo encerrado",
  setting: "Valor do jogo",
};

export const SETTINGS: Record<string, string> = {
  rarity_weights: "Pesos de raridade",
  anti_farm: "Anti-farm",
  shop: "Loja",
  characters: "Duelos contra personagem",
  rooms: "Criação de salas",
  sign_up: "Cadastro",
};

export const RARITIES: Record<string, string> = {
  common: "Comum",
  rare: "Rara",
  super_rare: "Super rara",
  ultra_rare: "Ultra rara",
};

const percent = (part: number, whole: number) =>
  `${(whole ? (part * 100) / whole : 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

export function chances(weights: Record<string, number>) {
  const total = Object.values(weights).reduce((sum, weight) => sum + weight, 0);
  const rares = Object.entries(weights).filter(([rarity]) => rarity !== "common");
  const rareTotal = rares.reduce((sum, [, weight]) => sum + weight, 0);
  return {
    total,
    card: Object.entries(weights).map(
      ([rarity, weight]) => `${RARITIES[rarity]} ${percent(weight, total)}`,
    ),
    last: rares.map(([rarity, weight]) => `${RARITIES[rarity]} ${percent(weight, rareTotal)}`),
  };
}

const DAY: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric" };

export const day = (value: string, timeZone?: string) =>
  new Date(value).toLocaleDateString("pt-BR", { ...DAY, timeZone });

export const moment = (value: string, timeZone?: string) =>
  new Date(value).toLocaleString("pt-BR", { ...DAY, hour: "2-digit", minute: "2-digit", timeZone });

export const banText = (until: string | null, timeZone?: string) =>
  until ? `Banido até ${day(until, timeZone)}` : "Banido sem prazo";

export function change(action: AdminAction, timeZone?: string) {
  if (action.kind === "adjust_dp") {
    const before = Number(action.before.dp);
    const after = Number(action.after.dp);
    const delta = after - before;
    return `${delta > 0 ? "+" : ""}${delta.toLocaleString("pt-BR")} DP (${before.toLocaleString("pt-BR")} → ${after.toLocaleString("pt-BR")})`;
  }
  if (action.kind === "ban")
    return banText((action.after.banned_until as string | null) ?? null, timeZone);
  if (action.kind === "end_match" && action.match_id) return `Partida ${action.match_id}`;
  if (action.kind === "setting")
    return Object.keys(action.after)
      .map((key) => SETTINGS[key] ?? key)
      .join(", ");
  return null;
}
