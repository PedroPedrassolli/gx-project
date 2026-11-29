import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mockSession } from "./support.ts";

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const COUNTS = { new: 2, seen: 1, resolved: 0, discarded: 0 };

const FIRST = {
  id: 12,
  state: "new",
  reason: "card_rules",
  note: "O efeito não ativou",
  route: "/duelo/5",
  card: { id: 1, name: "Dark Magician" },
  user: { id: 3, nickname: "Jaden" },
  created_at: "2026-11-28T15:00:00Z",
};

const ROWS = [
  FIRST,
  {
    id: 11,
    state: "seen",
    reason: "screen",
    note: "",
    route: "/loja",
    card: null,
    user: null,
    created_at: "2026-11-27T15:00:00Z",
  },
];

const DETAIL = {
  ...FIRST,
  note: "<script>alert(1)</script>\nsegunda linha",
  admin_note: "",
  context: {
    screen: "Duelo · GX Project",
    route: "/duelo/5",
    app_version: "c9dfa3c",
    browser: "Chrome 131",
    os: "Android 14",
    viewport: "390x844",
    installed: false,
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
  user_agent: "Mozilla/5.0 (Linux; Android 14)",
  request_id: "req-10",
  updated_at: "2026-11-28T15:00:00Z",
  closed_at: null,
  match: { id: 5, team: 1 },
  history: [] as unknown[],
};

type Call = { method: string; url: string; body: unknown };

async function mockReports(page: Page) {
  const calls: Call[] = [];
  let detail = structuredClone(DETAIL);
  await page.route("**/api/admin/bug_reports**", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const body = request.method() === "GET" ? null : request.postDataJSON();
    calls.push({ method: request.method(), url: `${url.pathname}${url.search}`, body });
    if (url.pathname === "/api/admin/bug_reports") {
      return route.fulfill({ json: { data: ROWS, meta: { next: null, counts: COUNTS } } });
    }
    if (request.method() === "PATCH") {
      const change = {
        kind: "bug_report",
        before: { state: detail.state, admin_note: detail.admin_note },
        after: body,
        created_at: "2026-11-28T16:00:00Z",
        admin: "JadenYuki",
      };
      detail = { ...detail, ...body, history: [...detail.history, change] };
    }
    return route.fulfill({ json: { data: detail } });
  });
  return calls;
}

const lastList = (calls: Call[]) =>
  calls.filter((call) => call.url.startsWith("/api/admin/bug_reports?")).at(-1)?.url ?? "";

test.beforeEach(async ({ page }) => mockSession(page, { loggedIn: true, admin: true }));

test("a lista mostra os reports, filtra por estado, motivo, carta e data e passa no axe", async ({
  page,
}) => {
  const calls = await mockReports(page);
  await page.goto("/admin/reports");

  await expect(page.getByRole("heading", { level: 1, name: "Reports de problema" })).toBeVisible();
  await expect(
    page
      .getByRole("navigation", { name: "Admin" })
      .getByRole("link", { name: "Reports (2 novos)" }),
  ).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("link", { name: "Report nº 12" })).toBeVisible();
  await expect(page.getByText("Sem login")).toBeVisible();
  await expect(page.getByRole("option", { name: "Novo (2)" })).toBeAttached();
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(results.violations).toEqual([]);

  await page.getByLabel("Estado").selectOption("seen");
  await expect(page).toHaveURL(/estado=seen/);
  await expect.poll(() => lastList(calls)).toContain("state=seen");
  await page.getByLabel("Motivo").selectOption("screen");
  await expect.poll(() => lastList(calls)).toContain("reason=screen");
  await page.getByLabel("De", { exact: true }).fill("2026-11-27");
  await expect.poll(() => lastList(calls)).toContain("from=2026-11-27");
  await page.getByRole("button", { name: "Ver os reports de Dark Magician" }).click();
  await expect.poll(() => lastList(calls)).toContain("card_id=1");
  await page.getByRole("button", { name: "Ver de todas as cartas" }).click();
  await expect.poll(() => lastList(calls)).not.toContain("card_id");
});

