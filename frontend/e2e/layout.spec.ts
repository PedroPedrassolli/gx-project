import { expect, test, type Page } from "@playwright/test";
import { mockSession } from "./support.ts";
import { expectLoaded, layoutProblems, WIDTHS } from "./layoutCheck.ts";
import { PAGES, STATES, mockApi } from "./layoutMocks.ts";
import { ERA_DATA, ERA_PAGES, ERA_STATES } from "./eraMocks.ts";
import { STARTER_STATES } from "./starterMocks.ts";
import { DM_DATA, DM_PAGES } from "./dmMocks.ts";

type Insets = { top: number; bottom: number; left: number; right: number };

function outsideSafeArea(page: Page, insets: Insets) {
  return page.evaluate(({ top, bottom, left, right }) => {
    const found: string[] = [];
    const fixed = (element: Element) =>
      [...Array(20)].reduce<Element | null>(
        (node) => (node && getComputedStyle(node).position !== "fixed" ? node.parentElement : node),
        element,
      ) !== null;
    const targets = "a[href], button, input, select, textarea, summary, h1, h2, p, img";
    const visibleBox = (element: Element) => {
      const box = element.getBoundingClientRect();
      for (let node = element.parentElement; node; node = node.parentElement) {
        const style = getComputedStyle(node);
        const clip = node.getBoundingClientRect();
        if (style.overflowX !== "visible") {
          const left = Math.max(box.left, clip.left);
          const right = Math.min(box.right, clip.right);
          box.x = left;
          box.width = Math.max(0, right - left);
        }
        if (style.overflowY !== "visible") {
          const top = Math.max(box.top, clip.top);
          const bottom = Math.min(box.bottom, clip.bottom);
          box.y = top;
          box.height = Math.max(0, bottom - top);
        }
      }
      return box;
    };
    for (const element of document.querySelectorAll(targets)) {
      const box = visibleBox(element);
      if (box.width < 2 || box.height < 2 || element.closest(".skip-link")) continue;
      const name = `${element.tagName.toLowerCase()} "${element.textContent?.trim().slice(0, 30)}"`;
      if (box.left < left - 1 || box.right > innerWidth - right + 1)
        found.push(`${name} embaixo do notch`);
      if (box.top + scrollY < top - 1) found.push(`${name} embaixo da barra de status`);
      if (fixed(element) && box.bottom > innerHeight - bottom + 1)
        found.push(`${name} embaixo da barra de gesto`);
    }
    const duel = document.querySelector(".duel-page")?.getBoundingClientRect();
    if (duel && duel.bottom > innerHeight - bottom + 1)
      found.push("mesa embaixo da barra de gesto");
    return found;
  }, insets);
}

const NOTCHED: [number, number, Insets][] = [
  [390, 844, { top: 47, bottom: 34, left: 0, right: 0 }],
  [844, 390, { top: 0, bottom: 21, left: 47, right: 47 }],
];

test("no iPhone com notch e barra de gesto, nada fica embaixo delas", async ({ page }) => {
  await mockSession(page, { loggedIn: true });
  const missing = await mockApi(page);
  const cdp = await page.context().newCDPSession(page);
  for (const [width, height, insets] of NOTCHED) {
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets });
    await page.setViewportSize({ width, height });
    for (const path of ["/", "/jogar", "/decks/7", "/duelo/5"]) {
      await page.goto(path);
      await expectLoaded(page, missing);
      const where = `${path} em ${width}x${height}`;
      expect(await layoutProblems(page), where).toEqual([]);
      expect(await outsideSafeArea(page, insets), where).toEqual([]);
    }
  }
});

function recordViolations(page: Page) {
  return page.addInitScript(() => {
    const seen: string[] = [];
    Object.assign(window, { violations: seen });
    document.addEventListener("securitypolicyviolation", (event) =>
      seen.push(`${event.effectiveDirective} ${event.blockedURI}`),
    );
  });
}

const violations = (page: Page) =>
  page.evaluate(() => (window as unknown as { violations: string[] }).violations);

for (const [path, name, account] of PAGES) {
  test(`${name} fica inteira em todas as larguras, sem violar a CSP`, async ({ page }) => {
    await mockSession(page, { loggedIn: account !== false, admin: account === "admin" });
    const missing = await mockApi(page);
    await recordViolations(page);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      await expectLoaded(page, missing);
      expect(await layoutProblems(page), `${name} em ${width}px`).toEqual([]);
      expect(await violations(page), `${name} em ${width}px`).toEqual([]);
    }
  });
}

for (const [title, pages, data, dm_era] of [
  ["as novas eras", ERA_PAGES, ERA_DATA, false],
  ["a era DM", DM_PAGES, DM_DATA, true],
] as const) {
  for (const [path, name] of pages) {
    test(`com ${title}, ${name} fica inteira em todas as larguras`, async ({ page }) => {
      await mockSession(page, { loggedIn: true, new_eras: true, dm_era });
      const missing = await mockApi(page, 0, data);
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(path);
        await expectLoaded(page, missing);
        expect(await layoutProblems(page), `${name} em ${width}px`).toEqual([]);
      }
    });
  }
}

for (const [path, name, account] of PAGES) {
  if (account !== true) continue;
  test(`com conta, ${name} não pula enquanto os dados chegam (CLS até 0,1)`, async ({ page }) => {
    await mockSession(page, { loggedIn: true });
    await mockApi(page, 400);
    await page.addInitScript(() => {
      const shifts = { total: 0 };
      Object.assign(window, { shifts });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as (PerformanceEntry & {
          value: number;
          hadRecentInput: boolean;
        })[]) {
          if (!entry.hadRecentInput) shifts.total += entry.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(300);
    const shift = await page.evaluate(
      () => (window as unknown as { shifts: { total: number } }).shifts.total,
    );
    expect(shift).toBeLessThanOrEqual(0.1);
  });
}

for (const state of [...STATES, ...ERA_STATES, ...STARTER_STATES]) {
  test(`${state.name}: nada sai da tela, corta ou fica um em cima do outro`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await mockSession(page, { loggedIn: true });
    const missing = await mockApi(page, 0, state.overrides);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: width < 768 ? 800 : 900 });
      await page.goto(state.path);
      await expectLoaded(page, missing);
      await state.open(page);
      expect(await layoutProblems(page), `${state.name} em ${width}px`).toEqual([]);
      const scrolled = await page
        .locator("dialog[open]")
        .evaluateAll((dialogs) => dialogs.map((dialog) => dialog.scrollTop).filter(Boolean));
      expect(scrolled, `${state.name} em ${width}px abre rolada`).toEqual([]);
    }
  });
}
