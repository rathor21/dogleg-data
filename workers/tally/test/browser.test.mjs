// The counter from end to end: the real site in Chromium, the real Worker, SQLite for the database.
//
//   node --test workers/tally/test/browser.test.mjs
//
// The page counts only on doglegdata.com, so Chromium gets a proxy that leads every name to a server in this file. It
// answers from site/ and hands a call to /tally to the Worker. Playwright's own interception never sees what a page
// sends while it closes, which is when most counts go out. Each test reads the rows that end up in the table.
// Needs openssl, Playwright and its Chromium.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import worker from "../src/worker.mjs";
import { d1 } from "./d1.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const SITE = "https://doglegdata.com";
const FILES = fileURLToPath(new URL("../../../site", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const AGENT = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
const LAPTOP = { viewport: { width: 1280, height: 800 } };
const PHONE = { viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const TABLET = { viewport: { width: 820, height: 1180 }, screen: { width: 820, height: 1180 }, isMobile: true, hasTouch: true };
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

/** A certificate for this run. */
const keys = (() => {
  const dir = mkdtempSync(path.join(tmpdir(), "tally-"));
  try {
    const [key, cert] = ["key.pem", "cert.pem"].map((f) => path.join(dir, f));
    execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2", "-subj", "/CN=doglegdata.com", "-keyout", key, "-out", cert], { stdio: "ignore" });
    return { key: readFileSync(key), cert: readFileSync(cert) };
  } finally {
    rmSync(dir, { recursive: true });
  }
})();

/** Sends a file of the site, found as Cloudflare finds it: /ball-flight/tool is ball-flight/tool.html. */
function sendFile(pathname, res) {
  const file = [pathname, `${pathname}index.html`, `${pathname}.html`].map((p) => path.join(FILES, p)).find((f) => existsSync(f) && statSync(f).isFile());
  if (!file) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
}
const listen = (t, server) => new Promise((done) => {
  t.after(() => { server.close(); server.closeAllConnections(); });
  server.listen(0, "localhost", () => done(server.address().port));
});

/**
 * A reader's browser with its own storage, and an empty table. script says what happens to a request for tally.js:
 * nothing unusual, or "slow", or "blocked".
 */
async function reader(t, { device = LAPTOP, driven = false, script = "" } = {}) {
  const env = { DB: d1() }, faults = [];
  const site = https.createServer(keys, async (req, res) => {
    const url = new URL(req.url, `https://${req.headers.host}`);
    if (!/^(www\.)?doglegdata\.com$/.test(url.hostname)) return res.writeHead(200, { "content-type": "text/html" }).end("Another site");
    if (url.pathname.endsWith("/tally.js") && script === "blocked") return req.socket.destroy();
    if (url.pathname.endsWith("/tally.js") && script === "slow") await pause(1500);
    if (url.pathname !== "/tally") return sendFile(url.pathname, res);
    const body = Buffer.concat(await req.toArray()).toString();
    const call = new Request(url, { method: req.method, headers: req.headers, body });
    const { status } = await worker.fetch(Object.assign(call, { cf: { country: "US" } }), env);
    if (status !== 204) faults.push(`the Worker answered ${status} to ${body}`);
    res.writeHead(status).end();
  });
  const proxy = http.createServer().on("connect", (req, socket) => {
    socket.write("HTTP/1.1 200 OK\r\n\r\n");
    site.emit("connection", socket);
  });
  // The Worker takes "HeadlessChrome" for a bot. Playwright's own userAgent option does not hold while a page closes.
  const chrome = await chromium.launch({ args: [`--user-agent=${AGENT}`], proxy: { server: `http://localhost:${await listen(t, proxy)}`, bypass: "localhost" } });
  t.after(() => chrome.close());
  const context = await chrome.newContext({ reducedMotion: "reduce", ignoreHTTPSErrors: true, ...device });
  // Playwright drives this browser and says so. A reader's does not.
  if (!driven) await context.addInitScript(() => Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false }));

  /** The counts, summed over the columns nobody named, as [event, ...columns, n]. */
  const read = (columns, events) => {
    assert.deepEqual(faults, []);
    const by = ["event", ...columns].join();
    const rows = env.DB.db.prepare(`SELECT ${by}, sum(n) AS n FROM counts GROUP BY ${by} ORDER BY ${by}`).all();
    return rows.map((r) => Object.values(r)).filter(([event]) => !events || events.includes(event));
  };
  return {
    context,
    async open(url, { referer } = {}) {
      const page = await context.newPage();
      page.on("pageerror", (e) => faults.push(`page error: ${e.message}`));
      await page.goto(url.startsWith("/") ? SITE + url : url, { waitUntil: "networkidle", referer });
      return page;
    },
    /** Waits until these events have exactly these counts, up to ms. */
    async counts(events, columns, expected, ms = 6000) {
      for (let left = ms; left > 0 && JSON.stringify(read(columns, events)) !== JSON.stringify(expected); left -= 100) await pause(100);
      assert.deepEqual(read(columns, events), expected);
    },
    /** The features counted so far, as [page, name]. */
    features: () => read(["page", "detail"], ["feature"]).map(([, page, detail]) => [page, detail]),
    async nothing() {
      await pause(400);
      assert.deepEqual(read(["page", "detail"]), []);
    },
  };
}
/** The reader goes elsewhere, which sends whatever is still waiting. */
const leave = (page) => page.goto("https://example.com/");
const press = (page, selector) => page.click(selector);

// ---------------------------------------------------------------- visits and pages

test("an article view arrives while the page is still open, with where the reader came from", async (t) => {
  const r = await reader(t);
  await r.open("/ball-flight/", { referer: "https://www.google.com/" });
  await r.counts(["visit", "month", "view"], ["page", "detail", "source", "device", "country"], [
    ["month", "/ball-flight/", "", "google.com", "computer", "US", 1],
    ["view", "/ball-flight/", "", "google.com", "computer", "US", 1],
    ["visit", "/ball-flight/", "first", "google.com", "computer", "US", 1],
  ]);
});

test("a campaign link names the source of every page in that tab, and the visit counts once", async (t) => {
  const r = await reader(t);
  const page = await r.open("/ball-flight/?utm_source=X&utm_campaign=010-02", { referer: "https://t.co/abc" });
  await page.click('main a[href="tool.html"]');
  await page.waitForLoadState("networkidle");
  await leave(page);
  await r.counts(["visit", "view"], ["page", "detail", "source"], [
    ["view", "/ball-flight/", "", "x/010-02", 1],
    ["view", "/ball-flight/tool", "/ball-flight/", "x/010-02", 1],
    ["visit", "/ball-flight/", "first", "x/010-02", 1],
  ]);
});

test("a view that follows a mistyped address on our site still counts", async (t) => {
  const r = await reader(t);
  await leave(await r.open("/games/", { referer: `${SITE}/Old_Page` }));
  await r.counts(["view"], ["detail"], [["view", "", 1]]);
});

test("a tool that rewrites its address before the counter loads does not lose the campaign", async (t) => {
  const r = await reader(t, { script: "slow" });
  const page = await r.open("/weather-carry/?utm_source=reddit");
  assert.ok(!page.url().includes("utm_source"), "this tool no longer rewrites its address, so pick another for this test");
  await leave(page);
  await r.counts(["visit"], ["source"], [["visit", "reddit", 1]]);
});

test("a visit names its source in the Worker's letters", async (t) => {
  const r = await reader(t);
  const from = [
    ["/", undefined, "direct"],
    ["/?utm_source=Golf%20Digest%20%26%20Co", undefined, "golf-digest---co"],
    ["/?utm_source=", "https://www.bing.com/search", "bing.com"],
    [`/?utm_source=${"a".repeat(90)}`, undefined, "a".repeat(60)],
    ["/nine-greens/?d=20261230", "https://www.reddit.com/", "shared-game"],
    ["/nine-greens/beat/15/?d=20261230&c=222221121", "https://www.reddit.com/", "shared-game"], // goes on to the game
    ["/nine-greens/?g=abcdefghij12", "https://www.reddit.com/", "group-link"],
    ["/nine-greens/", "https://www.reddit.com/", "reddit.com"],
    ["/nine-greens/?d=20261230&utm_source=x", undefined, "x"],
    ["/games/?d=20261230", undefined, "direct"], // d= means a day in the game only
    ["/tools/", `${SITE}/`, "direct"], // a link opened in a new tab
  ];
  for (const [url, referer] of from) await leave(await r.open(url, { referer }));
  await r.counts(["visit"], ["source"], [
    ["visit", "a".repeat(60), 1], ["visit", "bing.com", 1], ["visit", "direct", 3], ["visit", "golf-digest---co", 1], ["visit", "group-link", 1], ["visit", "reddit.com", 1],
    ["visit", "shared-game", 2], ["visit", "x", 1],
  ]);
});

for (const [name, device] of Object.entries({ phone: PHONE, tablet: TABLET })) {
  test(`a ${name} counts as a ${name}, on the www address too`, async (t) => {
    const r = await reader(t, { device });
    await leave(await r.open("https://www.doglegdata.com/games/"));
    await r.counts(["view"], ["device"], [["view", name, 1]]);
  });
}

test("the counts go out at once when the reader switches to another app", async (t) => {
  const r = await reader(t);
  const page = await r.open("/games/");
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await r.counts(["view"], [], [["view", 1]], 1000);
});

test("a returning browser says how long it was away, and counts once for each calendar month", async (t) => {
  const r = await reader(t);
  const visits = {};
  for (const [day, gap, months] of [
    ["2027-01-10", "first", 1], ["2027-01-10", "same-day", 1], ["2027-01-11", "1-day", 1], ["2027-01-18", "2-7-days", 1], ["2027-01-26", "8-30-days", 1],
    ["2027-02-01", "2-7-days", 2], ["2027-03-04", "31-days-up", 3],
  ]) {
    await r.context.clock.setFixedTime(`${day}T12:00:00`);
    await leave(await r.open("/games/"));
    visits[gap] = (visits[gap] ?? 0) + 1;
    await r.counts(["month", "visit"], ["detail"], [["month", "", months], ...Object.keys(visits).sort().map((g) => ["visit", g, visits[g]])]);
  }
});

test("a page the Back button brings back from memory is one more view and no new visit", async (t) => {
  const r = await reader(t);
  const page = await r.open("/games/");
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
  await leave(page);
  await r.counts(["view", "visit"], [], [["view", 2], ["visit", 1]]);
});

test("a page Chrome loads early counts when the reader opens it", async (t) => {
  const r = await reader(t);
  await r.context.addInitScript(() => Object.defineProperty(document, "prerendering", { value: true }));
  const page = await r.open("/games/");
  await pause(3500);
  await r.nothing();
  await page.evaluate(() => document.dispatchEvent(new Event("prerenderingchange")));
  await r.counts(["visit", "view"], [], [["view", 1], ["visit", 1]]);
});

const HOPS = /^nine-greens\/beat\/[^/]+\/index\.html$/; // these send the reader on to the game before anything loads. The next test has them
test("every page of the site counts its view", async (t) => {
  const r = await reader(t);
  const pages = readdirSync(FILES, { recursive: true }).filter((f) => f.endsWith(".html") && f !== "404.html" && !HOPS.test(f)).map((f) => `/${f.replace(/(index)?\.html$/, "")}`).sort();
  assert.ok(pages.length > 30, "found too few pages");
  for (const page of pages) await leave(await r.open(page));
  await r.counts(["view"], ["page"], pages.map((page) => ["view", page, 1]));
});

test("a shared score counts as one view of the game, and its own page as none", async (t) => {
  const hops = readdirSync(FILES, { recursive: true }).filter((f) => HOPS.test(f));
  assert.ok(hops.length > 50, "found too few pages");
  for (const f of hops) assert.match(readFileSync(path.join(FILES, f), "utf8"), /location\.replace\("\/nine-greens\/" \+ location\.search/, f);
  const r = await reader(t);
  const page = await r.open("/nine-greens/beat/15/?d=20270102&c=212122212");
  await page.waitForURL(/\/nine-greens\/\?d=/);
  await leave(page);
  await r.counts(["view"], ["page"], [["view", "/nine-greens/", 1]]);
});

// ---------------------------------------------------------------- what the reader does

test("a tool counts as used once, on the reader's first change", async (t) => {
  const r = await reader(t);
  const look = await r.open("/make-putt/");
  await look.evaluate(() => document.querySelector("#hcp input").dispatchEvent(new Event("input", { bubbles: true }))); // a script, not a hand
  await leave(look);
  await r.counts(["view", "use"], [], [["view", 1]]);
  const page = await r.open("/make-putt/");
  await press(page, '#hcp [data-step="1"]');
  await press(page, '#hcp [data-step="1"]');
  await page.fill("#hcp input", "9");
  await leave(page);
  await r.counts(["view", "use"], ["page"], [["use", "/make-putt/", 1], ["view", "/make-putt/", 2]]);
  const typed = await r.open("/make-putt/");
  await typed.fill("#hcp input", "9");
  await leave(typed);
  await r.counts(["use"], ["page"], [["use", "/make-putt/", 2]]);
});

test("a copy click counts as a share, and the link leaves the campaign behind", async (t) => {
  const r = await reader(t);
  await r.context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: SITE });
  const copied = [
    ["?h=12&utm_source=x&b=a%20b+c&utm_campaign=010-02&tally=on", "?h=12&b=a%20b+c"],
    ["?utm_source=x", ""],
    ["?h=+2&&b=%7E&utmost=1&c", "?h=+2&&b=%7E&utmost=1&c"], // no tags: the same to the last byte
    ["", ""],
  ];
  for (const [search, expected] of copied) {
    const page = await r.open(`/ball-flight/${search}`);
    await press(page, '[data-copy="link"]');
    await page.waitForFunction(() => document.querySelector('[data-copy="link"]').textContent === "Copied");
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), `${SITE}/ball-flight/${expected}`);
    await leave(page);
  }
  const page = await r.open("/ball-flight/");
  await press(page, '[data-copy="cite"]');
  await leave(page);
  const cite = await r.open("/cite/");
  await press(cite, "[data-copy]");
  await leave(cite);
  await r.counts(["share"], ["page", "detail"], [["share", "/ball-flight/", "cite", 1], ["share", "/ball-flight/", "link", 4], ["share", "/cite/", "text", 1]]);
});

