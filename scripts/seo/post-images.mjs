// Draws the images for the queued X posts from launch/post-images.mjs and the tools' own pictures, and
// writes each post's alt_text in docs/agents/post-queue.jsonl to match.
//   node scripts/seo/post-images.mjs                every card
//   node scripts/seo/post-images.mjs 007-02 008-01  some cards
//   node scripts/seo/post-images.mjs --check        draws nothing, checks every card
// It fails if a card's main number is not in its post, or if any number on a card is in neither the post
// nor the page at that address. So a card cannot outlive the number it shows.

import { createReadStream, existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import http from "node:http";
import { dirname, extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import { CARDS } from "../../launch/post-images.mjs";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "../..");
const SITE = join(REPO, "site"), QUEUE = join(REPO, "docs/agents/post-queue.jsonl");
const checkOnly = process.argv.includes("--check");
const ask = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const ids = ask.length ? ask : Object.keys(CARDS);
const lines = readFileSync(QUEUE, "utf8").trimEnd().split("\n");
const queue = new Map(lines.map((l, i) => { const e = JSON.parse(l); return [e.id, { e, i }]; }));

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp" };
const server = http.createServer((req, res) => {
  let file = normalize(join(SITE, decodeURIComponent(new URL(req.url, "http://x").pathname)));
  if (file.endsWith(sep)) file += "index.html";
  if (!file.startsWith(SITE + sep) || !existsSync(file) || !statSync(file).isFile()) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
  createReadStream(file).pipe(res);
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));

const WORDS = { half: 50, two: 2, three: 3, four: 4, five: 5, nine: 9 };
const numbers = (text) => new Set([...(text.replace(/(\d),(?=\d{3})/g, "$1").match(/\d+(\.\d+)?/g) ?? []).map(Number), ...Object.keys(WORDS).filter((w) => new RegExp(`\\b${w}\\b`, "i").test(text)).map((w) => WORDS[w])]);
const alt = ([, picture, big, line, facts, source], about) => [big ? `${big} ${line}` : line, ...facts.map(([n, what]) => `${n} ${what}`), source, picture && about && `Picture: ${about}`]
  .filter(Boolean).map((s) => s.trim().replace(/([^.?!])$/, "$1.")).join(" ");

// Runs in the page before its own code. A game plays no day that is still to come, so a card with a later ?d= gets that day's noon.
function setClock(y, m, d) {
  const Real = Date, ahead = new Real(y, m, d, 12) - Real.now();
  if (ahead <= 0) return;
  globalThis.Date = class extends Real {
    constructor(...a) { super(...(a.length ? a : [Real.now() + ahead])); }
    static now() { return Real.now() + ahead; }
  };
}

// Runs in the page: keeps the picture and builds the card around it.
function compose({ picture, big, line, facts, source, photo }) {
  let host = picture === "board" ? document.querySelector(".board")?.closest(".picture, .stage, div:has(> .board)") ?? document.querySelector(".board") : picture && document.querySelector(picture);
  if (picture && !host) return { problem: `no picture ${picture}` };
  const svg = host?.querySelector("svg");
  const about = photo?.about ?? svg?.getAttribute("aria-label") ?? (picture === "board" ? "a scorecard with the shots on each hole." : "");
  const logo = document.querySelector(".logo").cloneNode(true);
  const el = (tag, cls, ...kids) => { const n = Object.assign(document.createElement(tag), { className: cls }); n.append(...kids); return n; };
  if (photo) { host = el("div", ""); host.append(Object.assign(new Image(), { src: `data:image/png;base64,${photo.data}`, alt: "" })); }
  const card = el("div", `post-card${host ? "" : " is-plain"}${big ? "" : " is-question"}`);
  const words = el("div", "post-words");
  if (big) words.append(el("div", "tile is-red", big));
  // "7-iron" never breaks at its hyphen.
  const keep = (text) => text.split(/(\S+-\S+)/).map((part) => (part.includes("-") ? el("span", "post-keep", part) : part));
  words.append(el("p", "post-line", ...keep(line)));
  if (facts.length) words.append(el("ul", "facts", ...facts.map(([n, what]) => el("li", "", el("b", "", n), ...keep(what)))));
  words.append(el("p", "post-source", source));
  if (!host && big) { const text = el("div", "", ...[...words.children].slice(1)); words.append(text); }
  card.append(words);
  if (host) { const box = el("div", "post-picture"); box.append(host); host.classList.add("post-host"); host.classList.remove("needs-js"); card.append(box); }
  document.documentElement.classList.add("is-card");
  document.body.replaceChildren(el("header", "post-top", logo, "doglegdata.com"), card);
  return { about };
}
// A long number or finding shrinks until the words fit the card. Nothing is cut off.
function fit() {
  const words = document.querySelector(".post-words"), card = document.querySelector(".post-card"), tile = words.querySelector(".tile");
  const most = card.classList.contains("is-plain") ? 520 : words.clientWidth;
  for (let size = card.classList.contains("is-plain") ? 280 : 210; tile && size > 60; size -= 4) { tile.style.setProperty("--size", `${size}px`); if (tile.offsetWidth <= most && words.scrollHeight <= card.clientHeight - 56) break; }
  const svg = document.querySelector(".post-picture svg");
  const small = svg ? Math.min(99, ...[...svg.querySelectorAll("text")].filter((t) => t.textContent.trim()).map((t) => t.getBoundingClientRect().height).filter(Boolean)) : 99;
  const box = (svg ?? document.querySelector(".post-picture img"))?.getBoundingClientRect();
  return { blank: Boolean(document.querySelector(".post-picture")) && !document.querySelector(".post-picture .board") && !(box?.width > 100 && box.height > 60), over: words.scrollHeight > card.clientHeight - 40 || words.scrollWidth > words.clientWidth + 1, small };
}
const CSS = `
  body { width: 1200px; height: 675px; margin: 0; overflow: hidden; background: var(--rough); color: var(--gd); }
  .post-top { display: flex; align-items: center; justify-content: space-between; height: 76px; padding: 0 48px; background: var(--g); color: #fff; font: 600 24px var(--text); }
  .post-card { display: grid; grid-template-columns: 500px minmax(0, 1fr); gap: 40px; align-items: center; height: 599px; padding: 0 48px; box-sizing: border-box; }
  .post-card.is-plain { grid-template-columns: minmax(0, 1fr); }
  .post-words .tile { width: fit-content; height: auto; padding: .02em .14em .05em; margin: 0; }
  .post-line { margin: 22px 0 0; max-width: none; font: 800 33px/1.2 var(--text); text-wrap: balance; }
  .post-keep { white-space: nowrap; }
  .is-plain .post-words { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 52px; align-items: center; }
  .is-plain .post-line { margin: 0; font-size: 44px; line-height: 1.16; }
  .is-question .post-line { margin: 0; font: 400 104px/.95 var(--display); color: var(--gd); }
  .post-words .facts { margin: 22px 0 0; gap: 10px; }
  .post-words .facts li { padding: 10px 16px 12px; font-size: 21px; max-width: 250px; }
  .post-words .facts b { font-size: 54px; }
  .is-plain .facts li { font-size: 25px; max-width: 330px; padding: 14px 20px 16px; }
  .is-plain .facts b { font-size: 78px; }
  .post-source { margin: 22px 0 0; max-width: none; font: 400 22px/1.3 var(--text); }
  .post-picture { min-width: 0; }
  .post-host { width: 100%; height: auto; max-height: 540px; margin: 0; }
  .post-host svg { display: block; width: 100%; height: auto; max-height: 540px; }
  .post-host img { display: block; width: 100%; border-radius: 8px; }`;

/** A game draws on a canvas, and its score board is type on a panel. Neither has an svg to keep, so take a photo. */
async function photograph(page, picture) {
  const host = picture && picture !== "board" && await page.$(picture);
  if (!host || !(await host.evaluate((n) => n.matches("[data-photo]")))) return null;
  await host.evaluate((n) => n.querySelectorAll("button").forEach((b) => { b.style.visibility = "hidden"; })); // nobody can press one in a post
  return { data: await host.screenshot({ encoding: "base64" }), about: await host.evaluate((n) => n.dataset.photo) };
}

/** The numbers of a page with its folds open. */
const numbersOn = async (page) => numbers(await page.evaluate(() => {
  document.querySelectorAll("details").forEach((d) => { d.open = true; });
  return `${document.body.innerText} ${[...document.querySelectorAll("svg[aria-label]")].map((s) => s.getAttribute("aria-label")).join(" ")}`;
}));

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: process.getuid?.() === 0 ? ["--no-sandbox"] : [] });
let failed = 0;
const todo = [...ids];
await Promise.all([1, 2, 3].map(async () => {
  while (todo.length) {
    const id = todo.shift(), spec = CARDS[id], entry = queue.get(id);
    const [path, picture, big, line, facts, source] = spec;
    const say = (what) => { failed += 1; console.error(`${id}: ${what}`); };
    if (!entry) { say("not in the post queue"); continue; }
    const page = await (await browser.createBrowserContext()).newPage();
    page.on("pageerror", (e) => say(e.message));
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await page.setViewport({ width: 1440, height: 900 });
    const day = path.match(/[?&]d=(\d{4})(\d{2})(\d{2})/);
    if (day) await page.evaluateOnNewDocument(setClock, +day[1], day[2] - 1, +day[3]);
    await page.goto(`http://127.0.0.1:${server.address().port}/${path}`, { waitUntil: "networkidle0" });
    await page.evaluate(() => { document.querySelectorAll("details").forEach((d) => { d.open = true; }); return document.fonts.ready; });
    await new Promise((done) => setTimeout(done, 250));
    const inPage = await numbersOn(page);
    if (path.startsWith("nine-greens/")) { // the game shows no method. Its numbers are on How it works
      const how = await page.browserContext().newPage();
      await how.goto(`http://127.0.0.1:${server.address().port}/nine-greens/how/`);
      for (const n of await numbersOn(how)) inPage.add(n);
      await how.close();
    }
    const inPost = numbers(entry.e.text);
    for (const n of numbers(big ?? "")) if (!inPost.has(n)) say(`the main number ${n} is not in the post`);
    for (const n of numbers([big ?? "", line, ...facts.map((f) => f[0])].join(" "))) if (!inPage.has(n)) say(`${n} is not on ${path}${inPost.has(n) ? ", only in the post" : ""}`);
    const made = await page.evaluate(compose, { picture, big, line, facts, source, photo: await photograph(page, picture) });
    if (made.problem) { say(made.problem); continue; }
    await page.addStyleTag({ content: CSS });
    await page.setViewport({ width: 1200, height: 675 });
    await page.evaluate(() => new Promise((done) => { dispatchEvent(new Event("resize")); setTimeout(done, 200); }));
    const { blank, over, small } = await page.evaluate(fit);
    if (blank) say("the picture is blank");
    if (over) say("the words do not fit the card");
    if (small < 14) say(`text in the picture is ${small.toFixed(1)}px tall`);
    entry.alt = alt(spec, made.about);
    if (!checkOnly) await page.screenshot({ path: join(REPO, entry.e.image) });
    await page.close();
  }
}));
await browser.close();
server.close();
server.closeAllConnections();
if (!checkOnly) {
  for (const id of ids) { const q = queue.get(id); if (q?.alt) lines[q.i] = lines[q.i].replace(/("alt_text": )"(?:[^"\\]|\\.)*"/, (_, key) => key + JSON.stringify(q.alt)); }
  writeFileSync(QUEUE, `${lines.join("\n")}\n`);
}
console.log(`${ids.length} cards, ${failed} problems`);
process.exit(failed ? 1 : 0);
