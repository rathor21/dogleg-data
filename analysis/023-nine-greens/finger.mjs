// A made-up finger on the real pull: it moves to the place that means the putt, holds, trembles, drifts and slips as it lifts.
//
//   node analysis/023-nine-greens/finger.mjs         every way of reading the finger, in node: results/finger.csv
//   node analysis/023-nine-greens/finger.mjs --page  the same finger as real touches on a page in Chrome, against listen() in pull.js
//
// Each putt is a first putt of a regular nine with a perfect read. The finger is a guess: no real thumb was measured. It lands 1.5 px off on each
// axis, holds for 0.3 to 0.7 s with a 9 a second tremble of 0.6 px and a drift of up to 1.5 px, and slips 3 to 9 px in its last 40 ms.
import { readFileSync, writeFileSync } from "node:fs";
import http from "node:http";
import { FT, LENGTHS, RULES, dotSpeed, gameRules } from "../../site/nine-greens/greens.js";
import { follow, letGo, pullAim } from "../../site/nine-greens/pull.js";
import { VIEW_H, allNines, facts, hit, mean, nine, normal, random, seed, thumbFor } from "./sim.mjs";

const FRAME = 1000 / 60, SHOWN = [8, 14, 25, 35], [FIRST, TODAY] = RULES;

/** Rows of ms, x and y from the touch to the lift, and where the finger meant to be. */
function finger([x, y]) {
  const land = [x + 1.5 * normal(), y + 1.5 * normal()], go = 350 + 200 * random(), hold = 300 + 400 * random(), end = go + hold;
  const beat = 2 * Math.PI * random(), drift = [1.5 * normal() / 2, 1.5 * normal() / 2], way = 2 * Math.PI * random(), slip = 3 + 6 * random(), rows = [[0, 0, 0]];
  for (let t = FRAME; t < end; t += FRAME) {
    const u = Math.min(1, t / go), s = u * u * u * (10 - 15 * u + 6 * u * u), w = Math.max(0, (t - go) / hold), shake = 0.6 * Math.sin(2 * Math.PI * 9 * t / 1000 + beat), off = Math.max(0, (t - end + 40) / 40) * slip;
    rows.push([t, ...[0, 1].map((i) => Math.round(2 * (land[i] * s + drift[i] * w + shake * (i ? 0.7 : 1) + off * (i ? Math.sin(way) : Math.cos(way)))) / 2)]);
  }
  return { rows, end };
}

/** Ways to read the finger: rows of ms, x and y to one place. */
const last = ({ rows }) => rows.at(-1).slice(1);
const settled = ({ rows, end }) => letGo(rows, end);
/** A slow finger moves the line half as far. The place it began no longer means the place it began, so this has no clean way to call a pull off. */
function halfWhenSlow({ rows }) {
  let at = [0, 0];
  for (let k = 1; k < rows.length; k++) {
    const d = [1, 2].map((i) => rows[k][i] - rows[k - 1][i]), slow = Math.hypot(...d) / (rows[k][0] - rows[k - 1][0]) < 0.06;
    at = at.map((v, i) => v + d[i] * (slow ? 0.5 : 1));
  }
  return at;
}
const WAYS = [["First release", FIRST, last], ["Row 2, the last place of the finger", TODAY, last], ["Row 2, half as far when slow", TODAY, halfWhenSlow], ["Row 2, where the finger held still: pull.js", TODAY, settled]];

/** The putts and the finger that means each: { ft, holed(aim), at, v }. */
async function putts(row) {
  const out = [], r = gameRules(row, "regular");
  for (const name of allNines()) for (const [k, h] of (await nine(name)).holes.entries()) {
    const { ball, hole: cup } = h.putts.regular, ft = LENGTHS.regular[k];
    if (!SHOWN.includes(ft)) continue;
    const f = facts(h, ball, cup, r), a = Math.atan2(f.best[1], f.best[0]) - f.line, m = ((Math.hypot(...f.best) / dotSpeed(0, r.stimp)) ** 2 - 1) * FT, v = { height: VIEW_H, L: f.L, rules: row };
    out.push({ ft, v, at: thumbFor({ a: Math.atan2(Math.sin(a), Math.cos(a)), m }, v), holed: (aim) => aim !== null && hit(h, ball, cup, r, f.line, aim).holed });
  }
  return out;
}
const aimAt = ([right, back], v) => pullAim({ ...v, right, back });

