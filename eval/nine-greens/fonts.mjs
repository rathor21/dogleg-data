#!/usr/bin/env node
// Fetches the site's fonts once and prints the folder, for pictures that look like the real page.
//
//   export FONTS_FROM=$(node eval/nine-greens/fonts.mjs [--out <folder>])
//
// Without it, look.mjs and film.mjs draw a wider stand-in font, and words wrap or overflow where the real page has room.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";

const at = process.argv.indexOf("--out"), out = resolve(at < 0 ? join(tmpdir(), "dogleg-fonts") : process.argv[at + 1]);
const page = readFileSync(new URL("../../site/nine-greens/index.html", import.meta.url), "utf8");
const link = page.match(/https:\/\/fonts\.googleapis\.com\/css2[^"]+/)?.[0].replaceAll("&amp;", "&");
if (!link) throw new Error("the page no longer links its fonts from Google");
// Google picks the file type by browser, and a plain client gets TTF.
const get = async (url) => {
  const r = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36" } });
  if (!r.ok) throw new Error(`${url} answered ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
};
if (!existsSync(join(out, "f.css"))) {
  mkdirSync(out, { recursive: true });
  const css = await get(link), files = new Set(css.toString().match(/https:\/\/fonts\.gstatic\.com\/[^)]+/g));
  await Promise.all([...files].map(async (url) => writeFileSync(join(out, basename(new URL(url).pathname)), await get(url))));
  writeFileSync(join(out, "f.css"), css); // last, so a broken download is fetched again
}
console.log(out);
