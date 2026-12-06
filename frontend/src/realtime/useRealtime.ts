import { useEffect, useRef, useState } from "react";
import { BaseRealtime, FetchRequest, WebSocketTransport } from "ably/modular";
import type { TokenRequest } from "ably";
import { request } from "../api.ts";
import { noteRealtime } from "../report/journal.ts";

export type RealtimeMode = "connecting" | "live" | "polling";

export const POLL_MS = 2000;
const HIDDEN_CLOSE_MS = 2 * 60 * 1000;

const tokenRequest = async () =>
  (await request<{ data: TokenRequest }>("POST", "/api/realtime/token")).data;

export function useRealtime(
  userId: number | undefined,
  onEvent: (name: string, data: unknown) => void,
): RealtimeMode {
  const [mode, setMode] = useState<RealtimeMode>("connecting");
  useEffect(() => noteRealtime(mode === "connecting" ? undefined : mode === "live"), [mode]);
  useEffect(() => () => noteRealtime(undefined), []);
  const handler = useRef(onEvent);
  useEffect(() => {
    handler.current = onEvent;
  });

  useEffect(() => {
    if (userId === undefined) return;
    let client: BaseRealtime | undefined;
    let hiddenTimer: number | undefined;
    let stopped = false;

    tokenRequest().then(
      (first) => {
        if (stopped) return;
        let pending: TokenRequest | undefined = first;
        client = new BaseRealtime({
          authCallback: (_params, callback) => {
            const next = pending ? Promise.resolve(pending) : tokenRequest();
            pending = undefined;
            next.then(
              (value) => callback(null, value),
              (error: unknown) => callback(String(error), null),
            );
          },
          plugins: { WebSocketTransport, FetchRequest },
        });
        client.connection.on((change) => {
          if (change.current === "connected") setMode("live");
          else if (change.current !== "connecting") setMode("polling");
        });
        client.channels
          .get(`private:user:${userId}`)
          .subscribe((message) => handler.current(message.name ?? "", message.data));
      },
      () => {
        if (!stopped) setMode("polling");
      },
    );

    function onVisibility() {
      if (document.hidden) {
        hiddenTimer = window.setTimeout(() => client?.connection.close(), HIDDEN_CLOSE_MS);
      } else {
        window.clearTimeout(hiddenTimer);
        if (client?.connection.state === "closed") client.connection.connect();
      }
    }
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      stopped = true;
      window.clearTimeout(hiddenTimer);
      document.removeEventListener("visibilitychange", onVisibility);
      client?.close();
    };
  }, [userId]);

  return mode;
}
