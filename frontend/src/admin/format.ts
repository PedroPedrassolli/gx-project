import { day, moment } from "../dates.ts";
import { reasonLabel } from "../report/reasons.ts";
import type { AdminAction, BugReportDetail, ReportState, VitalMetric } from "./api.ts";

export { LEDGER } from "../account/ledger.ts";

export const KINDS: Record<AdminAction["kind"], string> = {
  promote: "Virou admin",
  demote: "Deixou de ser admin",
  ban: "Banimento",
  unban: "Desbanimento",
  adjust_dp: "Ajuste de DP",
  end_match: "Duelo encerrado",
  setting: "Valor do jogo",
  bug_report: "Report",
};

export const STATES: Record<ReportState, string> = {
  new: "Novo",
  seen: "Visto",
  resolved: "Resolvido",
  discarded: "Descartado",
};

const stateLabel = (state: string | undefined) => STATES[state as ReportState] ?? state;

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
  if (action.kind === "bug_report") return reportChange(action.before, action.after);
  return null;
}

export function reportChange(before: Record<string, unknown>, after: Record<string, unknown>) {
  const parts: string[] = [];
  if ("state" in after)
    parts.push(`${stateLabel(String(before.state))} → ${stateLabel(String(after.state))}`);
  if ("admin_note" in after) parts.push("nota interna");
  return parts.join(", ");
}

const yesOrNo = (value: boolean | undefined) =>
  value === undefined ? undefined : value ? "sim" : "não";

export function issueMarkdown(report: BugReportDetail, appUrl: string, timeZone?: string) {
  const context = report.context;
  const duel = context.duel;
  const facts: [string, string | null | undefined][] = [
    ["Estado", stateLabel(report.state)],
    ["Enviado em", moment(report.created_at, timeZone)],
    ["Jogador", report.user?.nickname ?? "sem login"],
    ["Carta", report.card && `${report.card.name} (id ${report.card.id})`],
    ["Tela", context.route && `${context.screen ?? ""} (${context.route})`.trim()],
    ["Versão do app", context.app_version],
    ["Navegador", [context.browser, context.os, context.viewport].filter(Boolean).join(", ")],
    ["Instalado", yesOrNo(context.installed)],
    ["Tempo real", yesOrNo(context.realtime)],
    ["Partida", report.match && `${report.match.id}, lado ${report.match.team ?? "?"}`],
    [
      "Duelo",
      duel &&
        `seq ${duel.seq}, turno ${duel.turn}, fase ${duel.phase ?? "?"}, pergunta ${duel.prompt ?? "nenhuma"}`,
    ],
    ["Erro da tela", context.error?.message],
    ["Id do pedido do report", report.request_id],
  ];
  const lines = [
    `## Report nº ${report.id}: ${reasonLabel(report.reason)}`,
    "",
    ...(report.note || "(sem texto)").split("\n").map((line) => `> ${line}`),
    "",
    ...facts.filter(([, value]) => value).map(([label, value]) => `- ${label}: ${value}`),
  ];
  const failed = context.failed_requests ?? [];
  if (failed.length > 0) {
    lines.push("- Pedidos que falharam:");
    for (const item of failed) {
      const id = item.request_id ? ` (${item.request_id})` : "";
      lines.push(`  - ${item.method} ${item.path}: ${item.status} ${item.message}${id}`);
    }
  }
  const errors = context.console_errors ?? [];
  if (errors.length > 0)
    lines.push("- Erros do console:", ...errors.map((item) => `  - ${item.message}`));
  lines.push("", `[Abrir no admin](${appUrl}/admin/reports/${report.id})`);
  return lines.join("\n");
}

export const VITALS: [VitalMetric, string][] = [
  ["lcp", "LCP: o maior pedaço da tela aparece"],
  ["inp", "INP: a tela responde ao toque"],
  ["cls", "CLS: a tela pula"],
  ["fcp", "FCP: o primeiro conteúdo aparece"],
  ["ttfb", "TTFB: o servidor começa a responder"],
];

const VITAL_GOALS: Record<VitalMetric, [number, number]> = {
  lcp: [2500, 4000],
  inp: [200, 500],
  cls: [0.1, 0.25],
  fcp: [1800, 3000],
  ttfb: [800, 1800],
};

export function vitalValue(metric: VitalMetric, value: number) {
  if (metric === "cls") return value.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
  const ms = Math.round(value);
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} s`;
}

export function vitalRating(metric: VitalMetric, value: number) {
  const [good, poor] = VITAL_GOALS[metric];
  if (value <= good) return "bom";
  return value <= poor ? "precisa melhorar" : "ruim";
}
