import { expect, type Page } from "@playwright/test";

export const WIDTHS = [320, 360, 390, 412, 768, 1024, 1280, 1440];

export function pageProblems(page: Page) {
  return page.evaluate(() => {
    const found: string[] = [];
    const root = document.documentElement;
    if (root.scrollWidth > root.clientWidth) found.push("página mais larga que a tela");
    for (const element of document.querySelectorAll<HTMLElement>("*")) {
      const style = getComputedStyle(element);
      const tall =
        style.position === "sticky" && element.getBoundingClientRect().height > innerHeight;
      if (tall && !["auto", "scroll"].includes(style.overflowY))
        found.push(`painel parado mais alto que a tela: ${element.className}`);
    }
    for (const dialog of document.querySelectorAll("dialog:not([open])")) {
      if (getComputedStyle(dialog).display !== "none")
        found.push(`diálogo fechado aparecendo: ${dialog.className}`);
    }
    const rows = new Set(
      [...document.querySelectorAll(".mainnav a")].map((link) =>
        Math.round(link.getBoundingClientRect().top),
      ),
    );
    if (rows.size > 1) found.push("menu do topo em mais de uma linha");
    const chips = [...document.querySelectorAll(".filter-chips .choice")].map((chip) =>
      chip.getBoundingClientRect(),
    );
    if (chips.some((chip) => chips.some((row) => row.top > chip.top && row.top - chip.bottom < 4)))
      found.push("filtros de uma linha colados nos da outra");
    const brand = document.querySelector(".topbar .brand")?.getBoundingClientRect();
    const account = document.querySelector(".topbar .account")?.getBoundingClientRect();
    if (brand && account && Math.abs(brand.top - account.top) < 8 && brand.right > account.left)
      found.push("marca e conta se sobrepõem");
    return found;
  });
}

export function reportButtonProblems(page: Page) {
  return page.evaluate(() => {
    const found: string[] = [];
    const report = document.querySelector(".report-button")?.getBoundingClientRect();
    if (!report) return found;
    const middle = [report.left + report.width / 2, report.top + report.height / 2] as const;
    if (!document.elementFromPoint(...middle)?.closest(".report-button")) return found;
    scrollTo(0, document.documentElement.scrollHeight);
    const targets = "a[href], button, input, select, textarea, summary, img, [tabindex='0']";
    const hiddenByScroll = (element: Element) => {
      for (let box = element.parentElement; box; box = box.parentElement) {
        const scrolls = getComputedStyle(box).overflowY !== "visible";
        if (scrolls && box.getBoundingClientRect().bottom <= report.top) return true;
      }
      return false;
    };
    for (const element of document.querySelectorAll(targets)) {
      if (
        element.closest(".report-button") ||
        element.closest("dialog")?.matches(":modal") ||
        element.closest("[aria-hidden='true']")
      )
        continue;
      const box = element.getBoundingClientRect();
      const covered =
        box.width > 0 &&
        box.left < report.right &&
        box.right > report.left &&
        box.top < report.bottom &&
        box.bottom > report.top;
      if (covered && !hiddenByScroll(element))
        found.push(`botão de report em cima de: ${element.outerHTML.slice(0, 60)}`);
    }
    const footer = document.querySelector(".site-footer")?.getBoundingClientRect();
    if (footer && footer.bottom > report.top) found.push("rodapé embaixo do botão de report");
    scrollTo(0, 0);
    return found;
  });
}

export function spinnerProblems(page: Page) {
  return page.evaluate(() => {
    const found: string[] = [];
    for (const spinner of document.querySelectorAll(".spinner")) {
      const inner = spinner.getBoundingClientRect();
      const button = spinner.closest("button");
      const outer = button?.getBoundingClientRect();
      if (!outer || inner.width === 0) continue;
      if (
        inner.left < outer.left ||
        inner.right > outer.right ||
        inner.top < outer.top ||
        inner.bottom > outer.bottom
      )
        found.push(`giro fora do botão: ${button?.textContent}`);
    }
    return found;
  });
}

