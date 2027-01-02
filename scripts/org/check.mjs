#!/usr/bin/env node
// The gate's scripted hard checks in one command. Run it before a PR goes to the evaluator.
//
//   node scripts/org/check.mjs <slug> [<slug> ...]   a tool: its tests, its parity, its export, its page in every eval state
//   node scripts/org/check.mjs --page <path>         any page under site/, e.g. --page about/ or "--page tee-height/?cs=100" (repeatable)
//   node scripts/org/check.mjs --models              every tool's tests, parity and export; for a change to a file tools share
//   node scripts/org/check.mjs --queue               the post queue
//
// Options: --root <dir> checks another checkout with this checkout's rules.
// Env: PYTHON (default python3), CHROME_PATH.
//
// The export check runs analysis/<NNN>-<slug>/export.py in a temporary copy and compares the .json and .csv files in
// results/, site/<slug>/tests/ and site/<slug>/data/ with this checkout's, by the rules in drift.mjs.
//
// Each page is loaded at phone, tablet and laptop sizes, three of them short laptops, plus each URL state in
// eval/<slug>/cases.json and each pair of those states that sets different inputs
// (some sentences only print when two inputs are set), and checked for: HTTP and console errors, sideways scroll,
// serious axe failures, the row rule in layout.mjs, and the prose rules in prose.mjs on
// the text as rendered. Nine Greens also has the arrows on its green map counted (arrows.mjs), on all nine holes of
// both modes at the short laptop sizes.
// Exit 0: all passed. Exit 1: something failed. Exit 2: a check could not run, which
// is never a pass. The judge, the holdout set and the speed pass stay with eval/lab/run.mjs
// and the evaluator.

import { spawn } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { cp, mkdtemp, rm } from "node:fs/promises";
import http from "node:http";
import { availableParallelism, tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { MAX_WEIGHTED_LENGTH, findLinks, weightedLength } from "../../relay/x-post/src/policy.mjs";
import { FEWEST_ARROWS, countArrows } from "./arrows.mjs";
import { drift } from "./drift.mjs";
import { layoutSlips } from "./layout.mjs";
import { lintProse } from "./prose.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const HOME = path.resolve(HERE, "../..");
const WIDTHS = [
  { id: "phone", w: 390, h: 844, mobile: true },
  { id: "tablet", w: 820, h: 1180, mobile: true },
  { id: "laptop", w: 1440, h: 900, mobile: false },
];
const SHORT_LAPTOPS = [[1024, 768], [1280, 720], [1366, 768]].map(([w, h]) => ({ id: `${w}x${h}`, w, h, mobile: false }));
const SIZES = [...WIDTHS, ...SHORT_LAPTOPS];
const MODELS_AT_ONCE = Math.max(2, availableParallelism());
const PAGES_AT_ONCE = Math.max(2, Math.min(8, availableParallelism())); // a page mostly waits, so it shares with the models
const LINK_HOST = "doglegdata.com";

const results = []; // { name, status: "pass" | "fail" | "not run", notes: [] }
const record = (name, status, notes = []) => results.push({ name, status, notes });

function parseArgs(argv) {
  const o = { root: HOME, slugs: [], pages: [], models: false, queue: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--root") o.root = path.resolve(argv[++i]);
    else if (argv[i] === "--page") o.pages.push(argv[++i]);
    else if (argv[i] === "--models") o.models = true;
    else if (argv[i] === "--queue") o.queue = true;
    else if (argv[i].startsWith("--")) throw new Error(`unknown option ${argv[i]}`);
    else o.slugs.push(argv[i]);
  }
  if (!o.slugs.length && !o.pages.length && !o.models && !o.queue) throw new Error("name a tool slug, --page, --models or --queue");
  return o;
}

/** Runs jobs a few at a time, in order. */
async function inTurn(jobs, atOnce) {
  let next = 0;
  await Promise.all(Array.from({ length: atOnce }, async () => {
    while (next < jobs.length) await jobs[next++]();
  }));
}

/** `after` runs once the command exits 0 and gives the notes that fail it, or one line to print beside a pass. */
function command(name, cmd, args, cwd, after = () => ({})) {
  return new Promise((resolve) => {
    let out = "";
    const child = spawn(cmd, args, { cwd, env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } });
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("error", (e) => (record(name, "not run", [e.message]), resolve()));
    child.on("close", async (code) => {
      const lines = out.trim().split("\n");
      if (/No module named/.test(out)) record(name, "not run", [`${out.match(/No module named .*/)[0]}. Install it, then rerun.`]);
      else if (code !== 0) record(name, "fail", lines.slice(-8));
      else {
        const { wrong = [], said = lines.at(-1) } = await after();
        record(name, wrong.length ? "fail" : "pass", wrong.length ? wrong : [said]);
      }
      resolve();
    });
  });
}

