#!/usr/bin/env node
// The red word must not hide what just happened. Plays a gimme, a short one, a miss on each side, a holed putt and Sudden Death, and compares the box of
// the word with the ball, the hole and the last foot of the putt's path for as long as the word shows.
//
//   node scripts/design/nine-greens-word-check.mjs [--root <checkout>] [--out <folder for pictures>]
//
// It needs the site's fonts: set FONTS_FROM as eval/nine-greens/page.mjs says, or it exits 2. In a wider stand-in the course's name takes two rows and
// pushes the word down, so a pass or a fail would say nothing about the real page.
// About a minute. Exit 1 when the word covers one of them, leaves the screen or meets the button, or when the help, the green or the button moves
// as the word comes or goes. Nothing goes out: the clock, the browser's memory and the score service are stand-ins.
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { flag, memoryOf, model, openBrowser, player, sleep } from "../../eval/nine-greens/page.mjs";

if (!process.env.FONTS_FROM) {
  console.log("The word was not checked: set FONTS_FROM to a folder with the Google stylesheet as f.css and its font files.");
  process.exit(2);
}
const root = resolve(flag("root", new URL("../..", import.meta.url).pathname)), out = flag("out"), DAY = "20270106", FOOT = 0.3048, AT_ONCE = 10;
if (out) mkdirSync(out, { recursive: true });
const load = (file) => import(pathToFileURL(resolve(root, "site/nine-greens", file)).href), SEED = 4217;
const m = await model(root), V = await load("view.js"), S = await load("sudden.js"), site = await openBrowser(root), faults = [], words = new Set();
const kept = memoryOf({ list: [{ d: "20270105", m: "regular", s: [2, 2, 2, 2, 2, 2, 2, 2, 2], h: 15 }], sudden: 1 });
const SCREENS = [[320, 568], [360, 640], [375, 553], [390, 664], [390, 750], [390, 844], [844, 390], [667, 375], [768, 1024], [820, 1180], [1024, 700], [1440, 900]];
const DEEP = [[375, 553], [390, 664], [390, 844]];

/** What each putt should be, by the model alone: the ball's end in feet from the cup, and on which side it went by. */
const KINDS = {
  gimme: (r, d) => !r.holed && d.left > 0.7 && d.left < 2.6,
  short: (r, d) => !r.holed && d.left > 3.3 && d.left < 5 && d.by < -2.8,
  low: (r, d) => !r.holed && d.left > 3.3 && d.left < 5.8 && d.by > 0.3 && d.side === "low",
  high: (r, d) => !r.holed && d.left > 3.3 && d.left < 5.8 && d.by > 0.3 && d.side === "high",
  holed: (r) => r.holed,
  wide: (r, d) => !r.holed && d.left > 1,
};

/** A pull that gives this kind of putt, or null on a hole that has none. */
function pullFor(kind, me, { ball, cup }, height) {
  const dx = cup[0] - ball[0], dy = cup[1] - ball[1], L = Math.hypot(dx, dy), best = me.want();
  for (const pace of [1, 1.1, 1.2, 1.3, 1.45, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3]) for (const turn of [0, 0.02, -0.02, 0.05, -0.05, 0.09, -0.09, 0.14, -0.14]) {
    const px = me.travel({ ...best, a: best.a + turn, m: best.m * pace }, height), r = me.expect(px, height);
    if (!r || r.off_green) continue;
    const [x, y] = r.lie, d = { left: Math.hypot(x - cup[0], y - cup[1]) / FOOT, by: ((x - cup[0]) * dx + (y - cup[1]) * dy) / L / FOOT, side: V.missSide(r.path.map((p) => [p[1], p[2]]), ball, cup, best.a * 40) };
    if (KINDS[kind](r, d)) return px;
  }
  return null;
}

const entry = m.G.dayEntry(m.calendar, DAY), nine = (await m.deal(DAY, "regular")).holes, row = (await Promise.all(S.ninesOf(entry).map(m.nine))).flatMap((n) => n.holes);
const spots = S.deal(row, SEED).map(({ hole, ball, cup }, k) => ({ h: hole, ball, cup, ft: S.LADDER[k] }));

/** The longest calls: a run of Sudden Death, each famous putt holed in one, and every three-putt with its joke. */
const LONG = [{ text: "28 in a row", sub: "Past a Tour pro.", tier: 4 }, { text: "28 in a row", sub: "Your best yet.", tier: 4 }, ...[...m.famous.values()].map((p) => V.call({ down: true, putts: 1, ft: p.ft, run: 1, famous: p })),
  ...Array.from({ length: 13 }, (_, k) => V.call({ down: true, putts: 3, left: 1, day: DAY, k }))];
