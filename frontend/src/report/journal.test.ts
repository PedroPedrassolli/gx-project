import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import {
  buildContext,
  CONTEXT_LIMIT,
  cleanPath,
  describeAgent,
  forgetJournal,
  hideTokens,
  KEPT,
  noteCatalogVersion,
  noteConsoleError,
  noteDuel,
  noteFailedRequest,
  noteRealtime,
  type Environment,
} from "./journal.ts";

const CHROME_ANDROID =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const SAFARI_IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const FIREFOX_WINDOWS =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0";
const EDGE_MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0";

const environment: Environment = {
  route: "/nova-senha?token=abc123",
  screen: "Nova senha · GX Project",
  appVersion: "c9dfa3c",
  userAgent: CHROME_ANDROID,
  viewport: "390x844",
  installed: false,
  language: "pt",
  animations: "fast",
  chainMode: "auto",
};

const NOW = new Date("2026-11-29T12:00:00Z");

beforeEach(forgetJournal);

test("a rota perde a query, o fragmento e o código da sala", () => {
  assert.deepEqual(
    ["/nova-senha?token=abc#topo", "/salas/ABC234", "/api/rooms/XYZ789/join?x=1", "/cartas"].map(
      cleanPath,
    ),
    ["/nova-senha", "/salas/:code", "/api/rooms/:code/join", "/cartas"],
  );
});

test("o valor do token some de qualquer texto", () => {
  assert.equal(
    hideTokens("Falhou /verificar-email?token=s3cr3t%2B&x=1 (TOKEN=zz)"),
    "Falhou /verificar-email?token=[apagado]&x=1 (token=[apagado])",
  );
});

test("navegador e sistema saem do user agent, sem a versão completa", () => {
  assert.deepEqual(
    [CHROME_ANDROID, SAFARI_IPHONE, FIREFOX_WINDOWS, EDGE_MAC, "curl/8"].map(describeAgent),
    [
      { browser: "Chrome 131", os: "Android 14" },
      { browser: "Safari 18", os: "iOS 18" },
      { browser: "Firefox 133", os: "Windows" },
      { browser: "Edge 131", os: "macOS" },
      { browser: "outro", os: "outro" },
    ],
  );
});

test("o contexto junta a tela, as escolhas, o tempo real, o catálogo e o duelo", () => {
  noteRealtime(true);
  noteCatalogVersion("v42");
  noteCatalogVersion(undefined);
  noteDuel({ match_id: 5, seq: 3, turn: 2, phase: "main1", prompt: "select_idlecmd", events: [] });

  assert.deepEqual(buildContext(environment), {
    screen: "Nova senha · GX Project",
    route: "/nova-senha",
    app_version: "c9dfa3c",
    browser: "Chrome 131",
    os: "Android 14",
    viewport: "390x844",
    installed: false,
    language: "pt",
    animations: "fast",
    chain_mode: "auto",
    realtime: true,
    catalog_version: "v42",
    failed_requests: [],
    console_errors: [],
    duel: { match_id: 5, seq: 3, turn: 2, phase: "main1", prompt: "select_idlecmd", events: [] },
    error: undefined,
  });
});

test("guarda só os 10 últimos pedidos que falharam e erros, sem token", () => {
  for (let index = 1; index <= KEPT + 2; index++) {
    noteFailedRequest(
      {
        method: "POST",
        path: `/api/rooms/ABC${index}/join?token=x`,
        status: 503,
        message: "Desligado.",
        request_id: `req-${index}`,
      },
      NOW,
    );
    noteConsoleError(`erro ${index} em /verificar-email?token=segredo`, NOW);
  }

  const context = buildContext(environment, { message: "Quebrou", stack: "em token=abc" });
  assert.equal(context.failed_requests.length, KEPT);
  assert.deepEqual(context.failed_requests[0], {
    method: "POST",
    path: "/api/rooms/:code/join",
    status: 503,
    message: "Desligado.",
    request_id: "req-3",
    at: "2026-11-29T12:00:00.000Z",
  });
  assert.deepEqual(
    [context.console_errors.length, context.console_errors[0]?.message],
    [KEPT, "erro 3 em /verificar-email?token=[apagado]"],
  );
  assert.deepEqual(context.error, { message: "Quebrou", stack: "em token=[apagado]" });
});

test("o contexto nunca passa de 16 KB: tira os erros mais velhos, depois os pedidos e o duelo", () => {
  const long = "x".repeat(499);
  for (let index = 0; index < KEPT; index++) {
    noteConsoleError(`${index}${long}`, NOW);
    noteFailedRequest(
      { method: "GET", path: "/api/shop", status: 500, message: long, request_id: long },
      NOW,
    );
  }
  noteDuel({ match_id: 5, seq: 3, turn: 2, events: Array(60).fill(long) });

  const size = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length;
  const crowded = buildContext(environment);
  assert.ok(size(crowded) <= CONTEXT_LIMIT);
  assert.ok(crowded.console_errors.length < KEPT);

  const crash = { message: "€".repeat(600), stack: "€".repeat(5000) };
  const widest = "€".repeat(900);
  const crashed = buildContext(
    { ...environment, screen: widest, route: `/${widest}`, language: widest, appVersion: widest },
    crash,
  );
  assert.ok(size(crashed) <= CONTEXT_LIMIT);
  assert.deepEqual(
    [
      crashed.duel,
      crashed.failed_requests.length,
      crashed.error?.stack?.length,
      crashed.error?.message.length,
      crashed.screen.length,
      crashed.language?.length,
    ],
    [undefined, 0, 4000, 500, 200, 40],
  );
});