test("a burst of clicks goes out in bodies the Worker takes", async (t) => {
  const r = await reader(t);
  const page = await r.open("/ball-flight/");
  await page.evaluate(() => { for (let i = 0; i < 90; i++) document.querySelector('[data-copy="cite"]').click(); });
  await leave(page);
  await r.counts(["share"], ["detail"], [["share", "cite", 90]]);
});

test("a click to another site counts by its host, and links inside the site do not", async (t) => {
  const r = await reader(t);
  const page = await r.open("/games/");
  await page.click('footer a[href*="linkedin.com"]');
  await page.waitForURL(/linkedin/);
  const next = await r.open("/games/");
  await next.click('footer a[href="../tools/"]');
  await next.waitForURL(/tools/);
  await leave(next);
  await r.counts(["out"], ["page", "detail"], [["out", "/games/", "linkedin.com", 1]]);
});

// ---------------------------------------------------------------- the game

const TODAY = "2027-06-10T12:00:00";
/** Putts until the hole is done. Enter shows the line at the cup and Enter again hits it. */
async function playHole(page) {
  for (let putt = 0; putt < 12 && await page.locator("#next").isHidden(); putt++) {
    await page.waitForFunction(() => ["aim", "rest"].includes(document.getElementById("play").dataset.phase));
    if (await page.locator("#play").getAttribute("data-phase") === "aim") {
      await page.press("#view", "Enter");
      await page.press("#view", "Enter");
    }
    await pause(200);
  }
  assert.ok(await page.locator("#next").isVisible(), "the hole never ended");
}
async function game(r, url) {
  await r.context.clock.setFixedTime(TODAY);
  const page = await r.open(url);
  await page.waitForFunction(() => document.getElementById("play").dataset.phase !== "load");
  return page;
}