/** In the page: the ones that do not fit, set as play.js sets them. */
const tooLong = (long) => {
  const call = document.getElementById("call"), stage = document.getElementById("play"), [big, small] = call.children, was = [big.textContent, small.textContent, call.dataset.tier, call.hidden];
  call.hidden = false;
  const out = long.filter(({ text, sub, tier }) => {
    [big.textContent, small.textContent, call.dataset.tier] = [text, sub, tier];
    return call.offsetWidth > stage.clientWidth - 12 || call.offsetHeight > stage.clientHeight / 2 || call.scrollWidth > call.clientWidth;
  });
  [big.textContent, small.textContent, call.dataset.tier, call.hidden] = was;
  return out.map(({ text, sub }) => `${text} ${sub}`);
};

/** In the page: boxes of the word and of what it must leave clear, in px of the screen. The ball and the hole come from the page's own camera and its last zoom. */
const seen = async ({ path, holed, ball, cup, ground, still }) => {
  const { behindBall, onGround, overCup } = await import("./camera.js");
  const view = document.getElementById("view"), box = view.getBoundingClientRect(), W = view.clientWidth, H = view.clientHeight, t = window.lastZoom, deep = window.nineView?.view === "3d";
  let cam = deep ? window.nineView.cam : null;
  if (!deep && holed && !still) {
    let cut = path.length - 1;
    while (cut > 0 && Math.hypot(path[cut][0] - cup[0], path[cut][1] - cup[1]) < 0.5) cut--;
    const d = Math.hypot(cup[0] - path[cut][0], cup[1] - path[cut][1]) || 1;
    cam = overCup(ground, cup, [(cup[0] - path[cut][0]) / d, (cup[1] - path[cut][1]) / d], W, H);
  }
  cam ??= behindBall(ground, ball, cup, W, H);
  const at = ([x, y]) => { const s = onGround({ ...cam, ground }, x, y, 0, 0.1), [a, b] = deep ? s : [s[0] * t.a + t.e, s[1] * t.a + t.f]; return [box.x + a, box.y + b]; };
  const end = path.at(-1), last = path.filter((p) => Math.hypot(p[0] - end[0], p[1] - end[1]) < 0.3048), of = (css) => { const el = document.querySelector(css), r = el?.checkVisibility({ visibilityProperty: true }) ? el.getBoundingClientRect() : null; return r && [r.x, r.y, r.right, r.bottom]; };
  const call = document.getElementById("call"), tops = () => ["view", "say", "act", "next"].map((id) => document.getElementById(id).getBoundingClientRect().y), up = tops();
  const word = of("#call") && [box.x + call.offsetLeft, box.y + call.offsetTop, box.x + call.offsetLeft + call.offsetWidth, box.y + call.offsetTop + call.offsetHeight], was = call.hidden; // where it lands, whatever its animation does
  call.hidden = true;
  const gone = tops(), moved = ["view", "say", "act", "next"].filter((_, n) => Math.abs(gone[n] - up[n]) > 0.5);
  call.hidden = was;
  return {
    word, text: call.innerText.trim(), next: of("#next"), moved,
    spots: { ...(holed ? {} : { "the ball": [at(end)] }), "the hole": [at(cup)], "the last foot": last.map(at) }, stage: [box.x, box.y, box.right, box.bottom], wide: document.documentElement.scrollWidth > innerWidth, tall: innerHeight, screen: innerWidth, deep,
    helps: (() => { const r = document.createRange(); r.selectNodeContents(document.getElementById("say")); return [...r.getClientRects()].map((b) => [b.x, b.y, b.right, b.bottom]); })(),
  };
};
const spy = () => {
  const clear = CanvasRenderingContext2D.prototype.clearRect, draw = CanvasRenderingContext2D.prototype.drawImage;
  const note = (c) => { if (c.canvas.id === "view") { const t = c.getTransform(), r = c.canvas.width / c.canvas.clientWidth; window.lastZoom = { a: t.a / r, e: t.e / r, f: t.f / r }; } };
  CanvasRenderingContext2D.prototype.drawImage = function (...a) { note(this); return draw.apply(this, a); };
  CanvasRenderingContext2D.prototype.clearRect = function (...a) { note(this); return clear.apply(this, a); };
};
const meets = (a, b, by = 0) => a && b && a[0] < b[2] + by && b[0] < a[2] + by && a[1] < b[3] + by && b[1] < a[3] + by;

