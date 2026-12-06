import { onCLS, onFCP, onINP, onLCP, onTTFB, type Metric } from "web-vitals";

type RouteMatch = { route: { path?: string } };

export function routePattern(matches: RouteMatch[]) {
  const parts = matches
    .map((match) => match.route.path ?? "")
    .filter((path) => path && path !== "/");
  return `/${parts.join("/")}`;
}

function deviceKind() {
  return matchMedia("(pointer: coarse)").matches ? "mobile" : "desktop";
}

export function watchVitals(matches: RouteMatch[]) {
  if (navigator.webdriver) return;
  const route = routePattern(matches);
  const device = deviceKind();
  const metrics: Record<string, number> = {};
  let sent = false;
  document.addEventListener("visibilitychange", () => {
    if (sent || document.visibilityState !== "hidden" || Object.keys(metrics).length === 0) return;
    sent = true;
    const body = new Blob([JSON.stringify({ route, device, metrics })], {
      type: "application/json",
    });
    navigator.sendBeacon("/api/vitals", body);
  });
  const keep = (metric: Metric) => {
    metrics[metric.name] = metric.value;
  };
  for (const watch of [onCLS, onFCP, onINP, onLCP, onTTFB]) watch(keep);
}