test("a hole of the game counts the start and the hole, and no score", async (t) => {
  const r = await reader(t);
  const page = await game(r, "/nine-greens/");
  await playHole(page);
  await press(page, "#next");
  await leave(page);
  await r.counts(["game"], ["page", "detail"], [["game", "/nine-greens/", "regular 1", 1], ["game", "/nine-greens/", "regular start", 1]]);
  const back = await game(r, "/nine-greens/"); // the round goes on where it was, so it does not start again
  await playHole(back);
  await leave(back);
  await r.counts(["game"], ["detail"], [["game", "regular 1", 1], ["game", "regular 2", 1], ["game", "regular start", 1]]);
});

test("each feature of the game counts once a page load, by its name alone", async (t) => {
  const r = await reader(t, { device: PHONE });
  const page = await game(r, "/nine-greens/?r=2"); // the second putt is long enough to walk
  await press(page, "#mini");
  await press(page, "#back");
  await press(page, "#mini"); // twice is once
  await press(page, "#back");
  await press(page, "#walk");
  await page.waitForFunction(() => document.getElementById("walk").classList.contains("is-back"));
  await page.evaluate(() => document.getElementById("trophies").click()); // a script is no player
  await page.evaluate(() => document.querySelector("#play").insertAdjacentHTML("beforeend", '<button type="button" class="nameless" style="position:absolute;z-index:9;left:50%;top:50%;width:60px;height:44px">x</button>'));
  await page.evaluate(() => document.getElementById("yours").close());
  await press(page, ".nameless");
  await leave(page);
  await r.counts(["feature"], ["page", "detail"], [["feature", "/nine-greens/", "back", 1], ["feature", "/nine-greens/", "map", 1], ["feature", "/nine-greens/", "walk", 1]]);
  const again = await game(r, "/nine-greens/?r=2");
  await press(again, "#mini");
  await leave(again);
  await r.counts(["feature"], ["detail"], [["feature", "back", 1], ["feature", "map", 2], ["feature", "walk", 1]]);
});

