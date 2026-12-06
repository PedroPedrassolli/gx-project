import type { Prompt } from "./api.ts";

type CommandCard = {
  code: number;
  controller: number;
  location: number;
  sequence: number;
  text?: string | null;
};

export type Command = {
  verb: string;
  prefix: string;
  command: string;
  index: number;
  card: CommandCard;
};

type Group = [string, string, string, string];

const IDLE: Group[] = [
  ["summonable", "summon", "Invocar", "Invocar"],
  ["spsummonable", "spsummon", "Invocar por Invocação-Especial", "Invocar por Invocação-Especial"],
  ["repositionable", "reposition", "Mudar a posição", "Mudar a posição de"],
  ["msetable", "mset", "Baixar", "Baixar"],
  ["ssetable", "sset", "Baixar", "Baixar"],
  ["activatable", "activate", "Ativar", "Ativar"],
];

const BATTLE: Group[] = [
  ["attackable", "attack", "Atacar", "Atacar com"],
  ["activatable", "activate", "Ativar", "Ativar"],
];

export const isCommandPrompt = (prompt?: Prompt) =>
  prompt?.type === "select_idlecmd" || prompt?.type === "select_battlecmd";

const placeKey = (card: Pick<CommandCard, "controller" | "location" | "sequence">) =>
  `${card.controller}-${card.location}-${card.sequence}`;

export function commands(prompt?: Prompt): Command[] {
  if (!isCommandPrompt(prompt)) return [];
  const groups = prompt?.type === "select_idlecmd" ? IDLE : BATTLE;
  return groups.flatMap(([key, command, verb, prefix]) => {
    const cards = (prompt?.[key] as CommandCard[] | undefined) ?? [];
    return cards.map((card, index) => ({ verb, prefix, command, index, card }));
  });
}

export function commandsByPlace(prompt?: Prompt): Map<string, Command[]> {
  const byPlace = new Map<string, Command[]>();
  for (const item of commands(prompt)) {
    const key = placeKey(item.card);
    byPlace.set(key, [...(byPlace.get(key) ?? []), item]);
  }
  return byPlace;
}

export function phaseCommands(prompt?: Prompt): { label: string; command: string }[] {
  if (prompt?.type === "select_idlecmd") {
    return [
      prompt.to_bp ? { label: "Ir para a Batalha", command: "battle" } : null,
      prompt.to_ep ? { label: "Encerrar o turno", command: "end" } : null,
    ].filter((item) => item !== null);
  }
  if (prompt?.type === "select_battlecmd") {
    return [
      prompt.to_m2 ? { label: "Ir para a Principal 2", command: "main2" } : null,
      prompt.to_ep ? { label: "Encerrar o turno", command: "end" } : null,
    ].filter((item) => item !== null);
  }
  return [];
}
