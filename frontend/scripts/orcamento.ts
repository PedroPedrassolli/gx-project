import { readFile, readdir } from "node:fs/promises";
import { gzipSync } from "node:zlib";

const LIMITS_KB = { firstJs: 140, css: 18, biggestLazyJs: 40 };

const html = await readFile("dist/index.html", "utf8");
const first = [...html.matchAll(/(?:src|href)="\/assets\/([^"]+\.(?:js|css))"/g)].map(
  (match) => match[1] ?? "",
);
const assets = await readdir("dist/assets");
const gzipKb = async (file: string) =>
  gzipSync(await readFile(`dist/assets/${file}`)).length / 1024;

let firstJs = 0;
let css = 0;
for (const file of first) {
  if (file.endsWith(".js")) firstJs += await gzipKb(file);
  else css += await gzipKb(file);
}
let biggestLazyJs = 0;
let biggestLazyFile = "";
for (const file of assets) {
  if (!file.endsWith(".js") || first.includes(file)) continue;
  const size = await gzipKb(file);
  if (size > biggestLazyJs) [biggestLazyJs, biggestLazyFile] = [size, file];
}

const rows: [string, number, number][] = [
  ["JS da primeira tela", firstJs, LIMITS_KB.firstJs],
  ["CSS", css, LIMITS_KB.css],
  [`Maior JS carregado depois (${biggestLazyFile})`, biggestLazyJs, LIMITS_KB.biggestLazyJs],
];
for (const [name, size, limit] of rows) {
  const line = `${name}: ${size.toFixed(1)} KB de ${limit} KB (gzip)`;
  if (size > limit) {
    console.log(`::error title=Orçamento de tamanho::${line}`);
    process.exitCode = 1;
  } else {
    console.log(line);
  }
}
