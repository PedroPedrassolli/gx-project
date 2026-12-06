import { test } from "node:test";
import assert from "node:assert/strict";
import type { AdminAction, BugReportDetail } from "./api.ts";
import { day } from "../dates.ts";
import { banText, chances, change, issueMarkdown, vitalRating, vitalValue } from "./format.ts";

const action = (kind: AdminAction["kind"], fields: Partial<AdminAction> = {}): AdminAction => ({
  id: 1,
  kind,
  reason: "Teste",
  before: {},
  after: {},
  created_at: "2026-11-28T15:00:00Z",
  admin: "Crowler",
  ...fields,
});

test("o ajuste de DP mostra quanto mudou e o saldo antes e depois", () => {
  assert.equal(
    change(action("adjust_dp", { before: { dp: 1200 }, after: { dp: 900 } })),
    "-300 DP (1.200 → 900)",
  );
  assert.equal(
    change(action("adjust_dp", { before: { dp: 0 }, after: { dp: 50 } })),
    "+50 DP (0 → 50)",
  );
});

test("o banimento diz até quando, ou que é sem prazo", () => {
  const zone = "America/Sao_Paulo";
  assert.equal(
    change(action("ban", { after: { banned_until: "2026-12-31T02:59:59Z" } }), zone),
    "Banido até 30/12/2026",
  );
  assert.equal(banText(null), "Banido sem prazo");
  assert.equal(day("2026-11-28T15:00:00Z", zone), "28/11/2026");
});

test("o duelo encerrado diz a partida; desbanir e mudar o papel não têm detalhe", () => {
  assert.equal(change(action("end_match", { match_id: 77 })), "Partida 77");
  assert.equal(change(action("unban")), null);
  assert.equal(change(action("promote")), null);
});

test("os pesos viram a chance de cada carta e a da última carta do pacote", () => {
  const result = chances({ common: 75, rare: 18, super_rare: 5, ultra_rare: 2 });

  assert.equal(result.total, 100);
  assert.deepEqual(result.card, ["Comum 75%", "Rara 18%", "Super rara 5%", "Ultra rara 2%"]);
  assert.deepEqual(result.last, ["Rara 72%", "Super rara 20%", "Ultra rara 8%"]);
  assert.deepEqual(chances({ common: 100, rare: 0, super_rare: 0, ultra_rare: 0 }).last, [
    "Rara 0%",
    "Super rara 0%",
    "Ultra rara 0%",
  ]);
});

test("a mudança de um valor do jogo diz qual foi", () => {
  assert.equal(change(action("setting", { after: { rarity_weights: {} } })), "Pesos de raridade");
});

test("a triagem do report sai como a mudança de estado e a nota", () => {
  assert.deepEqual(
    [
      change(action("bug_report", { before: { state: "new" }, after: { state: "seen" } })),
      change(
        action("bug_report", {
          before: { state: "seen", admin_note: "" },
          after: { state: "resolved", admin_note: "Corrigido" },
        }),
      ),
      change(action("bug_report", { before: { admin_note: "" }, after: { admin_note: "x" } })),
    ],
    ["Novo → Visto", "Visto → Resolvido, nota interna", "nota interna"],
  );
});

const REPORT: BugReportDetail = {
  id: 12,
  state: "new",
  reason: "card_rules",
  note: "O efeito não ativou\nno meu turno",
  route: "/duelo/5",
  card: { id: 1, name: "Dark Magician" },
  user: { id: 3, nickname: "Jaden" },
  created_at: "2026-11-28T15:00:00Z",
  admin_note: "",
  context: {
    screen: "Duelo · GX Project",
    route: "/duelo/5",
    app_version: "c9dfa3c",
    browser: "Chrome 131",
    os: "Android 14",
    viewport: "390x844",
    installed: true,
    realtime: false,
    failed_requests: [
      {
        method: "POST",
        path: "/api/matches/5/responses",
        status: 409,
        message: "Não é a sua vez.",
        request_id: "req-9",
        at: "2026-11-28T14:59:00Z",
      },
    ],
    console_errors: [{ message: "TypeError: x is undefined", at: "2026-11-28T14:59:30Z" }],
    duel: { match_id: 5, seq: 7, turn: 4, phase: "main1", prompt: "select_chain", events: [] },
  },
  user_agent: "Mozilla/5.0",
  request_id: "req-10",
  updated_at: "2026-11-28T15:00:00Z",
  closed_at: null,
  match: { id: 5, team: 1 },
  history: [],
};

test('"Copiar como issue" monta o Markdown com o texto citado e o que veio junto', () => {
  assert.equal(
    issueMarkdown(REPORT, "https://gx.example", "America/Sao_Paulo"),
    [
      "## Report nº 12: Carta com efeito ou regra errada",
      "",
      "> O efeito não ativou",
      "> no meu turno",
      "",
      "- Estado: Novo",
      "- Enviado em: 28/11/2026, 12:00",
      "- Jogador: Jaden",
      "- Carta: Dark Magician (id 1)",
      "- Tela: Duelo · GX Project (/duelo/5)",
      "- Versão do app: c9dfa3c",
      "- Navegador: Chrome 131, Android 14, 390x844",
      "- Instalado: sim",
      "- Tempo real: não",
      "- Partida: 5, lado 1",
      "- Duelo: seq 7, turno 4, fase main1, pergunta select_chain",
      "- Id do pedido do report: req-10",
      "- Pedidos que falharam:",
      "  - POST /api/matches/5/responses: 409 Não é a sua vez. (req-9)",
      "- Erros do console:",
      "  - TypeError: x is undefined",
      "",
      "[Abrir no admin](https://gx.example/admin/reports/12)",
    ].join("\n"),
  );
});

test("report sem login, sem texto e sem contexto vira uma issue curta", () => {
  const bare = {
    ...REPORT,
    note: "",
    user: null,
    card: null,
    match: null,
    request_id: "",
    context: {},
  };
  assert.equal(
    issueMarkdown(bare, "https://gx.example", "America/Sao_Paulo"),
    [
      "## Report nº 12: Carta com efeito ou regra errada",
      "",
      "> (sem texto)",
      "",
      "- Estado: Novo",
      "- Enviado em: 28/11/2026, 12:00",
      "- Jogador: sem login",
      "",
      "[Abrir no admin](https://gx.example/admin/reports/12)",
    ].join("\n"),
  );
});

test("as medidas aparecem em ms abaixo de 1 s, em segundos acima, e o CLS sem unidade", () => {
  assert.deepEqual(
    [
      vitalValue("inp", 96.4),
      vitalValue("lcp", 2310),
      vitalValue("ttfb", 999.6),
      vitalValue("cls", 0.0123),
    ],
    ["96 ms", "2,3 s", "1 s", "0,012"],
  );
});

test("a nota segue as metas do Web Vitals: o limite do bom ainda é bom", () => {
  assert.deepEqual(
    [
      vitalRating("lcp", 2500),
      vitalRating("lcp", 2501),
      vitalRating("inp", 500),
      vitalRating("cls", 0.26),
    ],
    ["bom", "precisa melhorar", "precisa melhorar", "ruim"],
  );
});