const analysisDir = (root, slug) => readdirSync(path.join(root, "analysis")).find((d) => d.replace(/^\d+-/, "") === slug && d !== slug);

// The charts of 001 need matplotlib, and no check reads them.
const EXPORT_ARGS = { "001-fairway-vs-rough": ["--data"] };
// Kept by hand: who looked at the drawn greens of each nine.
const NOT_FROM_EXPORT = new Set(["analysis/023-nine-greens/results/nines.csv"]);
const NOT_COPIED = /^(node_modules|__pycache__|cache)$|\.(png|jpe?g|webp|pdf|mp4)$/;

function dataFiles(root, dirs) {
  const list = (dir) => (existsSync(path.join(root, dir)) ? readdirSync(path.join(root, dir), { recursive: true }) : []);
  return dirs.flatMap((dir) => list(dir).filter((f) => /\.(json|csv)$/.test(f)).map((f) => path.join(dir, f)));
}

/** Runs a tool's export.py in a copy of the repo with its old output gone, and compares what it writes. */
async function exportCheck(root, slug, dir) {
  const copy = await mkdtemp(path.join(tmpdir(), "dogleg-export-"));
  const results = `analysis/${dir}/results`, fixture = `site/${slug}/tests/parity_fixture.json`;
  const places = [results, `site/${slug}/tests`, `site/${slug}/data`];
  try {
    for (const d of ["analysis", "site", "eval"]) await cp(path.join(root, d), path.join(copy, d), { recursive: true, filter: (from) => !NOT_COPIED.test(path.basename(from)) });
    for (const f of [...dataFiles(copy, [results]), fixture]) if (!NOT_FROM_EXPORT.has(f)) await rm(path.join(copy, f), { force: true });
    await command(`${slug}: export`, process.env.PYTHON || "python3", ["export.py", ...(EXPORT_ARGS[dir] ?? [])], path.join(copy, "analysis", dir), () => {
      const committed = dataFiles(root, places), written = dataFiles(copy, places);
      const read = (at, f) => readFileSync(path.join(at, f), "utf8");
      const wrong = [
        ...committed.filter((f) => !written.includes(f)).map((f) => `${f}: export.py no longer writes it`),
        ...written.filter((f) => !committed.includes(f)).map((f) => `${f}: export.py writes it, and this checkout does not have it`),
        ...committed.filter((f) => written.includes(f)).map((f) => [f, drift(read(root, f), read(copy, f))]).filter(([, d]) => d).map(([f, d]) => `${f}: ${d}`),
      ];
      if (wrong.length) wrong.push(`Run analysis/${dir}/export.py and commit what it writes, or undo the change that moved these.`);
      return { wrong, said: `${committed.length} data ${committed.length === 1 ? "file matches" : "files match"}` };
    });
  } finally {
    await rm(copy, { recursive: true, force: true });
  }
}

