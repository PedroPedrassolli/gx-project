export type FailedRequest = {
  method: string;
  path: string;
  status: number;
  message: string;
  request_id?: string;
  at: string;
};

export type ConsoleError = { message: string; at: string };

export type DuelInfo = {
  match_id: number;
  seq: number;
  turn: number;
  phase?: string;
  prompt?: string;
  events: string[];
};

export type CrashInfo = { message: string; stack?: string };

export type Environment = {
  route: string;
  screen: string;
  appVersion: string;
  userAgent: string;
  viewport: string;
  installed: boolean;
  language?: string;
  animations?: string;
  chainMode?: string;
};

export type ReportContext = {
  screen: string;
  route: string;
  app_version: string;
  browser: string;
  os: string;
  viewport: string;
  installed: boolean;
  language?: string;
  animations?: string;
  chain_mode?: string;
  realtime?: boolean;
  catalog_version?: string;
  failed_requests: FailedRequest[];
  console_errors: ConsoleError[];
  duel?: DuelInfo;
  error?: CrashInfo;
};

export const KEPT = 10;
export const CONTEXT_LIMIT = 16 * 1024;
const MESSAGE_LIMIT = 500;
const STACK_LIMIT = 4000;
const PLACE_LIMIT = 200;
const SETTING_LIMIT = 40;

const journal = {
  failedRequests: [] as FailedRequest[],
  consoleErrors: [] as ConsoleError[],
  duel: undefined as DuelInfo | undefined,
  realtime: undefined as boolean | undefined,
  catalogVersion: undefined as string | undefined,
};

export function cleanPath(path: string) {
  return (path.split(/[?#]/)[0] ?? "").replace(/^\/(api\/rooms|salas)\/[^/]+/, "/$1/:code");
}

export function hideTokens(text: string) {
  return text.replace(/token=[\w%+/=.~-]+/gi, "token=[apagado]");
}

const shorten = (text: string, limit = MESSAGE_LIMIT) => hideTokens(text).slice(0, limit);

function keepRecent<T>(list: T[], item: T) {
  list.push(item);
  if (list.length > KEPT) list.shift();
}

export function noteFailedRequest(request: Omit<FailedRequest, "at">, now: Date = new Date()) {
  keepRecent(journal.failedRequests, {
    ...request,
    path: cleanPath(request.path),
    message: shorten(request.message),
    at: now.toISOString(),
  });
}

export function noteConsoleError(message: string, now: Date = new Date()) {
  keepRecent(journal.consoleErrors, { message: shorten(message), at: now.toISOString() });
}

export function noteDuel(duel: DuelInfo | undefined) {
  journal.duel = duel;
}

export function noteRealtime(live: boolean | undefined) {
  journal.realtime = live;
}

export function noteCatalogVersion(version: string | undefined) {
  if (version) journal.catalogVersion = version;
}

export function forgetJournal() {
  journal.failedRequests = [];
  journal.consoleErrors = [];
  journal.duel = undefined;
  journal.realtime = undefined;
  journal.catalogVersion = undefined;
}

const BROWSERS: [RegExp, string][] = [
  [/Edg\/(\d+)/, "Edge"],
  [/OPR\/(\d+)/, "Opera"],
  [/SamsungBrowser\/(\d+)/, "Samsung Internet"],
  [/Firefox\/(\d+)/, "Firefox"],
  [/Chrome\/(\d+)/, "Chrome"],
  [/Version\/(\d+)[\d.]* (?:Mobile\/\S+ )?Safari/, "Safari"],
];

const SYSTEMS: [RegExp, string][] = [
  [/Android (\d+)/, "Android"],
  [/(?:iPhone|iPad|iPod).* OS (\d+)/, "iOS"],
  [/Windows NT/, "Windows"],
  [/CrOS/, "ChromeOS"],
  [/Mac OS X/, "macOS"],
  [/Linux/, "Linux"],
];

function firstMatch(userAgent: string, patterns: [RegExp, string][]) {
  for (const [pattern, name] of patterns) {
    const found = userAgent.match(pattern);
    if (found) return found[1] ? `${name} ${found[1]}` : name;
  }
  return "outro";
}

export function describeAgent(userAgent: string) {
  return { browser: firstMatch(userAgent, BROWSERS), os: firstMatch(userAgent, SYSTEMS) };
}

const byteSize = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length;

const setting = (value: string | undefined) => value?.slice(0, SETTING_LIMIT);

export function buildContext(environment: Environment, crash?: CrashInfo): ReportContext {
  const context: ReportContext = {
    screen: shorten(environment.screen, PLACE_LIMIT),
    route: cleanPath(environment.route).slice(0, PLACE_LIMIT),
    app_version: environment.appVersion.slice(0, SETTING_LIMIT),
    ...describeAgent(environment.userAgent),
    viewport: environment.viewport.slice(0, SETTING_LIMIT),
    installed: environment.installed,
    language: setting(environment.language),
    animations: setting(environment.animations),
    chain_mode: setting(environment.chainMode),
    realtime: journal.realtime,
    catalog_version: journal.catalogVersion,
    failed_requests: [...journal.failedRequests],
    console_errors: [...journal.consoleErrors],
    duel: journal.duel,
    error: crash && {
      message: shorten(crash.message),
      stack: crash.stack && shorten(crash.stack, STACK_LIMIT),
    },
  };
  while (byteSize(context) > CONTEXT_LIMIT && context.console_errors.length > 0)
    context.console_errors.shift();
  while (byteSize(context) > CONTEXT_LIMIT && context.failed_requests.length > 0)
    context.failed_requests.shift();
  if (byteSize(context) > CONTEXT_LIMIT) context.duel = undefined;
  return context;
}
