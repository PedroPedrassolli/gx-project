import { noteFailedRequest } from "./report/journal.ts";

export type Avatar = { key: string; image?: number };

export type User = {
  id: number;
  email: string;
  email_verified: boolean;
  nickname: string;
  age_group: "13-17" | "18+";
  role: string;
  level: number;
  dp: number;
  avatar?: Avatar | null;
};

export type Session = {
  user: User | null;
  csrf_token: string;
  duel?: { match_id: number; room_code: string | null } | null;
  room?: { code: string; owner: boolean; status: "waiting" | "dueling" } | null;
  maintenance?: Partial<Record<Switch, string>>;
};

export type Switch = "shop" | "characters" | "rooms" | "sign_up";

export class ApiError extends Error {
  status: number;
  fields: Record<string, string[]>;

  constructor(status: number, message: string, fields: Record<string, string[]> = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

export class NetworkError extends Error {
  constructor(cause: unknown) {
    const timedOut = cause instanceof Error && cause.name === "TimeoutError";
    super(
      timedOut
        ? "O servidor demorou para responder. Tente de novo."
        : "Sem conexão com o servidor. Confira a internet e tente de novo.",
      { cause },
    );
    this.name = "NetworkError";
  }
}

export const isConflict = (error: unknown) => error instanceof ApiError && error.status === 409;

const GENERIC_ERROR = "Algo deu errado. Tente de novo em instantes.";

const TIMEOUT_MS = 30_000;

let csrfToken: string | null = null;

export function forgetCsrfToken() {
  csrfToken = null;
}

export async function getSession(): Promise<Session> {
  const session = await request<Session>("GET", "/api/session");
  csrfToken = session.csrf_token;
  return session;
}

export async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  { retry = true, priority }: { retry?: boolean; priority?: RequestPriority } = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET") {
    if (!csrfToken) await getSession();
    headers["X-CSRF-Token"] = csrfToken ?? "";
  }

  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      priority,
    });
  } catch (error) {
    const message = error instanceof Error ? error.name : String(error);
    noteFailedRequest({ method, path, status: 0, message });
    throw new NetworkError(error);
  }

  if (response.status === 403 && method !== "GET" && retry) {
    forgetCsrfToken();
    return request<T>(method, path, body, { retry: false, priority });
  }

  const text = await response.text();
  const data = text ? parse(text) : undefined;
  if (!response.ok) {
    const error = data?.error;
    const message = error?.message ?? GENERIC_ERROR;
    const requestId = response.headers.get("X-Request-Id") ?? undefined;
    noteFailedRequest({ method, path, status: response.status, message, request_id: requestId });
    throw new ApiError(response.status, message, error?.fields ?? {});
  }
  return data as T;
}

function parse(text: string) {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