test("a player who leaves the score out has no button counted from then on, on any page of the game", async (t) => {
  const r = await reader(t, { device: PHONE });
  const page = await game(r, "/nine-greens/?r=2");
  await press(page, "#mini");
  await press(page, "#back");
  await page.evaluate(() => { const box = document.querySelector("[data-leave-out]"); if (!box.checked) box.click(); });
  await press(page, "#walk");
  await leave(page);
  const how = await r.open("/nine-greens/how/");
  await press(how, "#by-handicap > summary");
  await leave(how);
  const tool = await r.open("/tee-height/"); // the box is the game's
  await press(tool, "main details[id] > summary");
  await leave(tool);
  await pause(400);
  const got = r.features();
  assert.deepEqual(got.filter(([page]) => page !== "/tee-height/"), [["/nine-greens/", "back"], ["/nine-greens/", "map"]]);
  assert.equal(got.length, 3);
});

test("a fold counts when it opens, and a copy button stays a share", async (t) => {
  const r = await reader(t);
  const page = await r.open("/nine-greens/how/");
  await press(page, "#by-handicap > summary");
  await press(page, '[data-copy="cite"]');
  await leave(page);
  await r.counts(["feature", "share"], ["detail"], [["feature", "by-handicap", 1], ["share", "cite", 1]]);
});

