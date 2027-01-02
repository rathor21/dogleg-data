// A browser, a clock and a pair of hands for the checks of Nine Greens. play.mjs and green3d.mjs share it.
// Everything runs on this machine: the pages, a stand-in for the score service, and no way out to the network.
import { readFileSync } from "node:fs";
import http from "node:http";
import { basename, extname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import puppeteer from "puppeteer-core";

export const KEY = "dd-nine-greens";
export const SIZES = { phone: [390, 844, true], landscape: [844, 390, true], tablet: [820, 1180, true], desktop: [1440, 900, false] };
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp" };
export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
export const flag = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };
// The site's fonts come from Google. FONTS_FROM names a folder with that stylesheet as f.css and its files, for pictures that look like the real page.
const FONTS = process.env.FONTS_FROM;
const HERE = fileURLToPath(new URL("../..", import.meta.url));

/** The checkout under test: its model, its files, and one hole of a day as the page deals it. */
export async function model(root = HERE) {
  const at = (path) => pathToFileURL(resolve(root, "site/nine-greens", path)).href;
  const G = await import(at("greens.js")), P = await import(at("pull.js")), cups = await import(at("cups.js")).catch(() => null);
  const json = (name) => JSON.parse(readFileSync(resolve(root, `site/nine-greens/data/${name}.json`), "utf8")), nines = {};
  const nine = async (name) => (nines[name] ??= await G.decodeNine(json(name)));
  const calendar = json("days"), famous = new Map(json("famous").putts.map((p) => [p.id, p]));
  const FIRST = { key: 1, from: "20261230", stimp: { regular: 10, major: 12 }, gimmeFt: { regular: 2, major: 0 }, cup: { regular: 1, major: 1 } };
  const first = ({ right, back, height, L }) => {
    const px = Math.hypot(right, back);
    return back <= 5 || px < 10 ? null : { a: -Math.atan2(right, back) * 0.6, m: Math.min(2.8 * L + 1, px / (height * 0.22) * L) };
  };
  return {
    root, G, cups, calendar, famous, nine, pullAim: P.pullAim ?? first, RULES: G.RULES ?? [FIRST, { ...FIRST, key: 2, from: "20261231" }],
    rulesFor: (day, key) => G.rulesFor?.(day, key) ?? FIRST,
    /** The holes of a game on a day: { h, ball, cup, ft }, and the shift of its level. */
    async deal(day, mode) {
      const entry = G.dayEntry(calendar, day), of = (h, m, ft) => ({ h, ball: h.putts[m].ball, cup: h.putts[m].hole, ft });
      if (mode === "practice") return { holes: (await nine("practice")).holes.map((h, k) => of(h, "regular", [8, 8, 12][k])), shift: 0 };
      if (mode === "famous") return { holes: [of((await nine(`famous-${entry.famous}`)).holes[0], "regular", famous.get(entry.famous).ft)], shift: 0 };
      const holes = (await nine(entry[mode])).holes.map((h, k) => of(h, mode, G.LENGTHS[mode][k])), last = mode === "regular" && famous.get(entry.ninth);
      if (last) holes[8] = of((await nine(`famous-${last.id}`)).holes[0], "regular", last.ft);
      return { holes, shift: last ? G.famousShift(last.ft) : 0 };
    },
  };
}

/** Local noon of a day, in milliseconds. */
export const noon = (day, hour = 12) => new Date(+day.slice(0, 4), day.slice(4, 6) - 1, +day.slice(6), hour).getTime();