async function one({ size, kind, deep = false, still = false, mode = "regular" }) {
  const name = `${size.join("x")}${deep ? " 3D" : ""}${still ? " reduced motion" : ""}, ${mode === "sudden" ? "Sudden Death, " : ""}${kind}`, bad = (what) => faults.push(`${name}: ${what}`);
  const v = await site.visitor({ size: [...size, size[0] < 1000], day: DAY, kept, still, before: spy });
  try {
    await v.open(`?${mode === "sudden" ? `m=sudden&d=${DAY}&s=${SEED}&b=3&` : ""}${deep ? "view=3d&q=1&fps=1" : "view=2d"}`);
    const me = mode === "sudden" ? await player({ ...m, deal: async () => ({ holes: spots, shift: 0 }) }, v, { day: DAY, mode }) : await player(m, v, { day: DAY });
    const height = (await v.where()).h, spot = mode === "sudden" ? spots[0] : nine[0];
    const px = pullFor(kind, me, spot, height);
    if (!px) return bad("no pull gives this putt");
    const r = me.expect(px, height), path = r.path.map((p) => [p[1], p[2]]);
    await v.pull([[Math.round(px[0] / 2), Math.round(px[1] / 2)], px]);
    await v.page.waitForFunction(() => !document.getElementById("call").hidden, { timeout: 20000, polling: 20 });
    const { nx, ny, x0, y0, step, z_mm } = spot.h, arg = { path, holed: r.holed, ball: spot.ball, cup: spot.cup, still, ground: { nx, ny, x0, y0, step, z_mm: [...z_mm] } };
    let pictured = false;
    for (const text of await v.page.evaluate(tooLong, LONG)) bad(`"${text}" does not fit`);
    for (let n = 0; n < 5; n++) {
      const s = await v.page.evaluate(seen, arg);
      if (!s.word) break;
      words.add(s.text.replaceAll("\n", " "));
      if (out && !pictured) { pictured = true; await v.page.screenshot({ path: join(out, `${name.replace(/[ ,]+/g, "-")}.png`) }); }
      if (deep && !s.deep) bad("the 3D view was not on");
      const hit = Object.entries(s.spots).filter(([what, at]) => at.some(([x, y]) => meets(s.word, [x, y, x, y], what === "the last foot" ? 0 : 5))).map(([what]) => what);
      if (hit.length) { bad(`"${s.text}" covers ${hit.join(", ")}`); break; }
      if (s.word[0] < 0 || s.word[2] > s.screen || s.word[3] > s.tall) { bad(`"${s.text}" leaves the screen`); break; }
      if (meets(s.word, s.next)) { bad(`"${s.text}" meets the button`); break; }
      if (s.helps.some((h) => meets(s.word, h))) { bad(`"${s.text}" covers the help`); break; }
      if (s.moved.length) { bad(`#${s.moved.join(", #")} moves when the word goes`); break; }
      if (s.wide) { bad("the page scrolls sideways"); break; }
      await sleep(150);
    }
    if (mode === "sudden" && !r.holed) {
      await v.until(["over"]);
      if (await v.page.$eval("#call", (c) => c.checkVisibility())) bad("the word stays on the board");
    }
    if (v.errors.length) bad(v.errors.join(" "));
  } catch (e) { bad(e.message); } finally { await v.close(); }
}

const NINE = Object.keys(KINDS).filter((k) => k !== "wide"), jobs = SCREENS.flatMap((size) => NINE.map((kind) => ({ size, kind })));
for (const size of DEEP) for (const kind of NINE) jobs.push({ size, kind, deep: true });
for (const size of [[320, 568], [390, 664], [844, 390]]) for (const kind of ["gimme", "holed"]) jobs.push({ size, kind, still: true });
for (const size of [[320, 568], [390, 664], [390, 844], [844, 390]]) for (const kind of ["holed", "wide"]) jobs.push({ size, kind, mode: "sudden" });
const only = flag("only"), todo = jobs.filter((j) => !only || `${j.size.join("x")} ${j.kind}${j.deep ? " 3D" : ""}`.includes(only)), count = todo.length;
await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (todo.length) await one(todo.shift()); }));
await site.close();
console.log(`The red word, ${count} putts. Words seen: ${[...words].join(", ")}`);
for (const f of faults) console.log(`FAIL ${f}`);
if (!faults.length) console.log("PASS the word covers neither the ball, the hole nor the end of the putt");
process.exit(faults.length ? 1 : 0);