/** Jobs to run, the slow ones first: an export can take half a minute. */
function modelChecks(root, slug, needed) {
  const jobs = [];
  const dir = analysisDir(root, slug);
  const missing = (what, where) => needed && record(`${slug}: ${what}`, "not run", [`no ${where}`]);
  const parity = path.join(root, "site", slug, "tests/parity.mjs");
  if (dir && existsSync(path.join(root, "analysis", dir, "export.py"))) jobs.push(() => exportCheck(root, slug, dir));
  else missing("export", `analysis/<NNN>-${slug}/export.py`);
  if (dir && existsSync(path.join(root, "analysis", dir, "tests"))) {
    jobs.push(() => command(`${slug}: tests`, process.env.PYTHON || "python3", ["-m", "pytest", "-q", "-p", "no:cacheprovider"], path.join(root, "analysis", dir)));
  } else missing("tests", `analysis/<NNN>-${slug}/tests`);
  if (existsSync(parity)) jobs.push(() => command(`${slug}: parity`, "node", [parity], root));
  else missing("parity", `site/${slug}/tests/parity.mjs`);
  return jobs;
}

// ---------------------------------------------------------------- pages

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".ico": "image/x-icon" };

function serve(site) {
  const server = http.createServer((req, res) => {
    let rel = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (rel.endsWith("/")) rel += "index.html";
    const file = path.normalize(path.join(site, rel));
    if (!file.startsWith(site + path.sep) || !existsSync(file) || !statSync(file).isFile()) return res.writeHead(404).end();
    res.writeHead(200, { "content-type": MIME[path.extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

// URL states two cases set between them, when they share no input: a visitor can set both.
export function pairUrls(urls) {
  const keys = (u) => new Set(new URLSearchParams(u).keys());
  const own = [...new Set(urls.filter(Boolean))];
  const pairs = [];
  own.forEach((a, i) => own.slice(i + 1).forEach((b) => ![...keys(a)].some((k) => keys(b).has(k)) && pairs.push(`${a}&${b}`)));
  return pairs;
}

function pageStates(root, o) {
  const states = [];
  const add = (page, id, view, url = "", only = null) => states.push({ page, id, view, url, only });
  for (const slug of o.slugs) {
    for (const v of SIZES) add(`${slug}/`, v.id, v);
    const cases = path.join(root, "eval", slug, "cases.json");
    if (!existsSync(cases)) record(`${slug}: page states`, "not run", [`no eval/${slug}/cases.json`]);
    else {
      const list = JSON.parse(readFileSync(cases, "utf8"));
      for (const c of list) add(c.page ?? `${slug}/`, c.id, c.viewport, c.url);
      for (const url of pairUrls(list.filter((c) => (c.page ?? `${slug}/`) === `${slug}/`).map((c) => c.url))) add(`${slug}/`, `?${url}`, WIDTHS[0], url);
    }
  }
  if (o.slugs.includes("nine-greens")) {
    for (const v of SHORT_LAPTOPS) for (const mode of ["regular", "major"]) for (let hole = 1; hole <= 9; hole++) {
      add("nine-greens/", `${v.id} ${mode} hole ${hole}`, v, `m=${mode}&r=${"2".repeat(hole - 1)}`, "arrows");
    }
  }
  for (const p of o.pages) {
    const [page, url = ""] = p.split("?");
    for (const v of SIZES) add(page, v.id, v, url);
  }
  return states;
}

/** The maps draw just after the view, so wait for the arrows before calling them missing. */
async function arrowNotes(page, needed) {
  await page.waitForFunction(`(${countArrows})() >= ${FEWEST_ARROWS}`, { timeout: 2_000, polling: 100 }).catch(() => {});
  const n = await page.evaluate(countArrows);
  if (n === null) return needed ? ["the green map does not show"] : [];
  return n < FEWEST_ARROWS ? [`the green map says "Arrows run downhill" and draws ${n || "none"}`] : [];
}

async function checkState(browser, port, axePath, s) {
  const context = await browser.createBrowserContext();
  const notes = [];
  try {
    const page = await context.newPage();
    await page.setViewport({ width: s.view.w, height: s.view.h, isMobile: !!s.view.mobile, hasTouch: !!s.view.mobile });
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    page.on("console", (m) => m.type() === "error" && notes.push(`console: ${m.text().slice(0, 160)}`));
    page.on("pageerror", (e) => notes.push(`page error: ${e.message.slice(0, 160)}`));
    page.on("response", (r) => r.status() >= 400 && notes.push(`HTTP ${r.status()}: ${new URL(r.url()).pathname}`));
    await page.goto(`http://127.0.0.1:${port}/${s.page}?${s.url}`, { waitUntil: s.only ? "load" : "networkidle2", timeout: 30_000 });
    await page.waitForFunction(() => {
      const loading = document.getElementById("app-loading");
      return !loading || loading.hidden;
    }, { timeout: 15_000 });
    if (s.only === "arrows") return [...notes, ...(await arrowNotes(page, true))];
    await new Promise((r) => setTimeout(r, 400));
    const seen = await page.evaluate(() => ({
      // A source quoted word for word keeps its own punctuation: mark it data-verbatim.
      text: [...document.querySelectorAll("[data-verbatim]")].reduce((t, q) => t.replace(q.innerText, "(quote)"), document.body.innerText),
      wide: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      error: document.getElementById("app-error")?.hidden === false,
    }));
    if (seen.error) notes.push("the page shows its own load error");
    if (seen.wide > 0) notes.push(`scrolls sideways by ${seen.wide} px`);
    for (const f of lintProse(seen.text)) notes.push(`prose, ${f.rule}: "${f.sample}"`);
    for (const slip of await page.evaluate(layoutSlips)) notes.push(`layout: ${slip}`);
    if (await page.evaluate(() => document.getElementById("green-map")?.checkVisibility())) notes.push(...(await arrowNotes(page, false)));
    await page.addScriptTag({ path: axePath });
    const violations = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ["violations"] })).violations
      .filter((v) => v.impact === "serious" || v.impact === "critical")
      .map((v) => `${v.id} on ${v.nodes.length}, first ${v.nodes[0].target.join(" ")}`));
    for (const v of violations) notes.push(`axe ${v}`);
  } catch (e) {
    notes.push(`did not finish: ${e.message.split("\n")[0]}`);
  } finally {
    await context.close().catch(() => {});
  }
  return notes;
}

async function pageChecks(root, o) {
  const states = pageStates(root, o);
  if (!states.length) return;
  const axePath = path.join(HOME, "node_modules/axe-core/axe.min.js");
  let puppeteer;
  try {
    puppeteer = (await import("puppeteer-core")).default;
  } catch {}
  if (!puppeteer || !existsSync(axePath)) return record("pages", "not run", ["puppeteer-core or axe-core is missing. Run `npm ci` at the repo root, then rerun."]);
  const chrome = [process.env.CHROME_PATH, process.env.PUPPETEER_EXECUTABLE_PATH, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => p && existsSync(p));
  if (!chrome) return record("pages", "not run", ["no Chrome found. Set CHROME_PATH."]);

  const server = await serve(path.join(root, "site"));
  const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: process.getuid?.() === 0 ? ["--no-sandbox"] : [] });
  const byNote = new Map(); // "page: note" -> states that show it
  let next = 0;
  const worker = async () => {
    while (next < states.length) {
      const s = states[next++];
      for (const note of await checkState(browser, server.address().port, axePath, s)) {
        const key = `${s.page} ${note}`;
        byNote.set(key, (byNote.get(key) ?? new Set()).add(s.id));
      }
    }
  };
  await Promise.all(Array.from({ length: PAGES_AT_ONCE }, worker));
  await browser.close();
  server.close();
  for (const page of new Set(states.map((s) => s.page))) {
    const count = states.filter((s) => s.page === page).length;
    const notes = [...byNote].filter(([k]) => k.startsWith(`${page} `)).map(([k, ids]) => `${k.slice(page.length + 1)}  [${[...ids].slice(0, 3).join(", ")}${ids.size > 3 ? ` and ${ids.size - 3} more` : ""}]`);
    record(`${page} in ${count} states`, notes.length ? "fail" : "pass", notes);
  }
}