/** `extra` maps a path on the site to a file of ours, to null for one that will not load, or to { late: ms } for one that is slow. */
export async function openBrowser(root = HERE, { args = [], extra = {}, port: at = 0 } = {}) {
  const site = resolve(root, "site"), server = http.createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, "http://x").pathname), late = extra[path]?.late, file = (late ? null : extra[path]) ?? resolve(site, `.${path.replace(/\/$/, "/index.html")}`);
    if (extra[path] === null) return res.writeHead(500).end();
    if (late) await sleep(late);
    let body;
    try { body = readFileSync(file); } catch { return res.writeHead(404).end(); }
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", "cache-control": "no-store" }).end(body);
  });
  await new Promise((done) => server.listen(at, "127.0.0.1", done));
  const port = server.address().port, started = {};
  /** One browser that believes in a finger, and one with a mouse. */
  const browser = (mouse) => (started[mouse] ??= puppeteer.launch({
    executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", headless: true, protocolTimeout: 120000,
    args: ["--no-proxy-server", `--host-resolver-rules=MAP doglegdata.com:80 127.0.0.1:${port}, MAP 127.0.0.1 127.0.0.1, MAP * ~NOTFOUND`, "--autoplay-policy=document-user-activation-required",
      ...(process.getuid?.() === 0 ? ["--no-sandbox"] : []), ...(mouse ? ["--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4"] : []), ...args],
  }));
  return {
    port,
    async close() { for (const b of Object.values(started)) await (await b).close(); server.close(); server.closeAllConnections(); },
    /**
     * A visitor with a browser of their own. `day` sets the clock to noon there, `kept` is what the browser remembers, `service` answers a call
     * to the score service, given its body and its path (then the page believes it is on doglegdata.com). `blocked` shuts the storage. `before` is a script for the page.
     */
    async visitor({ size = "phone", day, kept = null, service = null, blocked = false, still = false, before = "", slow = 0 } = {}) {
      const [width, height, touch] = Array.isArray(size) ? size : SIZES[size], context = await (await browser(!touch)).createBrowserContext(), page = await context.newPage();
      const v = { page, touch, width, height, errors: [], sent: [], asked: [], base: service ? "http://doglegdata.com" : `http://127.0.0.1:${port}`, close: () => context.close() };
      page.on("pageerror", (e) => v.errors.push(String(e.message ?? e)));
      page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|ERR_NAME_NOT_RESOLVED/.test(m.text())) v.errors.push(m.text()); });
      await (await page.createCDPSession()).send("Emulation.setFocusEmulationEnabled", { enabled: true }); // several pages run side by side, each as if on top
      await page.setViewport({ width, height, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 });
      if (still) await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
      await page.setRequestInterception(true);
      page.on("request", async (r) => {
        if (FONTS && /^https:\/\/fonts\./.test(r.url())) {
          const css = /googleapis/.test(r.url()), body = readFileSync(resolve(FONTS, css ? "f.css" : basename(new URL(r.url()).pathname)));
          return r.respond({ status: 200, contentType: css ? "text/css" : "font/woff2", headers: { "access-control-allow-origin": "*" }, body });
        }
        if (!/^https:\/\/scores\.doglegdata\.com/.test(r.url())) return r.continue().catch(() => {});
        const headers = { "access-control-allow-origin": v.base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "POST" };
        if (r.method() === "OPTIONS") {
          v.asked.push(new URL(r.url()).pathname); // the browser asks before it sends
          return r.respond({ status: 204, headers });
        }
        const body = JSON.parse(r.postData() ?? (await r.fetchPostData()) ?? "null");
        const { pathname } = new URL(r.url());
        v.sent.push({ path: pathname, body });
        const answer = await service?.(body, pathname);
        return r.respond(answer ? { status: 200, headers, contentType: "application/json", body: JSON.stringify(answer) } : { status: 500, headers, body: "" });
      });
      let clock = null;
      /** Moves the clock, for the page on screen and for each one opened after it. */
      v.setClock = async (ms) => {
        if (clock) await page.removeScriptToEvaluateOnNewDocument(clock);
        ({ identifier: clock } = await page.evaluateOnNewDocument((off) => {
          const Real = Date;
          window.__off = off;
          window.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [Real.now() + window.__off])); } static now() { return Real.now() + window.__off; } };
        }, ms - Date.now()));
        await page.evaluate((off) => { if ("__off" in window) window.__off = off; }, ms - Date.now());
      };
      if (day) await v.setClock(noon(day));
      if (blocked) await page.evaluateOnNewDocument(() => { for (const name of ["localStorage", "sessionStorage"]) Object.defineProperty(window, name, { get() { throw new DOMException("blocked", "SecurityError"); } }); });
      if (kept) await page.evaluateOnNewDocument((key, text) => { try { if (location.protocol !== "about:" && localStorage.getItem(key) === null && !sessionStorage.getItem("seeded")) { sessionStorage.setItem("seeded", "1"); localStorage.setItem(key, text); } } catch { /* blocked */ } }, KEY, JSON.stringify(kept));
      if (before) await page.evaluateOnNewDocument(before);
      if (slow) await page.emulateCPUThrottling(slow);
      v.open = async (query = "", { wait = true } = {}) => {
        await page.goto(`${v.base}/nine-greens/${query}`, { waitUntil: "load" });
        if (wait && await v.until(["aim", "over"]) === "aim" && /view=3d/.test(query)) await page.waitForFunction(() => window.nineView?.view === "3d", { timeout: 20000, polling: 100 }).catch(() => {}); // the tally below says when it never came
      };
      /** How many putts were hit, and how many of them with the 3D view on screen at both ends of the roll. */
      v.putts = { all: 0, deep: 0 };
      v.phase = () => page.evaluate(() => (document.querySelector("#game.is-over") ? "over" : document.querySelector("#play[data-wait]") ? "load" : document.querySelector("#play")?.dataset.phase ?? ""));
      v.until = async (phases, ms = 30000) => {
        for (const end = Date.now() + ms; Date.now() < end; await sleep(40)) { const at = await v.phase().catch(() => ""); if (phases.includes(at)) return at; }
        throw new Error(`the page never got to ${phases.join(" or ")}, it is at "${await v.phase()}"`);
      };
      v.kept = () => page.evaluate((key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } }, KEY);
      /** The words of an element a reader can see, "" when it is hidden or missing. */
      v.text = (css) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => e.innerText.trim()).join(" ").replace(/\s+/g, " "), css);
      v.words = (css) => page.evaluate((s) => document.querySelector(s)?.textContent.trim() ?? "", css); // for a screen reader, seen or not
      v.press = async (css) => {
        const el = await page.waitForSelector(css, { visible: true, timeout: 8000 });
        await (touch ? el.tap() : el.click());
      };
      v.where = () => page.evaluate(() => { const view = document.getElementById("view"), r = view.getBoundingClientRect(); return { x: r.x, y: r.y, w: view.clientWidth, h: view.clientHeight, /* whole pixels, as the page works with */ tall: innerHeight, wide: innerWidth }; });
      /**
       * A thumb or a mouse goes down on the green, travels through `points` (whole px from the start) and lets go. `held` runs before that,
       * and `there` at each point on the way. It rests a moment at each one, as a person does.
       */
      v.pull = async (points, { held = async () => {}, there = async () => {}, lift = true, steps = 6 } = {}) => {
        await page.evaluate(() => document.getElementById("play").scrollIntoView({ block: "nearest" }));
        const box = await v.where(), low = Math.max(...points.map((p) => p[1])), far = points.map((p) => p[0]);
        const from = { x: Math.round(Math.min(Math.max(box.x + box.w / 2, 6 - Math.min(...far)), box.wide - 6 - Math.max(...far))), y: Math.round(Math.max(box.y + 6, Math.min(box.y + box.h * 0.3, box.tall - 4 - low))) };
        if (from.y + low > box.tall) throw new Error(`a pull of ${low} px leaves the screen`);
        const { mouse, touchscreen } = page, go = (x, y) => (touch ? touchscreen.touchMove(x, y) : mouse.move(x, y));
        if (touch) await touchscreen.touchStart(from.x, from.y);
        else { await mouse.move(from.x, from.y); await mouse.down(); }
        let [x, y] = [0, 0];
        for (const [tx, ty] of points) {
          for (let n = 1; n <= steps; n++) { await go(from.x + Math.round(x + (tx - x) * n / steps), from.y + Math.round(y + (ty - y) * n / steps)); await sleep(12); }
          [x, y] = [tx, ty];
          for (let n = 0; n < 3; n++) { await sleep(30); await go(from.x + x, from.y + y); }
          await there([tx, ty]);
        }
        await held();
        if (lift) await (touch ? touchscreen.touchEnd() : mouse.up());
        return from;
      };
      return v;
    },
  };
}