test("practice on any day, another day and a replay each count as their own kind", async (t) => {
  const r = await reader(t);
  await leave(await playOne("/nine-greens/?m=practice&d=20270609"));
  await leave(await playOne("/nine-greens/?d=20270609"));
  const page = await game(r, "/nine-greens/");
  for (let hole = 1; hole <= 9; hole++) {
    await playHole(page);
    await press(page, "#next");
  }
  await press(page, "#more > summary"); // the replay stands in the fold
  await press(page, "#again");
  await page.waitForFunction(() => document.getElementById("play").dataset.phase === "aim");
  await playHole(page);
  await leave(page);
  await r.counts(["game"], ["detail"], [
    ["game", "again 1", 1], ["game", "again start", 1], ["game", "past 1", 1], ["game", "past start", 1], ["game", "practice 1", 1], ["game", "practice start", 1],
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((hole) => ["game", `regular ${hole}`, 1]), ["game", "regular start", 1],
  ]);
  async function playOne(url) {
    const one = await game(r, url);
    await playHole(one);
    return one;
  }
});

test("an example round and a player who leaves the score out are not counted", async (t) => {
  const r = await reader(t);
  const example = await game(r, "/nine-greens/?r=21");
  await playHole(example);
  await leave(example);
  const done = await game(r, "/nine-greens/?r=212121212");
  await done.evaluate(() => { for (const box of document.querySelectorAll("[data-leave-out]")) if (!box.checked) box.click(); });
  await leave(done);
  const page = await game(r, "/nine-greens/");
  await playHole(page);
  await leave(page);
  await r.counts(["view", "game"], ["page"], [["view", "/nine-greens/", 3]]);
});

