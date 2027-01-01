// Writes the hash of every script Nine Greens loads into its page, so a page never runs scripts from two deploys.
// Run it after any edit to site/nine-greens/*.js, dd.js or makeputt.js (prerender.mjs runs it too):
//   node scripts/seo/game-files.mjs
// A version in the address would not do: during a deploy the host answers service.js?v=new with the old file.

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { posix, join } from "node:path";
import { fileURLToPath } from "node:url";

const GAME = "nine-greens/", PAGE = `${GAME}index.html`;
const STATIC = /^\s*(?:import|export)\b[^;"']*?["'](\.[^"']+)["']/gm, LATE = /\bimport\(\s*["'](\.[^"']+)["']\s*\)/g;

/** The scripts play.js brings in, as paths under site/. What a shared file loads late, such as tally.js, is not the game's. */
export function gameFiles(site) {
  const found = new Set(), open = [`${GAME}play.js`];
  while (open.length) {
    const file = open.pop();
    if (found.has(file)) continue;
    found.add(file);
    const code = readFileSync(join(site, file), "utf8");
    for (const find of file.startsWith(GAME) ? [STATIC, LATE] : [STATIC]) for (const [, to] of code.matchAll(find)) open.push(posix.join(posix.dirname(file), to));
  }
  return [...found].sort();
}

export function fileList(site) {
  const hash = (file) => `sha256-${createHash("sha256").update(readFileSync(join(site, file))).digest("base64")}`;
  const from = (file) => (file.startsWith(GAME) ? `./${file.slice(GAME.length)}` : `../${file}`);
  return `<script type="application/json" id="game-files">\n${JSON.stringify({ integrity: Object.fromEntries(gameFiles(site).map((f) => [from(f), hash(f)])) }, null, 1)}\n</script>`;
}

/** The page of this site folder with today's hashes in it. */
export function stamped(site) {
  const html = readFileSync(join(site, PAGE), "utf8"), slot = /(<!-- slot:files -->)[^]*?(<!-- \/slot:files -->)/;
  if (!slot.test(html)) throw new Error(`${PAGE} has no slot called files`);
  return html.replace(slot, (_, open, close) => open + fileList(site) + close);
}

export const stamp = (site) => writeFileSync(join(site, PAGE), stamped(site));

if (process.argv[1] === fileURLToPath(import.meta.url)) stamp(fileURLToPath(new URL("../../site", import.meta.url)));