/**
 * Plays a game as the page deals it and keeps a card of its own, so the two can be compared. The outcome of each putt comes from greens.js
 * and pullAim(), never from the page.
 */
export async function player(m, v, { day, mode = "regular", rules = m.rulesFor(day), holes = [], ball = null, strokes = 0 }) {
  const { G } = m, { holes: dealt, shift } = await m.deal(day, mode), row = mode === "major" ? "major" : "regular";
  const stimp = rules.stimp[row], cup = rules.cup[row] ?? rules.cup, gimme = rules.gimmeFt[row], extra = cup === 1 ? [] : [cup];
  const me = { day, mode, rules, shift, card: [...holes], strokes, ball, faults: [] };
  const spot = () => { const d = dealt[me.card.length]; return { ...d, ball: me.ball ?? d.ball }; };
  const line = (s) => { const dx = s.cup[0] - s.ball[0], dy = s.cup[1] - s.ball[1]; return { L: Math.hypot(dx, dy), to: Math.atan2(dy, dx), dx, dy }; };
  const rolled = (s, a, m_) => { const speed = G.dotSpeed(m_ / G.FT, stimp); return G.roll(s.h, s.ball, [speed * Math.cos(a), speed * Math.sin(a)], s.cup, stimp, ...extra); };

  /** The aim that goes in, then turned by `turn` radians and hit `pace` times as far. */
  me.want = ({ turn = 0, pace = 1 } = {}) => {
    const s = spot(), { L } = line(s), v = G.solve(s.h, s.ball, s.cup, stimp, ...extra);
    if (!v) return { a: turn, m: L * pace, L };
    return { a: Math.atan(G.breakIn(s.ball, s.cup, v) * G.IN / L) + turn, m: ((Math.hypot(...v) / G.dotSpeed(0, stimp)) ** 2 - 1) * G.FT * pace, L };
  };
  /** Whole pixels of thumb travel for an aim on a view this tall, as [x, y] on the screen. */
  me.travel = ({ a, m: dot, L }, height) => {
    const aim = (right, back) => m.pullAim({ right, back, height, L, rules }), seek = (lo, hi, low) => { for (let n = 0; n < 40; n++) { const mid = (lo + hi) / 2; if (low(mid)) lo = mid; else hi = mid; } return (lo + hi) / 2; };
    let right = 0, back = 0;
    for (let n = 0; n < 6; n++) {
      back = seek(6, 900, (y) => (aim(right, y)?.m ?? 0) < dot);
      right = seek(-400, 400, (x) => (aim(x, back)?.a ?? 0) > a);
    }
    return [-Math.round(right), Math.round(back)];
  };
  /** What a pull of these pixels does from here, by the model alone. */
  me.expect = ([x, y], height) => {
    const s = spot(), { L, to } = line(s), hit = m.pullAim({ right: -x, back: y, height, L, rules });
    return hit && rolled(s, to + hit.a, hit.m);
  };
  /** A pull that leaves the ball between two distances from the cup, in feet, or null. */
  me.leaves = (from, to, height) => {
    const { cup: at } = spot();
    for (let y = 40; y < height * 0.7; y++) for (const x of [0, 4, -4, 8, -8, 14, -14, 22, -22, 32, -32]) {
      const r = me.expect([x, y], height), feet = r && !r.holed && !r.off_green ? Math.hypot(r.lie[0] - at[0], r.lie[1] - at[1]) / G.FT : null;
      if (feet !== null && feet > from && feet < to) return { px: [x, y], feet };
    }
    return null;
  };
  /** Writes a putt on my own card. */
  me.count = (r) => {
    const s = spot();
    me.strokes++;
    const left = Math.hypot(r.lie[0] - s.cup[0], r.lie[1] - s.cup[1]) / G.FT, given = !r.holed && left <= gimme;
    if (r.holed || given || me.strokes === 9) { me.card.push(Math.min(9, me.strokes + (given ? 1 : 0))); me.strokes = 0; me.ball = null; return true; }
    me.ball = r.lie;
    return false;
  };
  me.total = () => me.card.reduce((a, b) => a + b, 0) + me.strokes;
  me.over = () => me.card.length === dealt.length;
  me.round = async (again = false) => (await v.kept())?.rounds?.[`${day}:${mode}${again ? ":again" : ""}`] ?? null;
  const say = (what) => me.faults.push(`hole ${Math.min(dealt.length, me.card.length + 1)}: ${what}`);
  me.say = say;

  /** One putt by hand, checked against the model. `keys` uses the arrow keys. Resolves once the ball has left. */
  me.putt = async ({ keys = false, again = false, check = true, held, exact = null, ...off } = {}) => {
    if (await v.page.$eval("#tale", (el) => !el.hidden)) await v.press("#tale-go");
    const want = me.want(off), height = (await v.where()).h, deep = () => v.page.evaluate(() => window.nineView?.view === "3d"), before = await deep();
    let r;
    if (keys) r = await byKeys(want);
    else {
      const px = exact ?? me.travel(want, height);
      r = me.expect(px, height);
      if (!r) throw new Error(`the pull ${px} is no putt`);
      await v.pull([[Math.round(px[0] / 2), Math.round(px[1] / 2)], px], { held: held && (() => held(want, px, height)) });
    }
    const down = me.count(r);
    if (v.putts) { v.putts.all++; if (before && await deep()) v.putts.deep++; else (v.missed ??= []).push(`${mode} hole ${me.card.length + (down ? 0 : 1)}, ${before ? "left on the way" : "not up yet"}, ${await v.page.evaluate(() => `${matchMedia("(prefers-reduced-motion: reduce)").matches ? "less motion, " : ""}${location.search} ${window.nineView?.why ?? ""}`)}`); }
    if (check) {
      await sleep(60);
      const got = await me.round(again);
      if (!got) say("the browser kept nothing after the putt");
      else if (down) { if (got.holes.map((h) => h.n).join("") !== me.card.join("")) say(`the card is ${got.holes.map((h) => h.n).join("")}, mine is ${me.card.join("")}`); }
      else if (got.strokes !== me.strokes || got.holes.length !== me.card.length) say(`the page has ${got.holes.length} holes and ${got.strokes} strokes, I have ${me.card.length} and ${me.strokes}`);
      else if (Math.hypot(got.ball[0] - r.lie[0], got.ball[1] - r.lie[1]) > (keys ? 1.5 : 0.03)) say(`the ball lies ${Math.hypot(got.ball[0] - r.lie[0], got.ball[1] - r.lie[1]).toFixed(2)} m from where the same pull puts it`);
      if (keys && !down && got?.ball) me.ball = got.ball;
    }
    return { r, down, px: null };
  };
  /** Presses until the words for a screen reader are nearest to the aim. They round, so the page's own numbers settle the outcome. */
  async function byKeys(want) {
    const s = spot(), { L, to } = line(s), press = (key) => v.page.keyboard.press(key), said = () => v.words("#aim-said");
    await v.page.focus("#view");
    await press("Enter");
    const feet = async () => Number((await said()).match(/^([\d.]+) ft/)?.[1]);
    const side = async () => {
      const w = (await said()).replace(/^[\d.]+ ft, /, ""), n = w.match(/(½|\d+½?)/), size = !n ? (/edge/i.test(w) ? 2.1 : /inside/i.test(w) ? 1 : 0) : (parseFloat(n[1]) || 0) + (n[1].includes("½") ? 0.5 : 0);
      const inches = !n || /\d (in|inches)\b/.test(w) ? size : /\bft\b|feet/.test(w) ? size * 12 : size * 4.25 + 2.125; // cups count from the edge of the hole, the rest from its middle
      return inches * (/right/i.test(w) ? -1 : 1);
    };
    const goal = Math.tan(want.a) * L / G.IN;
    for (let n = 0; n < 400 && Math.abs(await feet() - want.m / G.FT) > 0.14; n++) await press(await feet() < want.m / G.FT ? "ArrowUp" : "ArrowDown");
    let presses = 0;
    for (; presses < 400 && Math.abs(await side() - goal) > 0.8; presses++) { const way = await side() < goal; await press(way ? "ArrowLeft" : "ArrowRight"); if ((await side() < goal) !== way) break; }
    const dot = await feet(), off = await side();
    me.said = await said(); // the aim the page read out, before the strike puts other words there
    await press("Enter");
    // The model with the aim the page said. On a close call the page's own card stands, since its words are rounded.
    const r = rolled(s, to + Math.atan(off * G.IN / L), dot * G.FT), got = await me.round();
    const fell = got && got.holes.length > me.card.length;
    if (fell !== undefined && fell !== null) {
      const n = fell ? got.holes.at(-1).n : 0;
      if (fell && n === me.strokes + 1) return { ...r, holed: true };
      if (fell) return { ...r, holed: false, lie: s.cup };
      return { ...r, holed: false, lie: got.ball };
    }
    return r;
  }
  /** After a putt: waits for the ball, and goes to the next one. Returns the phase it ends in. */
  me.onward = async (down) => {
    if (!down) return v.until(["aim"]);
    await v.page.waitForSelector("#next:not([hidden])", { timeout: 30000 });
    if (mode !== "famous" && await v.text("#so-far") !== String(me.total())) say(`the sign says ${await v.text("#so-far")} putts, I count ${me.total()}`);
    await v.press("#next");
    return v.until(me.over() ? ["over"] : ["aim"]);
  };
  me.finish = async (how = () => ({})) => { while (!me.over()) { const { down } = await me.putt(how(me)); await me.onward(down); } };
  /** The result on screen against my card and the scale of this round's rules. */
  me.result = async ({ counts = true } = {}) => {
    const first = (await me.round() ?? await me.round(true))?.holes ?? [], left = first.filter((h) => !h.holed).map((h) => Math.hypot(h.x, h.y) / G.FT);
    if (mode === "famous") { if (await v.text("#level") !== String(me.total())) say(`the tile says ${await v.text("#level")}, I took ${me.total()}`); return; }
    if (await v.text("#total") !== `${me.total()} putts`) say(`the result says "${await v.text("#total")}", I count ${me.total()}`);
    const tiles = await v.page.$$eval("#card-after b", (all) => all.map((b) => b.textContent).join(""));
    if (tiles !== me.card.join("")) say(`the tiles say ${tiles}, and I took ${me.card.join("")}`);
    const most = rules.key > 2 ? 6 : Infinity, missFt = left.length ? left.reduce((a, b) => a + Math.min(most, b), 0) / left.length : null, lv = G.level(mode, me.total(), missFt, shift, ...(G.rulesFor ? [rules] : []));
    if ((await v.words("#level")) !== G.tile(lv.number)) say(`the tile says ${await v.words("#level")}, row ${rules.key} makes it ${G.tile(lv.number)}`);
    if (rules.key > 2) { // the sum behind the level, added up here
      const base = mode === "major" ? 17 : 15, miss = Math.round(10 * (missFt ?? 0)) / 10, number = Math.max(-10, Math.floor(3 * (10 * (me.total() - base) + Math.round(10 * miss)) / 10 + 0.5));
      if ((await v.words("#level")) !== G.tile(number > 30 ? null : number)) say(`the tile says ${await v.words("#level")}, and the sum makes it ${number}`);
    }
    const entry = (await v.kept())?.list?.find((e) => e.d === day && e.m === mode);
    if (counts && (!entry || entry.s.join("") !== me.card.join("") || entry.h !== (lv.number ?? 31))) say(`the record holds ${JSON.stringify(entry)}, and the round was ${me.card.join("")} at ${lv.number}`);
    if (!counts && entry) say("a round that does not count is in the record");
  };
  return me;
}

