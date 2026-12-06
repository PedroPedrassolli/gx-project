export const EMOTES = [
  { key: "hello", text: "Olá!" },
  { key: "luck", text: "Boa sorte!" },
  { key: "nice", text: "Boa jogada!" },
  { key: "think", text: "Deixa eu pensar…" },
  { key: "oops", text: "Ops!" },
  { key: "gg", text: "Bom duelo!" },
];

export const EMOTE_MS = 6000;

export type EmotePlayer = { team: number; emote?: string; emote_at?: string };

export function withEmote<T extends { players: EmotePlayer[] }>(
  state: T,
  emote: Required<EmotePlayer>,
): T {
  const players = state.players.map((player) =>
    player.team === emote.team
      ? { ...player, emote: emote.emote, emote_at: emote.emote_at }
      : player,
  );
  return { ...state, players };
}

export function visibleEmotes(players: EmotePlayer[], now: number) {
  const shown = new Map<number, string>();
  for (const player of players) {
    const text = EMOTES.find((item) => item.key === player.emote)?.text;
    if (text && player.emote_at && now - Date.parse(player.emote_at) < EMOTE_MS) {
      shown.set(player.team, text);
    }
  }
  return shown;
}
