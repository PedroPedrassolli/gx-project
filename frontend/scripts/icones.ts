import { writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

type Icon = { file: string; size: number; fan: number; corner: number };

const ICONS: Icon[] = [
  { file: "icone-192.png", size: 192, fan: 0.64, corner: 0.22 },
  { file: "icone-512.png", size: 512, fan: 0.64, corner: 0.22 },
  { file: "icone-maskable-512.png", size: 512, fan: 0.56, corner: 0 },
  { file: "apple-touch-icon.png", size: 180, fan: 0.62, corner: 0 },
];

const CARDS = [
  { color: "#ff5b6b", angle: -20 },
  { color: "#ffd16a", angle: 0 },
  { color: "#7ab0ff", angle: 20 },
];

const FAN_WIDTH = 28.2;
const FAN_MIDDLE = 11.28;

export function iconSvg({ size, fan, corner }: Icon) {
  const scale = (fan * size) / FAN_WIDTH;
  const cards = CARDS.map(
    ({ color, angle }) =>
      `<rect x="-7" y="-22" width="14" height="20" rx="2" fill="${color}" transform="rotate(${angle})"/>`,
  ).join("");
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">`,
    `<defs><linearGradient id="fundo" x1="0" y1="0" x2="1" y2="1">`,
    `<stop offset="0" stop-color="#1a2140"/><stop offset="1" stop-color="#0a0d16"/>`,
    `</linearGradient></defs>`,
    `<rect width="${size}" height="${size}" rx="${corner * size}" fill="url(#fundo)"/>`,
    `<g transform="translate(${size / 2} ${size / 2}) scale(${scale}) translate(0 ${FAN_MIDDLE})"`,
    ` stroke="#0a0d16" stroke-width="1.5">${cards}</g>`,
    `</svg>`,
  ].join("");
}

const browser = await chromium.launch();
const page = await browser.newPage();
for (const icon of ICONS) {
  await page.setViewportSize({ width: icon.size, height: icon.size });
  await page.setContent(`<style>body{margin:0}</style>${iconSvg(icon)}`);
  const png = await page.locator("svg").screenshot({ omitBackground: true });
  await writeFile(new URL(`../public/icones/${icon.file}`, import.meta.url), png);
}
await browser.close();
