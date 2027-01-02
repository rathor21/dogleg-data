// The counter's Worker, run against SQLite in memory.
//
//   node --test workers/tally/test/worker.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import worker from "../src/worker.mjs";
import { d1 } from "./d1.mjs";

const SITE = "https://doglegdata.com";
const IP = "203.0.113.77";
const PHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15 Version/19.1 Mobile/15E148 Safari/604.1";

const setup = (over = {}) => ({ DB: d1(), LIMITER: { limit: async () => ({ success: true }) }, ...over });
const tally = (over = {}) => ({ page: "/tee-height/", source: "direct", device: "phone", events: [["use", ""]], ...over });
const rows = (env) => env.DB.db.prepare("SELECT * FROM counts ORDER BY event, detail").all().map((row) => ({ ...row }));
/** The rows as "event detail n", for tests that look at the events alone. */
const counted = (env) => rows(env).map((r) => [r.event, r.detail, r.n].filter((v) => v !== "").join(" "));

function send(env, body, { method = "POST", headers = {}, cf = { country: "US" }, ...init } = {}) {
  const request = new Request(`${SITE}/tally`, {
    method,
    headers: { origin: SITE, "content-type": "text/plain;charset=UTF-8", "user-agent": PHONE, "cf-connecting-ip": IP, ...headers },
    body: body === undefined || typeof body === "string" || body instanceof ReadableStream ? body : JSON.stringify(body),
    ...init,
  });
  return worker.fetch(Object.assign(request, { cf }), env, {});
}

test("an event becomes a daily count with its page, source, device and country", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2027-01-15T23:59:00Z") });
  const env = setup();
  const res = await send(env, tally({ source: "x/010-02", events: [["view", "/games/"]] }));
  assert.equal(res.status, 204);
  await send(env, tally({ source: "x/010-02", events: [["view", "/games/"]] }));
  t.mock.timers.tick(2 * 60_000); // past midnight UTC
  await send(env, tally({ source: "x/010-02", events: [["view", "/games/"]] }));
  const row = { event: "view", page: "/tee-height/", detail: "/games/", source: "x/010-02", device: "phone", country: "US" };
  assert.deepEqual(rows(env), [{ day: "2027-01-15", ...row, n: 2 }, { day: "2027-01-16", ...row, n: 1 }]);
});

test("the caller cannot set the day or the country", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2027-01-15T12:00:00Z") });
  const env = setup();
  await send(env, { ...tally(), day: "1999-01-01", country: "FR", n: 50 });
  assert.deepEqual(rows(env).map((r) => [r.day, r.country, r.n]), [["2027-01-15", "US", 1]]);
});

test("a country Cloudflare does not know is XX", async () => {
  const env = setup();
  for (const cf of [null, {}, { country: "" }, { country: "T1" }, { country: "us" }, { country: "USA" }]) await send(env, tally(), { cf });
  assert.deepEqual(rows(env).map((r) => [r.country, r.n]), [["XX", 6]]);
});

const GOOD = {
  visit: ["first", "same-day", "1-day", "2-7-days", "8-30-days", "31-days-up"],
  month: [""],
  view: ["", "/", "/ball-flight/tool", "/nine-greens/"],
  use: [""],
  game: ["regular start", "regular 1", "regular 9", "major start", "famous 1", "practice 3", "past 9", "again start", "sudden start", "sudden 9", "match start", "match 5"],
  feature: ["walk", "map", "mode-regular", "by-handicap"],
  share: ["link", "cite", "text", "share", "challenge"],
  out: ["x.com", "pubs.usgs.gov", "xn--golf-5qa.example"],
};
const BAD = {
  visit: ["", "yesterday", "first "],
  month: ["2027-01"],
  view: ["tee-height", "/Tee-Height/", "/a?b=1", `/${"a".repeat(80)}`],
  use: ["driver"],
  game: ["regular", "regular 0", "regular 10", "minor start", "Regular start", "regular start 4"],
  feature: ["", "Walk", "walk 3", "7ft", "a".repeat(41)],
  share: ["", "Me and you", "a".repeat(41)],
  out: ["", "localhost", "x.com/DoglegData", "https://x.com", `${"a".repeat(80)}.com`],
};
for (const event of Object.keys(GOOD)) {
  test(`${event}: takes each detail it knows and drops the rest`, async () => {
    const env = setup();
    const events = [...GOOD[event], ...BAD[event]].map((detail) => [event, detail]);
    assert.equal((await send(env, tally({ events }))).status, 204);
    assert.deepEqual(rows(env).map((r) => r.detail).sort(), [...GOOD[event]].sort());
    for (const detail of BAD[event]) assert.equal((await send(env, tally({ events: [[event, detail]] }))).status, 400, `${event} ${detail}`);
  });
}

test("a newer page's events are dropped and the known ones still count", async () => {
  const env = setup();
  const odd = [["scroll", "50"], ["toString", ""], ["constructor", ""], [["use"], ""], ["use"], ["use", "", 4], ["use", null], "use", null, 7, {}];
  assert.equal((await send(env, tally({ events: [...odd, ["use", ""], ["share", "link"]] }))).status, 204);
  assert.deepEqual(counted(env), ["share link 1", "use 1"]);
  assert.equal((await send(env, tally({ events: odd }))).status, 400);
});