test("o detalhe mostra o texto como texto, o que veio junto e o replay do lado de quem mandou", async ({
  page,
}) => {
  await mockReports(page);
  await page.goto("/admin/reports/12");

  await expect(page.getByRole("heading", { level: 1, name: "Report nº 12" })).toBeVisible();
  await expect(page.locator(".report-note")).toHaveText("<script>alert(1)</script>\nsegunda linha");
  await expect(page.locator("main script")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Jaden", exact: true })).toHaveAttribute(
    "href",
    "/admin/jogadores/3",
  );
  await expect(page.getByRole("link", { name: "Dark Magician" })).toHaveAttribute(
    "href",
    "/cartas?carta=1",
  );
  await expect(page.getByRole("link", { name: "Replay da partida 5" })).toHaveAttribute(
    "href",
    "/duelo/5/replay?lado=1",
  );
  const facts = page.locator(".report-facts");
  await expect(facts.getByText("c9dfa3c")).toBeVisible();
  await expect(facts.getByText("Android 14", { exact: true })).toBeVisible();
  await expect(page.getByText("POST /api/matches/5/responses: 409 Não é a sua vez.")).toBeVisible();
  await expect(page.getByText("TypeError: x is undefined")).toBeVisible();
  await expect(
    page.getByText("Partida 5, seq 7, turno 4, fase main1, pergunta select_chain."),
  ).toBeVisible();
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(results.violations).toEqual([]);
});

test("a triagem muda o estado e a nota, e o histórico mostra a mudança", async ({ page }) => {
  const calls = await mockReports(page);
  await page.goto("/admin/reports/12");

  await page.getByLabel("Estado").selectOption("resolved");
  await page.getByLabel("Nota interna").fill("Corrigido no #300");
  await page.getByRole("button", { name: "Salvar" }).click();

  await expect(page.getByRole("status").filter({ hasText: "Salvo." })).toBeVisible();
  expect(calls.find((call) => call.method === "PATCH")).toEqual({
    method: "PATCH",
    url: "/api/admin/bug_reports/12",
    body: { state: "resolved", admin_note: "Corrigido no #300" },
  });
  await expect(page.getByText("Novo → Resolvido, nota interna")).toBeVisible();
  await expect(page.getByText(/^Por JadenYuki, em/)).toBeVisible();
});

test('"Copiar como issue" copia o Markdown; se não der, mostra para copiar à mão', async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await mockReports(page);
  await page.goto("/admin/reports/12");

  await page.getByRole("button", { name: "Copiar como issue" }).click();
  await expect(page.getByText("Copiado. Cole no GitHub ou no Jira.")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("## Report nº 12: Carta com efeito ou regra errada");
  expect(copied).toContain("> <script>alert(1)</script>\n> segunda linha");
  expect(copied).toContain("/admin/reports/12)");

  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error("sem permissão"));
  });
  await page.getByRole("button", { name: "Copiar como issue" }).click();
  await expect(page.getByLabel("Não deu para copiar sozinho. Copie daqui:")).toHaveValue(copied);
});

test("o replay aberto pelo admin pede à API o lado de quem mandou", async ({ page }) => {
  const asked: string[] = [];
  await page.route("**/api/cards", (route) => route.fulfill({ json: { data: [] } }));
  await page.route("**/api/packs", (route) => route.fulfill({ json: { data: [] } }));
  await page.route("**/api/cards/details", (route) => route.fulfill({ json: { data: {} } }));
  await page.route("**/api/matches/5/replay**", (route) => {
    asked.push(new URL(route.request().url()).search);
    return route.fulfill({
      status: 404,
      json: { error: { status: 404, message: "Não encontrado." } },
    });
  });
  await page.goto("/duelo/5/replay?lado=1");

  await expect.poll(() => asked[0]).toBe("?turn=1&team=1");
});

test("no histórico, a triagem leva ao report", async ({ page }) => {
  await mockReports(page);
  await page.route("**/api/admin/actions**", (route) =>
    route.fulfill({
      json: {
        data: [
          {
            id: 40,
            kind: "bug_report",
            reason: "Report nº 12",
            before: { state: "new" },
            after: { state: "seen" },
            created_at: "2026-11-28T16:00:00Z",
            admin: "JadenYuki",
            user: null,
            user_id: null,
            bug_report_id: 12,
          },
        ],
        meta: { next: null },
      },
    }),
  );
  await page.goto("/admin/historico");

  await expect(page.getByText("Novo → Visto")).toBeVisible();
  await page.getByRole("link", { name: "report nº 12" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Report nº 12" })).toBeVisible();
});
