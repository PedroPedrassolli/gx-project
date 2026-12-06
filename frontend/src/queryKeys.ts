export const queryKeys = {
  session: ["session"],
  profile: ["profile"],
  dpHistory: ["profile", "dp"],
  catalog: ["catalog"],
  packs: ["packs"],
  cardDetails: ["card-details"],
  card: (id: number) => ["card", id],
  pack: (pack: string) => ["pack", pack],
  collection: ["collection"],
  decks: ["decks"],
  deck: (id: number) => ["deck", id],
  characters: ["characters"],
  rooms: ["rooms"],
  room: (code: string) => ["room", code],
  match: (id: string) => ["match", id],
  answer: (id: string) => ["resposta", id],
  replays: (against: string) => ["matches", against],
  replay: (id: string, turn: number, side: string | null) => ["replay", id, turn, side],
  shop: ["shop"],
  converter: ["converter"],
  converterGroup: (amount: number) => ["converter-group", amount],
  challenges: ["challenges"],
  missions: ["missions"],
  admin: {
    users: (query: string) => ["admin", "users", query],
    user: (id: string) => ["admin", "user", id],
    actions: (filters: object) => ["admin", "actions", filters],
    settings: ["admin", "settings"],
    reports: ["admin", "bug_reports"],
    reportList: (filters: object) => ["admin", "bug_reports", filters],
    newReports: ["admin", "bug_reports", "new"],
    report: (id: string) => ["admin", "bug_report", id],
    vitals: (days: number, device: string) => ["admin", "vitals", days, device],
  },
};

const SAME_FOR_EVERYONE = new Set(["session", "catalog", "packs", "card-details", "card", "pack"]);

export const isPersonalQuery = (queryKey: readonly unknown[]) =>
  !SAME_FOR_EVERYONE.has(String(queryKey[0]));
