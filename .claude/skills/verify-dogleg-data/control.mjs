#!/usr/bin/env node
/*
 * Drives the real Dogleg Data site in headless Chrome, one user action per command.
 * `launch` starts a detached daemon that owns a static server for site/ (random port), a Chrome
 * with a throwaway profile, and the event log. Every other command connects to that Chrome.
 * State and proof live in .verify/<run-id>/. Run `control.mjs help` for the commands.
 */
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const SELF = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(SELF), "../../..");
const RUNS = path.join(ROOT, ".verify");
const VIEWPORTS = {
  desktop: { width: 1366, height: 850, deviceScaleFactor: 1 },
  phone: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};
const CHROMES = [
  process.env.CHROME_PATH, process.env.PUPPETEER_EXECUTABLE_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser",
];
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml", ".pdf": "application/pdf", ".woff2": "font/woff2",
};
const HELP = `control.mjs <command> [flags]     (--run <id> is needed only when several runs are live)
  launch [--viewport desktop|phone] [--site dir]   start server + Chrome, print the run id and URL
  doctor                                     read-only health check, exit 1 if not worth driving
  open <path>                                load a page, e.g. open /ball-flight/tool.html
  click  (--role R --name N | --css S)       real mouse click, or a finger's tap on the phone
  set    (--role R --name N | --css S) --value V   arrow keys on a slider, typing in a number box or stepper,
                                             option value or text on a select, on|off on a checkbox
  press  --key K [--times N]                 key presses on the focused element, e.g. Tab or Shift+ArrowUp
  drag   (--role R --name N | --css S) --by X,Y [--shot N]   press on the element, move X right and Y down, let go.
                                             In px, or with a % at the end in hundredths of the element's
                                             height: --by 0,22%. A finger on the phone, the mouse on
                                             desktop. --shot takes a picture before letting go
  read   --css S                             print text (or value) of every match
  expect --css S --contains T [--timeout ms] poll until visible text contains T, exit 1 if it never does
                                             add --on-screen to count only what fits the window now
  expect --url T                             same for the page URL
  shot   --name N [--full] [--now]           PNG into the run's evidence folder, once the page stops moving.
                                             --now does not wait: use it on a page that never stops, like a green in play
  snapshot --name N                          accessibility tree + URL into the evidence folder
  clipboard                                  print what a copy button put on the clipboard
  events                                     page errors, console errors and failed requests since the last open; exit 1 if any
  stop                                       close this run's Chrome and server, keep the evidence`;

const die = (msg) => { console.error("FAIL " + msg); process.exit(1); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };

function parse(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith("--")) { o._.push(argv[i]); continue; }
    const k = argv[i].slice(2);
    if (["full", "now", "on-screen"].includes(k)) o[k] = true;
    else { if (argv[i + 1] === undefined) die(`--${k} needs a value`); o[k] = argv[++i]; }
  }
  return o;
}

async function loadPuppeteer() {
  try { return (await import("puppeteer-core")).default; }
  catch { die("puppeteer-core is missing. Run: npm ci"); }
}