// ---------------------------------------------------------------- post queue

export function queueProblems(lines, fileExists) {
  const problems = [];
  const ids = new Set();
  const linkPost = new Map();
  lines.forEach((line, i) => {
    let e;
    try {
      e = JSON.parse(line);
    } catch {
      return problems.push(`line ${i + 1}: not JSON`);
    }
    const say = (what) => problems.push(`${e.id ?? `line ${i + 1}`}: ${what}`);
    if (!e.id || !e.text || !e.source) return say("id, text and source are required");
    if (ids.has(e.id)) say("id used twice");
    ids.add(e.id);
    const links = findLinks(e.text); // the relay's own rule, so both agree on what a link is
    if (links.length > 0 !== (e.link === true)) say(`link is ${e.link} but the text holds ${links.length} links`);
    for (const l of links) if (l.host !== LINK_HOST) say(`links to ${l.host}; the relay refuses it`);
    if (links.length) {
      // One link post for a tool, ever. An entry made for one day, such as the game's putt of the day, is one link post for that day.
      const slot = e.day ?? e.id.split("-")[0];
      if (linkPost.has(slot)) say(`second link post for ${slot}, after ${linkPost.get(slot)}`);
      linkPost.set(slot, e.id);
    }
    if (weightedLength(e.text) > MAX_WEIGHTED_LENGTH) say(`weighs ${weightedLength(e.text)}; X stops at ${MAX_WEIGHTED_LENGTH}`);
    if (e.image && !fileExists(e.image)) say(`no file at ${e.image}`);
    if (e.image && !e.alt_text) say("image without alt_text");
    if (e.video && !fileExists(e.video)) say(`no file at ${e.video}`);
    if (e.video && (e.image || e.alt_text)) say("a video goes out alone; the relay refuses an image or alt_text with it");
    if (e.until && !/^\d{4}-\d{2}-\d{2}$/.test(e.until)) say(`until is "${e.until}", not a date`);
    if (e.day !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(e.day)) say(`day is "${e.day}", not a date`);
    if (!fileExists(e.source)) say(`no source file at ${e.source}`);
    for (const f of lintProse(e.text)) say(`prose, ${f.rule}: "${f.sample}"`);
  });
  return problems;
}

