import type { Params, UIMatch } from "react-router";

type RouteHandle = { title?: string | ((params: Params) => string) };

let navigated = false;

export function markNavigation() {
  navigated = true;
}

export function pageTitle(title?: string) {
  return title ? `${title} · GX Project` : "GX Project";
}

export function routeTitle(matches: UIMatch[]) {
  const match = matches.at(-1);
  const title = (match?.handle as RouteHandle | undefined)?.title;
  return pageTitle(typeof title === "function" ? title(match?.params ?? {}) : title);
}

export function focusHeading() {
  if (!navigated) return;
  const heading = document.querySelector<HTMLElement>("main h1");
  if (!heading) return;
  heading.tabIndex = -1;
  heading.focus();
}