export function boxProblems(page: Page) {
  return page.evaluate(() => {
    const found = new Set<string>();
    const width = document.documentElement.clientWidth;
    const modals = [...document.querySelectorAll("dialog")].filter((dialog) =>
      dialog.matches(":modal"),
    );
    const scope: Element = modals.at(-1) ?? document.body;
    const controls = "a[href], button, input, select, textarea, summary";

    const name = (element: Element) => {
      const text = (element.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 30);
      const classes = typeof element.className === "string" ? element.className.trim() : "";
      const kind = classes ? `${element.tagName.toLowerCase()}.${classes.split(/\s+/)[0]}` : "";
      return `${kind || element.tagName.toLowerCase()} "${text}"`;
    };
    const shown = (element: Element) =>
      element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    const tiny = (box: DOMRect) => box.width < 2 || box.height < 2;
    const hiddenOnPurpose = (element: Element) =>
      upTo(element, null).some((node) => {
        const style = getComputedStyle(node);
        return style.clipPath === "inset(50%)" || style.clip === "rect(0px, 0px, 0px, 0px)";
      });
    const scrollsSideways = (element: Element) =>
      ["auto", "scroll"].includes(getComputedStyle(element).overflowX) &&
      element.scrollWidth > element.clientWidth;
    const clipsContent = (element: Element) => {
      const style = getComputedStyle(element);
      return style.overflowX !== "visible" || style.overflowY !== "visible";
    };
    const upTo = (element: Element, until: Element | null) => {
      const nodes: Element[] = [];
      for (let node: Element | null = element; node && node !== until; node = node.parentElement)
        nodes.push(node);
      return nodes;
    };
    const placedOnTop = (element: Element, until: Element | null) =>
      upTo(element, until).some((node) => {
        const style = getComputedStyle(node);
        const pulledBack = [style.marginLeft, style.marginRight, style.marginTop].some(
          (margin) => parseFloat(margin) < 0,
        );
        return ["absolute", "fixed", "sticky"].includes(style.position) || pulledBack;
      });
    const textLines = (element: Element) => {
      const range = document.createRange();
      const lines: DOMRect[] = [];
      for (const node of element.childNodes) {
        if (node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) continue;
        range.selectNodeContents(node);
        lines.push(...[...range.getClientRects()].filter((line) => !tiny(line)));
      }
      return lines;
    };
    const union = (boxes: DOMRect[]) => {
      const left = Math.min(...boxes.map((box) => box.left));
      const top = Math.min(...boxes.map((box) => box.top));
      const right = Math.max(...boxes.map((box) => box.right));
      const bottom = Math.max(...boxes.map((box) => box.bottom));
      return new DOMRect(left, top, right - left, bottom - top);
    };
    const visiblePart = (from: Element | null, box: DOMRect) => {
      let { left, top, right, bottom } = box;
      for (let node = from; node && node !== document.body; node = node.parentElement) {
        if (!clipsContent(node)) continue;
        const clip = node.getBoundingClientRect();
        left = Math.max(left, clip.left);
        right = Math.min(right, clip.right);
        top = Math.max(top, clip.top);
        bottom = Math.min(bottom, clip.bottom);
      }
      return new DOMRect(left, top, Math.max(0, right - left), Math.max(0, bottom - top));
    };
    const overlaps = (a: DOMRect, b: DOMRect) =>
      Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2;

    if (scope !== document.body) {
      const box = scope.getBoundingClientRect();
      if (box.left < -1 || box.right > width + 1)
        found.add(`janela mais larga que a tela: ${name(scope)}`);
      if (box.top < -1 || box.bottom > innerHeight + 1)
        found.add(`janela mais alta que a tela: ${name(scope)}`);
      if (scope.scrollWidth > scope.clientWidth + 1 && scrollsSideways(scope))
        found.add(`janela rola para o lado: ${name(scope)}`);
    }

    const items: { element: Element; boxes: DOMRect[] }[] = [];
    for (const element of scope.querySelectorAll("*")) {
      if (!shown(element) || tiny(element.getBoundingClientRect())) continue;
      if (hiddenOnPurpose(element)) continue;
      const lines = textLines(element);
      const isControl = element.matches(controls);
      if (lines.length === 0 && !isControl) continue;
      const box = lines.length > 0 ? union(lines) : element.getBoundingClientRect();
      const sideways = upTo(element, null).slice(1).some(scrollsSideways);
      const onScreen = visiblePart(element, box);
      const offScreen = onScreen.width > 0 && (onScreen.left < -1 || onScreen.right > width + 1);
      if (!sideways && offScreen) found.add(`fora da tela: ${name(element)}`);

      const decorative = element.closest("[aria-hidden='true']") !== null;
      if (lines.length > 0) {
        const style = getComputedStyle(element);
        const ellipsis = style.textOverflow === "ellipsis" || style.webkitLineClamp !== "none";
        const cut = element.scrollWidth > element.clientWidth + 1 && clipsContent(element);
        if (cut && !ellipsis) found.add(`texto cortado: ${name(element)}`);
        const visible = visiblePart(element.parentElement, box);
        const lost = visible.height < 1 ? 0 : box.width - visible.width;
        if (!ellipsis && !sideways && !decorative && lost > 2)
          found.add(`texto cortado pela caixa de fora: ${name(element)}`);
        const control = element.closest(controls);
        if (control && control !== element && !placedOnTop(element, control)) {
          const outer = control.getBoundingClientRect();
          const shownText = visiblePart(element, box);
          const outside = shownText.left < outer.left - 1 || shownText.right > outer.right + 1;
          if (shownText.width > 0 && outside) found.add(`texto sai do botão: ${name(control)}`);
        }
      }
      if (decorative) continue;
      if (lines.length > 0)
        items.push({ element, boxes: lines.map((line) => visiblePart(element, line)) });
      if (isControl)
        items.push({
          element,
          boxes: [...element.getClientRects()].map((part) =>
            visiblePart(element.parentElement, part),
          ),
        });
    }

    for (const [index, a] of items.entries()) {
      for (const b of items.slice(index + 1)) {
        if (a.element.contains(b.element) || b.element.contains(a.element)) continue;
        if (!a.boxes.some((boxA) => b.boxes.some((boxB) => overlaps(boxA, boxB)))) continue;
        let common: Element | null = a.element.parentElement;
        while (common && !common.contains(b.element)) common = common.parentElement;
        if (placedOnTop(a.element, common) || placedOnTop(b.element, common)) continue;
        found.add(`um em cima do outro: ${name(a.element)} e ${name(b.element)}`);
      }
    }
    return [...found];
  });
}

export async function layoutProblems(page: Page) {
  return [
    ...(await pageProblems(page)),
    ...(await boxProblems(page)),
    ...(await spinnerProblems(page)),
    ...(await reportButtonProblems(page)),
  ];
}

export async function expectLoaded(page: Page, missing: string[]) {
  await expect(page.locator("main h1").first()).toBeAttached();
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("heading", { name: "Algo deu errado" })).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: /^Carregando/ })).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  expect(missing, "chamadas da API sem resposta de teste").toEqual([]);
}