function queueCheck(root) {
  const file = path.join(root, "docs/agents/post-queue.jsonl");
  const lines = readFileSync(file, "utf8").split("\n").filter(Boolean);
  const problems = queueProblems(lines, (p) => existsSync(path.join(root, p)));
  record(`post queue, ${lines.length} entries`, problems.length ? "fail" : "pass", problems);
}

// ---------------------------------------------------------------- main

async function main() {
  let o;
  try {
    o = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    return 2;
  }
  const jobs = o.slugs.flatMap((slug) => modelChecks(o.root, slug, true));
  if (o.models) {
    const all = readdirSync(path.join(o.root, "site")).filter((d) => existsSync(path.join(o.root, "site", d, "tests/parity.mjs")) && !o.slugs.includes(d));
    for (const slug of all) jobs.push(...modelChecks(o.root, slug, false));
  }
  if (o.queue) queueCheck(o.root);
  await Promise.all([inTurn(jobs, MODELS_AT_ONCE), pageChecks(o.root, o)]);

  for (const r of results.sort((a, b) => a.name.localeCompare(b.name))) {
    console.log(`${r.status.toUpperCase().padEnd(8)} ${r.name}${r.status === "pass" && r.notes.length ? `  (${r.notes[0].slice(0, 110)})` : ""}`);
    if (r.status !== "pass") for (const n of r.notes) console.log(`           ${n}`);
  }
  if (results.some((r) => r.status === "not run")) return 2;
  return results.some((r) => r.status === "fail") ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(await main());