async function inNode(tries = 40) {
  const out = [];
  for (const [name, row, read] of WAYS) {
    const all = await putts(row), line = SHOWN.map((ft) => {
      seed(9);
      const off = [], in_ = [];
      for (const p of all.filter((q) => q.ft === ft)) for (let n = 0; n < tries; n++) {
        const place = read(finger([p.at.right, p.at.back]));
        off.push(Math.hypot(place[0] - p.at.right, place[1] - p.at.back));
        in_.push(p.holed(aimAt(place, p.v)));
      }
      out.push([name.replaceAll(",", ""), ft, mean(off).toFixed(1), (100 * mean(in_.map(Number))).toFixed(0)]);
      return `${ft} ft: ${mean(off).toFixed(1)} px off, ${(100 * mean(in_.map(Number))).toFixed(0)}% in`;
    });
    console.log(`${name.padEnd(46)} ${line.join(" | ")}`);
  }
  writeFileSync(new URL("results/finger.csv", import.meta.url), `${[["way", "ft", "px_off", "holed_pct"], ...out].map((r) => r.join(",")).join("\n")}\n`);
}

/** Two pulls of each length by touches from the browser, 60 a second, then one back to its start. */
async function onPage() {
  const { default: puppeteer } = await import("puppeteer-core"), site = new URL("../../site/", import.meta.url);
  const page_ = `<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:0"><canvas id="v" style="position:absolute;left:16px;top:332px;width:358px;height:398px;touch-action:none"></canvas><script type="module">
    import { listen } from "/nine-greens/pull.js";
    window.seen = { aims: 0, putts: [], shorts: 0, cancels: 0, back: [] };
    listen(document.getElementById("v"), { view: () => window.v && { ...window.v, cam: { L: window.v.L, ux: 1, uy: 0 } }, onAim: () => { seen.aims++; }, onPutt: (a) => seen.putts.push(a), onShort: () => { seen.shorts++; }, onCancel: () => { seen.cancels++; }, onBack: (on) => seen.back.push(on) });
    window.ready = true;</script>`;
  const server = http.createServer((q, r) => {
    if (q.url === "/") return r.writeHead(200, { "content-type": "text/html" }).end(page_);
    let code;
    try { code = readFileSync(new URL(`.${q.url}`, site)); } catch { return r.writeHead(404).end(); }
    r.writeHead(200, { "content-type": "text/javascript" }).end(code);
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-sandbox"] }), page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction("window.ready");
  const cdp = await page.createCDPSession(), all = await putts(TODAY), start = [240, 480], rows = [];
  const touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  async function pull(f) {
    await touch("touchStart", ...start);
    const began = performance.now();
    for (const [t, right, back] of f.rows.slice(1)) {
      await new Promise((done) => setTimeout(done, Math.max(0, began + t - performance.now())));
      await touch("touchMove", start[0] - right, start[1] + back);
    }
    await touch("touchEnd");
    await new Promise((done) => setTimeout(done, 60));
  }
  seed(9);
  for (const ft of SHOWN) for (const p of all.filter((q) => q.ft === ft).filter((_, i) => i % 4 === 0)) {
    await page.evaluate((v) => { window.v = v; }, p.v);
    const f = finger([p.at.right, p.at.back]);
    await pull(f);
    const aim = await page.evaluate(() => window.seen.putts.pop() ?? null), meant = aimAt([p.at.right, p.at.back], p.v);
    rows.push({ ft, in: p.holed(aim), slipped: p.holed(aimAt(last(f), p.v)), aimIn: aim && Math.abs(Math.tan(aim.a) - Math.tan(meant.a)) * p.v.L / 0.0254 });
  }
  for (const ft of SHOWN) {
    const of = rows.filter((r) => r.ft === ft);
    console.log(`${ft} ft: ${of.filter((r) => r.in).length} of ${of.length} in, ${mean(of.map((r) => r.aimIn)).toFixed(1)} inches from the aim it meant. Read at its last place, ${of.filter((r) => r.slipped).length} in`);
  }
  await pull({ rows: [[0, 0, 0], ...Array.from({ length: 20 }, (_, i) => [(i + 1) * FRAME, 0, i < 10 ? (i + 1) * 10 : (19 - i) * 10])] });
  await pull({ rows: [[0, 0, 0], [16, 0, 3], [33, 0, 6]] });
  const seen = await page.evaluate(() => window.seen);
  console.log(`Back to the start: ${seen.cancels} called off, told ${seen.back.length} time, ${seen.putts.length} putts. A touch of 6 px: ${seen.shorts} too short.`);
  await browser.close();
  server.close();
}

await (process.argv.includes("--page") ? onPage() : inNode());