const WIDE = Array(9).fill("Shift+ArrowLeft");
/** One putt of Sudden Death and its roll. The keys aim it: Enter alone is straight at the cup. */
async function putt(page, ...keys) {
  const at = (...phases) => page.waitForFunction((phases) => phases.includes(document.getElementById("play").dataset.phase), phases);
  await at("aim");
  for (const key of [...keys, "Enter"]) await page.press("#view", key);
  await at("aim", "over");
}

test("today's run of Sudden Death counts once, at its first putt, and the run after it does not", async (t) => {
  const r = await reader(t);
  const page = await game(r, "/nine-greens/?m=sudden");
  await putt(page, "Enter");
  await putt(page, "Shift+ArrowRight", "Shift+ArrowRight", "ArrowUp"); // these two go in on TODAY's run
  await page.reload({ waitUntil: "networkidle" }); // and it goes on at the third
  await putt(page, ...WIDE);
  await press(page, "#run-again");
  await putt(page, ...WIDE);
  await leave(page);
  await r.counts(["feature", "game"], ["page", "detail"], [
    ["feature", "/nine-greens/", "run-again", 1], ["feature", "/nine-greens/", "todays-run", 1],
    ["game", "/nine-greens/", "sudden 1", 1], ["game", "/nine-greens/", "sudden 2", 1], ["game", "/nine-greens/", "sudden start", 2],
  ]);
});

test("today's run is not counted for a player who leaves the score out", async (t) => {
  const r = await reader(t);
  const page = await game(r, "/nine-greens/?m=sudden");
  await page.evaluate(() => document.querySelector("[data-leave-out]").click());
  await putt(page, ...WIDE);
  await leave(page);
  await r.counts(["view", "feature", "game"], ["page"], [["view", "/nine-greens/", 1]]);
});