/** A hole that is down, as the browser keeps it. */
export const kept = (n) => (n === 1 ? { holed: true, x: 0, y: 0, n } : { holed: false, x: 0.2, y: 0.4, n });
/** A round under way or over, as this version keeps it. Leave `rules` out for one from the old page. */
export const roundOf = (digits, more = {}) => ({ holes: [...digits].map((d) => kept(+d)), strokes: 0, ball: null, first: null, lineUsed: false, again: false, rank: null, shot: null, ...more });
export const memoryOf = (more = {}) => ({ list: [], before: null, rounds: {}, done: {}, player: null, forget: false, colors: true, grid: true, practiced: true, leaveOut: false, tint: "white", ...more });

/** Opens the share box by one of its buttons and gives the links each app would get. The box is closed again. */
export async function shareBox(v, button) {
  await v.press(button);
  await v.page.waitForSelector("#share-box[open]", { timeout: 5000 });
  await v.page.waitForFunction(() => { const p = document.getElementById("share-picture"); return !p.checkVisibility() || p.naturalHeight; }, { timeout: 5000 }); // it loads after the box opens
  const first = await v.page.evaluate(() => ({
    said: document.getElementById("share-said").textContent, picture: document.getElementById("share-picture").checkVisibility() && document.getElementById("share-picture").naturalHeight,
    messages: decodeURIComponent(document.getElementById("share-messages").getAttribute("href")), messenger: decodeURIComponent(document.getElementById("share-messenger").getAttribute("href")),
  }));
  await v.press("#share-instagram");
  await v.page.waitForFunction(() => document.getElementById("share-picture").naturalHeight === 1920, { timeout: 5000 });
  const story = await v.page.evaluate(() => ({ link: document.getElementById("share-link").dataset.copy, note: document.getElementById("share-note").checkVisibility() }));
  await v.page.evaluate(() => new Promise((done) => { // the box grows when its picture has drawn: a tap before that lands where "Back" was
    const back = document.getElementById("share-back");
    let was = null, held = 0;
    requestAnimationFrame(function look() {
      const { x, y } = back.getBoundingClientRect(), at = `${x},${y}`;
      held = at === was ? held + 1 : 0;
      was = at;
      if (held >= 2) done();
      else requestAnimationFrame(look);
    });
  }));
  await v.press("#share-back");
  await v.press("#share-close");
  return { ...first, story };
}