test("refuses a body that is not a tally, and stores nothing", async () => {
  const env = setup();
  const bad = [
    undefined, "", "{", "null", "[]", "7", '"use"', {},
    tally({ page: "tee-height/" }), tally({ page: "/Tee/" }), tally({ page: `/${"a".repeat(80)}` }), tally({ page: "/a\n" }), tally({ page: undefined }), tally({ page: ["/"] }),
    tally({ source: "" }), tally({ source: "a b" }), tally({ source: "a".repeat(61) }), tally({ source: 7 }),
    tally({ device: "fridge" }), tally({ device: ["phone"] }),
    tally({ events: [] }), tally({ events: "use" }), tally({ events: { 0: ["use", ""], length: 1 } }), tally({ events: Array(41).fill(["use", ""]) }),
  ];
  for (const body of bad) assert.equal((await send(env, body)).status, 400, JSON.stringify(body));
  assert.deepEqual(rows(env), []);
});

test("takes the longest body the page can send", async () => {
  const env = setup();
  const events = Array.from({ length: 40 }, (_, i) => ["out", `${String(i).padStart(2, "0")}${"a".repeat(74)}.com`]);
  assert.equal((await send(env, tally({ page: `/${"a".repeat(79)}`, source: "s".repeat(60), device: "computer", events }))).status, 204);
  assert.equal(rows(env).length, 40);
});

test("repeats in one body cost one row write", async () => {
  const env = setup();
  await send(env, tally({ events: [["share", "link"], ["use", ""], ["share", "link"], ["share", "link"]] }));
  assert.deepEqual(counted(env), ["share link 3", "use 1"]);
  assert.equal(env.DB.writes, 2);
});

test("stops reading a long body that gives no length", async () => {
  let sent = 0;
  const body = new ReadableStream({
    pull(c) {
      if (++sent > 1000) return c.close();
      c.enqueue(new TextEncoder().encode(" ".repeat(1000)));
    },
  });
  const env = setup();
  assert.equal((await send(env, body, { duplex: "half" })).status, 413);
  assert.ok(sent < 20, `read ${sent} pieces`);
  assert.equal((await send(env, JSON.stringify(tally()).padEnd(4096))).status, 204);
  assert.equal((await send(env, JSON.stringify(tally()).padEnd(4097))).status, 413);
});

test("takes a POST from the site's two addresses and nothing else", async () => {
  const env = setup();
  for (const method of ["GET", "PUT", "DELETE", "OPTIONS"]) {
    const res = await send(env, undefined, { method });
    assert.equal(res.status, 405, method);
    assert.equal(res.headers.get("allow"), "POST");
  }
  for (const origin of ["null", "", "http://doglegdata.com", `${SITE}.evil.com`, `${SITE}:8443`, "https://scores.doglegdata.com"]) {
    assert.equal((await send(env, tally(), { headers: { origin } })).status, 403, origin);
  }
  assert.deepEqual(rows(env), []);
  for (const origin of [SITE, "https://www.doglegdata.com"]) assert.equal((await send(env, tally(), { headers: { origin } })).status, 204, origin);
  assert.deepEqual(counted(env), ["use 2"]);
});

test("a bot gets the same answer as a reader and is not counted", async () => {
  const env = setup();
  const bots = [
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0) Chrome/130.0",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 HeadlessChrome/130.0.0.0 Safari/537.36",
    "Mozilla/5.0 Chrome-Lighthouse", "Baiduspider+", "some CRAWLER", "Google-PageRenderer Preview",
  ];
  for (const agent of bots) assert.equal((await send(env, tally(), { headers: { "user-agent": agent } })).status, 204, agent);
  assert.deepEqual(rows(env), []);
  await send(env, tally());
  assert.deepEqual(counted(env), ["use 1"]);
});

test("past the limit it answers 429 and stores nothing, by address", async () => {
  const keys = [];
  const env = setup({ LIMITER: { limit: async ({ key }) => ({ success: keys.push(key) <= 1 }) } });
  assert.equal((await send(env, tally())).status, 204);
  assert.equal((await send(env, tally())).status, 429);
  assert.deepEqual(keys, [IP, IP]);
  assert.deepEqual(counted(env), ["use 1"]);
});

test("a missing or broken limiter lets the count through", async () => {
  for (const LIMITER of [undefined, { limit: async () => { throw new Error("no limiter on this plan"); } }]) {
    const env = setup({ LIMITER });
    assert.equal((await send(env, tally())).status, 204);
    assert.deepEqual(counted(env), ["use 1"]);
  }
});

test("a database fault answers 503, says nothing about it, and logs nothing", async (t) => {
  const lines = [];
  for (const level of ["log", "info", "warn", "error", "debug"]) t.mock.method(console, level, (...a) => lines.push(a));
  const broken = { prepare: () => ({ bind: () => ({}) }), batch: async () => { throw new Error(`fault for ${IP}`); } };
  for (const env of [setup({ DB: broken }), {}]) {
    const res = await send(env, tally());
    assert.equal(res.status, 503);
    assert.equal(await res.text(), "");
  }
  assert.deepEqual(lines, []);
});

test("the table holds nothing about who the caller is", async () => {
  const env = setup();
  await send(env, tally(), { headers: { "accept-language": "de-CH", cookie: "id=42", referer: `${SITE}/tee-height/?h=12` } });
  const stored = JSON.stringify(rows(env));
  for (const secret of [IP, "iPhone", "de-CH", "42", "h=12"]) assert.ok(!stored.includes(secret), secret);
});

test("the config keeps request logs off, which would hold the address", () => {
  const config = JSON.parse(readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, ""));
  assert.deepEqual(config.observability, { enabled: false, logs: { invocation_logs: false } });
  assert.deepEqual([config.workers_dev, config.preview_urls], [false, false]);
});
