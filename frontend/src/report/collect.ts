import { savedCardLanguage } from "../catalog/language.ts";
import { savedChainMode } from "../duel/chainSetting.ts";
import { savedMotion } from "../duel/motion.ts";
import { buildContext, noteConsoleError, type CrashInfo } from "./journal.ts";

export function currentContext(crash?: CrashInfo) {
  return buildContext(
    {
      route: location.pathname,
      screen: document.title,
      appVersion: import.meta.env.VITE_APP_VERSION,
      userAgent: navigator.userAgent,
      viewport: `${innerWidth}x${innerHeight}`,
      installed: matchMedia("(display-mode: standalone)").matches,
      language: savedCardLanguage(),
      animations: savedMotion(),
      chainMode: savedChainMode(),
    },
    crash,
  );
}

const describeReason = (reason: unknown) =>
  reason instanceof Error ? `${reason.name}: ${reason.message}` : String(reason);

export function recordPageErrors() {
  addEventListener("error", (event) =>
    noteConsoleError(event.message || describeReason(event.error)),
  );
  addEventListener("unhandledrejection", (event) => noteConsoleError(describeReason(event.reason)));
}