test("a share from the game on a phone counts, though the game keeps that click to itself", async (t) => {
  const r = await reader(t, { device: PHONE });
  await r.context.addInitScript(() => { navigator.share = async () => {}; });
  const page = await game(r, "/nine-greens/?r=212121212");
  await page.tap("#share");
  await leave(page);
  await r.counts(["share"], ["page", "detail", "device"], [["share", "/nine-greens/", "share", "phone", 1]]);
});

// ---------------------------------------------------------------- when it must not count, and must not get in the way

test("?tally=off stops this browser on every page until ?tally=on", async (t) => {
  const r = await reader(t);
  await leave(await r.open("/?tally=off"));
  const page = await r.open("/make-putt/");
  await press(page, '#hcp [data-step="1"]');
  await press(page, '[data-copy="link"]');
  await leave(page);
  await r.nothing();
  await leave(await r.open("/games/?tally=on"));
  await r.counts(["visit", "view"], ["page"], [["view", "/games/", 1], ["visit", "/games/", 1]]);
});

test("the button on the About page does the same, from the moment of the click", async (t) => {
  const r = await reader(t);
  const page = await r.open("/about/");
  const button = page.locator("[data-tally-off]");
  assert.equal(await button.textContent(), "Stop counting this browser");
  await button.click();
  assert.equal(await button.textContent(), "Count this browser again");
  await leave(page);
  await leave(await r.open("/games/"));
  await r.nothing();
  const again = await r.open("/about/");
  assert.equal(await again.locator("[data-tally-off]").textContent(), "Count this browser again");
  await again.locator("[data-tally-off]").click();
  await leave(again);
  await leave(await r.open("/games/"));
  await r.counts(["view"], ["page"], [["view", "/games/", 1]]);
});

test("a copy of the site on another address sends nothing, and the button still works there", async (t) => {
  const calls = [];
  const server = http.createServer((req, res) => {
    if (req.method !== "GET") calls.push(`${req.method} ${req.url}`);
    sendFile(new URL(req.url, "http://x").pathname, res);
  });
  const home = `http://localhost:${await listen(t, server)}`;
  const r = await reader(t);
  const page = await r.open(`${home}/make-putt/?utm_source=x`);
  await press(page, '#hcp [data-step="1"]');
  await press(page, '[data-copy="link"]');
  await page.goto(`${home}/about/`);
  await page.locator("[data-tally-off]").click();
  assert.equal(await page.locator("[data-tally-off]").textContent(), "Count this browser again");
  await leave(page);
  await r.nothing();
  assert.deepEqual(calls, []);
});

test("a browser that a script drives sends nothing", async (t) => {
  const r = await reader(t, { driven: true });
  const page = await r.open("/make-putt/");
  await press(page, '#hcp [data-step="1"]');
  await leave(page);
  await r.nothing();
});

test("with storage blocked every visit counts as a first one and the tool works", async (t) => {
  const r = await reader(t);
  await r.context.addInitScript(() => {
    for (const name of ["localStorage", "sessionStorage"]) Object.defineProperty(window, name, { get() { throw new DOMException("blocked", "SecurityError"); } });
  });
  for (let i = 0; i < 2; i++) {
    const page = await r.open("/make-putt/");
    await press(page, '#hcp [data-step="1"]');
    assert.equal(await page.inputValue("#hcp input"), "16");
    await leave(page);
  }
  await r.counts(["visit", "view", "use"], ["detail"], [["use", "", 2], ["view", "", 2], ["visit", "first", 2]]);
});

test("a tool and the game work when a blocker stops the counter's file", async (t) => {
  const r = await reader(t, { script: "blocked" });
  const page = await r.open("/make-putt/");
  await press(page, '#hcp [data-step="1"]');
  assert.equal(await page.inputValue("#hcp input"), "16");
  await playHole(await game(r, "/nine-greens/"));
  await r.nothing();
});