// ------------------------------------------------------------------ daemon
async function daemon(id, viewport, SITE) {
  const dir = path.join(RUNS, id);
  const token = crypto.randomUUID();
  const eventLog = path.join(dir, "events.jsonl");
  const log = (e) => fs.appendFileSync(eventLog, JSON.stringify({ at: new Date().toISOString(), ...e }) + "\n");
  let page;
  const server = http.createServer((req, res) => {
    const { pathname: raw, searchParams } = new URL(req.url, "http://x");
    const pathname = decodeURIComponent(raw);
    if (pathname === "/__verify") { res.end(token); return; }
    if (pathname === "/__verify/height" && searchParams.get("token") === token) {
      page.setViewport({ ...VIEWPORTS[viewport], height: Number(searchParams.get("h")) })
        .then(() => res.end("ok"), (e) => res.writeHead(500).end(String(e)));
      return;
    }
    let file = path.join(SITE, pathname);
    if (file !== SITE && !file.startsWith(SITE + path.sep)) { res.writeHead(403).end(); return; }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
      if (!pathname.endsWith("/")) { res.writeHead(307, { location: pathname + "/" }).end(); return; }
      file = path.join(file, "index.html");
    }
    const found = fs.existsSync(file);
    if (!found) file = path.join(SITE, "404.html"); // wrangler.jsonc: not_found_handling = 404-page
    res.writeHead(found ? 200 : 404, { "content-type": MIME[path.extname(file)] || "application/octet-stream", "cache-control": "no-store" });
    res.end(fs.readFileSync(file));
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${server.address().port}`;
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "verify-dogleg-"));
  const puppeteer = await loadPuppeteer();
  const executablePath = CHROMES.find((c) => c && fs.existsSync(c));
  if (!executablePath) die("no Chrome found. Set CHROME_PATH.");
  const browser = await puppeteer.launch({ executablePath, headless: true, userDataDir: profile,
    // The signup forms post to the live Buttondown list. A verification run must never subscribe anyone.
    args: ["--host-resolver-rules=MAP buttondown.com ~NOTFOUND, MAP *.buttondown.com ~NOTFOUND",
      ...(process.getuid?.() === 0 ? ["--no-sandbox"] : []), // a cloud container runs as root, as in scripts/org/check.mjs
      // A server has no mouse plugged in, so tell a desktop run it has one: hover colors and keyboard tips depend on it.
      ...(viewport === "desktop" ? ["--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4"] : [])], defaultViewport: VIEWPORTS[viewport] });
  await browser.defaultBrowserContext().overridePermissions(url, ["clipboard-read", "clipboard-write"]);
  page = (await browser.pages())[0];
  page.on("pageerror", (e) => log({ type: "pageerror", text: String(e) }));
  page.on("console", (m) => { if (m.type() === "error") log({ type: "console", text: m.text(), url: m.location()?.url }); });
  page.on("requestfailed", (r) => log({ type: "requestfailed", url: r.url(), text: r.failure()?.errorText }));
  page.on("response", (r) => { if (r.status() >= 400) log({ type: "http", status: r.status(), url: r.url() }); });
  let closing = false;
  const close = async () => {
    if (closing) return;
    closing = true;
    await browser.close().catch(() => {});
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    fs.rmSync(path.join(dir, "state.json"), { force: true });
    process.exit(0);
  };
  process.on("SIGTERM", close);
  process.on("SIGINT", close);
  browser.on("disconnected", close);
  fs.writeFileSync(path.join(dir, "state.json"), JSON.stringify({ id, pid: process.pid, token, url, viewport, site: SITE, ws: browser.wsEndpoint(), profile }, null, 2));
}

// ------------------------------------------------------------------ client
function findRun(id) {
  const live = (fs.existsSync(RUNS) ? fs.readdirSync(RUNS) : []).flatMap((d) => {
    const f = path.join(RUNS, d, "state.json");
    return fs.existsSync(f) ? [JSON.parse(fs.readFileSync(f, "utf8"))] : [];
  });
  if (id) return live.find((s) => s.id === id) || die(`run ${id} is not live`);
  if (live.length === 0) die("no live run. Start one with: control.mjs launch");
  if (live.length > 1) die(`several live runs, pass --run: ${live.map((s) => s.id).join(", ")}`);
  return live[0];
}

async function owned(run) {
  if (!alive(run.pid)) return false;
  try { return (await (await fetch(run.url + "/__verify")).text()) === run.token; } catch { return false; }
}

function selector(a) {
  if (a.css) return a.css;
  if (a.role && a.name) return `aria/${a.name}[role="${a.role}"]`;
  die("pass --css S, or --role R and --name N");
}

async function setValue(page, sel, value) {
  await page.locator(sel).setTimeout(8000).wait().catch(() => die(`not found or not visible: ${sel}`));
  const h = await page.$(sel);
  const info = await h.evaluate((e) => ({ tag: e.tagName, type: e.type, pad: /numeric|decimal/.test(e.inputMode), step: +e.step || 1, min: +e.min, max: +e.max, checked: e.checked }));
  const now = () => h.evaluate((e) => e.value);
  if (info.tag === "SELECT") {
    const v = await h.evaluate((e, want) => [...e.options].find((o) => o.value === want || o.text.trim() === want)?.value, value);
    if (v === undefined) die(`no option "${value}" in ${sel}`);
    await h.select(v);
    return now();
  }
  if (info.type === "checkbox") {
    if (!["on", "off"].includes(value)) die("a checkbox takes --value on or off");
    if (info.checked !== (value === "on")) await h.click();
    return (await h.evaluate((e) => e.checked)) ? "on" : "off";
  }
  const want = Number(value);
  if (!Number.isFinite(want)) die(`--value must be a number for ${sel}`);
  // Steppers and typed boxes on the redesigned pages are text inputs with a number pad.
  if (info.type === "number" || (info.type === "text" && info.pad)) {
    await h.click({ count: 3 });
    await page.keyboard.type(value);
    await page.keyboard.press("Tab");
  } else if (info.type === "range") {
    if (want < info.min || want > info.max) die(`${value} is outside ${info.min} to ${info.max}`);
    // A control inside an opening drawer refuses focus until the transition ends.
    let focused = false;
    for (let i = 0; i < 30 && !focused; i++) {
      await h.focus();
      focused = await h.evaluate((e) => document.activeElement === e);
      if (!focused) await sleep(100);
    }
    if (!focused) die(`${sel} never took focus (hidden or disabled?)`);
    for (let i = 0; i < 1000; i++) {
      const cur = Number(await now());
      if (Math.abs(cur - want) < info.step / 2) break;
      await page.keyboard.press(want > cur ? "ArrowRight" : "ArrowLeft");
      if (Number(await now()) === cur) die(`slider stuck at ${cur}, wanted ${want}`);
    }
  } else die(`set does not handle ${info.tag} ${info.type}`);
  const got = await now();
  if (Math.abs(Number(got) - want) >= info.step / 2) die(`wanted ${want}, control holds ${got}`);
  return got;
}

/** One pull: a finger on a phone run, the mouse on desktop. `held` runs before the release. */
async function drag(page, sel, by, touch, held) {
  const share = /%$/.test(by ?? ""), pull = (by ?? "").replace(/%$/, "").split(",").map(Number);
  if (pull.length !== 2 || !pull.every(Number.isFinite)) die("--by takes X,Y in px, or X,Y% of the element's height, e.g. --by 0,120 or --by 0,22%");
  await page.locator(sel).setTimeout(8000).wait().catch(() => die(`not found or not visible: ${sel}`));
  const h = await page.$(sel);
  await h.scrollIntoView();
  const at = await h.evaluate((e) => {
    const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height * 0.4;
    return { x, y, tall: r.height, w: innerWidth, h: innerHeight, hit: e.contains(document.elementFromPoint(x, y)) };
  });
  const [dx, dy] = pull.map((v) => (share ? v * at.tall / 100 : v));
  if (!at.hit) die(`something covers ${sel} at ${Math.round(at.x)}, ${Math.round(at.y)}`);
  if (at.x + dx < 0 || at.x + dx > at.w || at.y + dy < 0 || at.y + dy > at.h) die(`the pull leaves the window (starts at ${Math.round(at.x)}, ${Math.round(at.y)} of ${at.w} x ${at.h})`);
  const { mouse, touchscreen } = page, steps = 12;
  if (touch) await touchscreen.touchStart(at.x, at.y);
  else { await mouse.move(at.x, at.y); await mouse.down(); }
  for (let i = 1; i <= steps; i++) {
    const x = at.x + dx * i / steps, y = at.y + dy * i / steps;
    await (touch ? touchscreen.touchMove(x, y) : mouse.move(x, y));
    await sleep(16);
  }
  await held();
  await (touch ? touchscreen.touchEnd() : mouse.up());
}

// onScreen keeps the elements that fit whole inside the window, for "the phone's first screen holds the answer".
const visibleText = (page, css, onScreen = false) => page.$$eval(css, (els, whole) => els.filter((e) => {
  const r = e.getBoundingClientRect();
  return e.checkVisibility() && (!whole || (r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth));
}).map((e) => (["INPUT", "SELECT"].includes(e.tagName) ? e.value : e.innerText ?? e.textContent).trim()), onScreen);

async function client(cmd, a) {
  const run = findRun(a.run);
  const dir = path.join(RUNS, run.id);
  const evidence = path.join(dir, "evidence");
  const eventLog = path.join(dir, "events.jsonl");
  const say = (line) => { console.log(line); fs.appendFileSync(path.join(evidence, "transcript.log"), `$ ${process.argv.slice(2).join(" ")}\n${line}\n`); };

  if (cmd === "stop") {
    if (await owned(run)) {
      process.kill(run.pid, "SIGTERM");
      for (let i = 0; i < 50 && alive(run.pid); i++) await sleep(200);
      if (alive(run.pid)) die(`daemon ${run.pid} is still up after 10 s`);
    } else fs.rmSync(path.join(dir, "state.json"), { force: true }); // stale record: nothing of ours to kill
    console.log(`stopped ${run.id}. Evidence: ${path.relative(ROOT, evidence)}`);
    return;
  }
  if (!(await owned(run))) die(`run ${run.id} is stale (daemon gone or port taken). Run stop, then launch.`);
  if (cmd === "events") {
    const lines = fs.existsSync(eventLog) ? fs.readFileSync(eventLog, "utf8").trim().split("\n").filter(Boolean) : [];
    say(lines.length ? lines.join("\n") : "no errors since the last open");
    if (lines.length) process.exitCode = 1;
    return;
  }

  const puppeteer = await loadPuppeteer();
  // null: the daemon holds the viewport. Setting a phone viewport again here would reload the page.
  const browser = await puppeteer.connect({ browserWSEndpoint: run.ws, defaultViewport: null });
  try {
    const page = (await browser.pages())[0];
    if (cmd === "doctor") {
      const home = await fetch(run.url + "/");
      const same = (await home.text()) === fs.readFileSync(path.join(run.site, "index.html"), "utf8");
      say(`run ${run.id}\nurl ${run.url} (ours, HTTP ${home.status})\nserves ${run.site}: ${same}\nchrome ${await browser.version()}, ${run.viewport}\npage ${page.url()}`);
      if (home.status !== 200 || !same) die("not worth driving");
    } else if (cmd === "open") {
      if (!a._[0]?.startsWith("/")) die("open takes a path that starts with /");
      await page.goto("about:blank"); // so a URL that differs in its hash alone still loads fresh
      fs.writeFileSync(eventLog, "");
      const res = await page.goto(run.url + a._[0], { waitUntil: "load", timeout: 30000 });
      await page.waitForNetworkIdle({ idleTime: 400, timeout: 15000 }).catch(() => say("note: network still busy after 15 s"));
      say(`HTTP ${res.status()} ${page.url()} "${await page.title()}"`);
    } else if (cmd === "click") {
      const target = page.locator(selector(a)).setTimeout(8000), missed = (e) => die(`click ${selector(a)}: ${e.message}`);
      if (run.viewport === "phone") await target.setVisibility("visible").waitHandle().then((h) => h.tap()).catch(missed);
      else await target.click().catch(missed);
      await sleep(150);
      say(`clicked ${selector(a)}, now at ${page.url()}`);
    } else if (cmd === "set") {
      say(`set ${selector(a)} = ${await setValue(page, selector(a), a.value ?? die("--value is required"))}`);
    } else if (cmd === "press") {
      const keys = (a.key ?? die("--key is required")).split("+"), last = keys.pop(), times = Number(a.times ?? 1);
      if (!Number.isInteger(times) || times < 1) die("--times is a whole number from 1");
      for (const k of keys) await page.keyboard.down(k);
      for (let i = 0; i < times; i++) await page.keyboard.press(last);
      for (const k of keys) await page.keyboard.up(k);
      say(`pressed ${a.key}${times > 1 ? ` ${times} times` : ""}`);
    } else if (cmd === "drag") {
      if (a.shot !== undefined && !/^[\w-]+$/.test(a.shot)) die("--shot must be letters, digits, - or _");
      await drag(page, selector(a), a.by, run.viewport === "phone", async () => {
        if (a.shot) fs.writeFileSync(path.join(evidence, a.shot + ".png"), await page.screenshot());
      });
      say(`dragged ${selector(a)} by ${a.by}${a.shot ? `, wrote ${path.relative(ROOT, path.join(evidence, a.shot + ".png"))}` : ""}`);
    } else if (cmd === "read") {
      const t = await visibleText(page, a.css ?? die("--css is required"));
      if (!t.length) die(`nothing visible matches ${a.css}`);
      say(t.join("\n"));
    } else if (cmd === "clipboard") {
      await page.bringToFront();
      say((await page.evaluate(() => navigator.clipboard.readText())) || "(the clipboard is empty)");
    } else if (cmd === "expect") {
      const want = a.url ?? a.contains ?? die("pass --contains T with --css, or --url T");
      if (a.url === undefined && !a.css) die("--contains needs --css");
      const end = Date.now() + Number(a.timeout || 10000);
      let got;
      do {
        got = a.url !== undefined ? page.url() : (await visibleText(page, a.css, a["on-screen"])).join(" | ");
        if (got.replace(/\s+/g, " ").includes(want)) { say(`PASS ${a.css || "url"} contains "${want}": ${got.replace(/\s+/g, " ").slice(0, 300)}`); return; }
        await sleep(150);
      } while (Date.now() < end);
      say(`FAIL ${a.css || "url"} never contained "${want}". Last: ${got.replace(/\s+/g, " ").slice(0, 300) || "(nothing visible)"}`);
      process.exitCode = 1;
    } else if (cmd === "shot" || cmd === "snapshot") {
      if (!/^[\w-]+$/.test(a.name || "")) die("--name must be letters, digits, - or _");
      const file = path.join(evidence, a.name + (cmd === "shot" ? ".png" : ".aria.json"));
      if (cmd === "shot") {
        // Charts and tracers animate. Shoot until two frames match, for up to 6 s.
        // A full-page capture resizes the page and restarts chart animations, so for --full the
        // daemon sets the tall viewport once and these are normal frames.
        const height = async (h) => { if (!(await fetch(`${run.url}/__verify/height?h=${h}&token=${run.token}`)).ok) die("viewport resize failed"); };
        if (a.full) await height(await page.evaluate(() => document.documentElement.scrollHeight));
        const frame = async () => Buffer.from(await page.screenshot());
        const end = Date.now() + 6000;
        let last = await frame(), settled = Boolean(a.now);
        while (!settled && Date.now() < end) {
          await sleep(300);
          const next = await frame();
          settled = next.equals(last);
          last = next;
        }
        fs.writeFileSync(file, last);
        if (a.full) await height(VIEWPORTS[run.viewport].height);
        if (!settled) say("note: the page was still moving after 6 s");
      }
      else fs.writeFileSync(file, JSON.stringify({ url: page.url(), tree: await page.accessibility.snapshot() }, null, 1));
      say(`wrote ${path.relative(ROOT, file)}`);
    }
  } finally { await browser.disconnect(); }
}

const [cmd, ...rest] = process.argv.slice(2);
const args = parse(rest);
if (cmd === "__daemon") await daemon(args._[0], args._[1], args._[2]);
else if (cmd === "launch") {
  const viewport = args.viewport || "desktop";
  if (!VIEWPORTS[viewport]) die("--viewport is desktop or phone");
  const site = path.resolve(args.site || path.join(ROOT, "site"));
  if (!fs.existsSync(path.join(site, "index.html"))) die(`no index.html in ${site}`);
  await loadPuppeteer();
  const id = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-") + "-" + crypto.randomBytes(2).toString("hex");
  const dir = path.join(RUNS, id);
  fs.mkdirSync(path.join(dir, "evidence"), { recursive: true });
  const out = fs.openSync(path.join(dir, "daemon.log"), "a");
  const child = spawn(process.execPath, [SELF, "__daemon", id, viewport, site], { detached: true, stdio: ["ignore", out, out], cwd: ROOT });
  child.unref();
  const state = path.join(dir, "state.json");
  for (let i = 0; i < 150 && !fs.existsSync(state) && child.exitCode === null; i++) await sleep(200);
  if (!fs.existsSync(state)) { if (child.exitCode === null) child.kill("SIGTERM"); die(`daemon did not start, see ${path.relative(ROOT, dir)}/daemon.log`); }
  await sleep(50);
  const run = JSON.parse(fs.readFileSync(state, "utf8"));
  console.log(`READY run ${id} at ${run.url} (${viewport})\nevidence: .verify/${id}/evidence/`);
} else if (["doctor", "open", "click", "set", "press", "drag", "read", "expect", "clipboard", "shot", "snapshot", "events", "stop"].includes(cmd)) await client(cmd, args);
else { console.log(HELP); process.exitCode = cmd && cmd !== "help" ? 2 : 0; }
