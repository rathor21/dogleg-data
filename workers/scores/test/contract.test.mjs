// 023 done contract: the score service behind "You vs. everyone". Written by the evaluator.
// See analysis/023-nine-greens/CONTRACT.md, "The score service", and SPEC_2.md, section 3.
// Changes for SPEC_2.md are the service builder's proposal, for the evaluator to accept or change.
//
//   node --test workers/scores/test/contract.test.mjs
//
// The Worker's own code runs here against a real SQLite database behind D1's calls. No network.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import worker from "../src/worker.mjs";

const HERE = new URL("..", import.meta.url);
const MIGRATIONS = fileURLToPath(new URL("migrations/", HERE));

function d1() {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync(MIGRATIONS).filter((n) => n.endsWith(".sql")).sort()) db.exec(readFileSync(MIGRATIONS + f, "utf8"));
  const statement = (sql, args = []) => {
    const go = () => {
      const s = db.prepare(sql);
      if (/^\s*(select|with)\b|\breturning\b/i.test(sql)) return { success: true, results: s.all(...args), meta: { changes: 0 } };
      const r = s.run(...args);
      return { success: true, results: [], meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
    };
    return {
      go,
      bind: (...a) => statement(sql, a),
      run: async () => go(),
      all: async () => go(),
      first: async (col) => { const row = go().results[0] ?? null; return row && col ? row[col] : row; },
      raw: async () => go().results.map((r) => Object.values(r)),
    };
  };
  return {
    db,
    prepare: (sql) => statement(sql),
    exec: async (sql) => { db.exec(sql); },
    batch: async (list) => {
      db.exec("BEGIN");
      try { const out = list.map((s) => s.go()); db.exec("COMMIT"); return out; } catch (e) { db.exec("ROLLBACK"); throw e; }
    },
  };
}

const ymd = (days = 0) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10).replaceAll("-", "");
const round = (over = {}) => ({ day: ymd(), mode: "regular", scores: [1, 2, 1, 2, 2, 1, 2, 4, 1], player: "p".repeat(22), ...over });
const id = (i) => `player-${String(i).padStart(20, "0")}`;
const ip = "203.0.113.77";

function setup(over = {}) {
  return { DB: d1(), LIMITER: { limit: async () => ({ success: true }) }, ...over };
}
async function call(env, body, { origin = "https://doglegdata.com", method = "POST", path = "/round", raw, cookie } = {}) {
  const headers = { "content-type": "application/json", "cf-connecting-ip": ip };
  if (origin) headers.origin = origin;
  if (cookie) headers.cookie = cookie;
  const init = { method, headers };
  if (method === "POST") init.body = raw ?? JSON.stringify(body);
  const waits = [];
  const res = await worker.fetch(new Request(`https://scores.doglegdata.com${path}`, init), env, { waitUntil: (p) => waits.push(p), passThroughOnException() {} });
  await Promise.all(waits);
  return res;
}
async function tick(env) {
  const waits = [];
  await worker.scheduled({ cron: "* * * * *", scheduledTime: Date.now() }, env, { waitUntil: (p) => waits.push(p) });
  await Promise.all(waits);
}
const dump = (env) => {
  const names = env.DB.db.prepare("select name from sqlite_master where type = 'table' and name not like 'sqlite_%'").all();
  return JSON.stringify(names.map(({ name }) => env.DB.db.prepare(`select * from "${name}"`).all()));
};
/** A browser that keeps the service's cookie. Returns each answer's JSON. */
function browser(env) {
  let cookie;
  return async (body, opts = {}) => {
    const res = await call(env, body, { cookie, ...opts });
    const set = res.headers.get("set-cookie");
    if (set) cookie = /max-age=0/i.test(set) ? undefined : set.split(";")[0];
    assert.equal(res.status, 200);
    return res.json();
  };
}
const forget = { path: "/forget" };
/** The day's totals, as the next player's answer gives them. */
async function totals(env, over = {}) {
  await tick(env);
  const res = await call(env, round({ player: `probe-${"x".repeat(16)}`, ...over }));
  assert.equal(res.status, 200);
  return res.json();
}

test("a round is stored and the day's totals come back after the job runs", async () => {
  const env = setup();
  for (let i = 0; i < 3; i++) assert.equal((await call(env, round({ player: id(i) }))).status, 200);
  assert.equal((await call(env, round({ player: id(3), scores: [2, 2, 2, 2, 2, 2, 2, 2, 2] }))).status, 200);
  const t = await totals(env);
  assert.equal(t.rounds, 4);
  assert.deepEqual(t.totals, { 16: 3, 18: 1 });
  assert.deepEqual(t.one_putts, [3, 0, 3, 0, 0, 3, 0, 0, 3]);
});

test("the first player of a day gets an empty day, not an error", async () => {
  const res = await call(setup(), round());
  assert.equal(res.status, 200);
  const t = await res.json();
  assert.ok(t.rounds === 0 || t.rounds === 1);
  assert.equal(t.one_putts.length, 9);
});

test("the same player twice stores one round, the first", async () => {
  const env = setup();
  await call(env, round());
  assert.equal((await call(env, round({ scores: Array(9).fill(9) }))).status, 200);
  await tick(env);
  await call(env, round({ scores: Array(9).fill(8) })); // and again once the first has been counted
  const t = await totals(env);
  assert.deepEqual([t.rounds, t.totals], [1, { 16: 1 }]);
});

test("the job can run again, and run late, without counting a round twice", async () => {
  const env = setup();
  await call(env, round({ player: id(1) }));
  await tick(env); await tick(env);
  await call(env, round({ player: id(2) }));
  await Promise.all([tick(env), tick(env)]);
  assert.equal((await totals(env)).rounds, 2);
});

test("days and modes are counted apart", async () => {
  const env = setup();
  await call(env, round({ player: id(1) }));
  await call(env, round({ player: id(1), mode: "major" }));
  await call(env, round({ player: id(1), day: ymd(-1) }));
  await call(env, round({ player: id(2), mode: "major" }));
  for (const i of [2, 3]) await call(env, round({ player: id(i), day: ymd(-1) }));
  assert.equal((await totals(env, { mode: "major" })).rounds, 2);
  assert.equal((await totals(env, { day: ymd(-1) })).rounds, 3);
  assert.equal((await totals(env)).rounds, 1);
});

test("a player's request does not read every round", async () => {
  const env = setup();
  const seen = [];
  const { prepare } = env.DB;
  for (let i = 0; i < 40; i++) await call(env, round({ player: id(i) }));
  await tick(env);
  env.DB.prepare = (sql) => {
    const wrap = (s) => ({ ...s, bind: (...a) => wrap(s.bind(...a)), go: () => { const r = s.go(); seen.push(r.results.length); return r; },
      run: async () => { const r = await s.run(); seen.push(r.results.length); return r; },
      all: async () => { const r = await s.all(); seen.push(r.results.length); return r; } });
    assert.doesNotMatch(sql, /\b(count|sum|group_concat|json_group_array)\s*\(|\bgroup\s+by\b/i, "the request adds up rounds itself");
    return wrap(prepare(sql));
  };
  assert.equal((await call(env, round({ player: id(99) }))).status, 200);
  assert.ok(Math.max(0, ...seen) <= 2, `read ${Math.max(...seen)} rows`);
});

for (const [why, over] of [
  ["two days ago", { day: ymd(-2) }], ["two days ahead", { day: ymd(2) }], ["no such day", { day: "20270230" }],
  ["a day with dashes", { day: new Date().toISOString().slice(0, 10) }], ["a day as a number", { day: Number(ymd()) }],
  ["practice", { mode: "practice" }], ["an unknown mode", { mode: "toString" }], ["no mode", { mode: undefined }],
  ["eight holes", { scores: Array(8).fill(2) }], ["ten holes", { scores: Array(10).fill(2) }],
  ["a zero", { scores: [0, 2, 2, 2, 2, 2, 2, 2, 2] }], ["a ten", { scores: [10, 2, 2, 2, 2, 2, 2, 2, 2] }],
  ["half a putt", { scores: [1.5, 2, 2, 2, 2, 2, 2, 2, 2] }], ["text scores", { scores: Array(9).fill("2") }],
  ["scores as text", { scores: "222222222" }], ["one hole in the regular nine", { scores: [2] }],
  ["nine holes in a famous putt", { mode: "famous" }], ["no holes in a famous putt", { mode: "famous", scores: [] }], ["a mode list", { mode: ["regular"] }],
  ["no player", { player: undefined }], ["a short player", { player: "abc" }], ["a long player", { player: "a".repeat(65) }],
  ["a player with markup", { player: "<script>alert(1)</script>" }], ["a player list", { player: ["p".repeat(22)] }],
]) {
  test(`refuses ${why}`, async () => {
    const env = setup();
    const before = dump(env);
    assert.equal((await call(env, round(over))).status, 400);
    assert.equal(dump(env), before);
  });
}

test("refuses a body that is not a small JSON object", async () => {
  for (const raw of ["", "{", "null", "[]", "7", JSON.stringify(round({ pad: "x".repeat(5000) }))]) {
    const s = (await call(setup(), null, { raw })).status;
    assert.ok(s === 400 || s === 413, `${raw.slice(0, 20)} gave ${s}`);
  }
});

test("yesterday and tomorrow are fine: the player's date is local", async () => {
  for (const d of [-1, 1]) assert.equal((await call(setup(), round({ day: ymd(d) }))).status, 200);
});

test("a famous putt has one score, and its totals have one hole", async () => {
  const env = setup();
  for (const [i, n] of [1, 1, 3].entries()) assert.equal((await call(env, round({ player: id(i), mode: "famous", scores: [n] }))).status, 200);
  await call(env, round({ player: id(1) }));
  const t = await totals(env, { mode: "famous", scores: [2] });
  assert.deepEqual([t.rounds, t.totals, t.one_putts], [3, { 1: 2, 3: 1 }, [2]]);
  assert.deepEqual(t.yours, [2]);
  assert.equal((await totals(env)).one_putts.length, 9);
});

test("the answer says whether the round counted, which one stands, and the player's past", async () => {
  const env = setup();
  const send = browser(env);
  const first = await send(round());
  assert.deepEqual([first.counted, first.yours, first.history], [true, round().scores, [[ymd(), "regular", "121221241"]]]);
  const again = await send(round({ scores: Array(9).fill(2) }));
  assert.deepEqual([again.counted, again.yours, again.history], [false, round().scores, first.history]);
  await call(env, round({ player: id(7), scores: Array(9).fill(5) }));
  await send(round({ day: ymd(-1), mode: "famous", scores: [3] }));
  const last = await send(round({ day: ymd(1), mode: "major" }));
  assert.deepEqual(last.history, [[ymd(1), "major", "121221241"], [ymd(), "regular", "121221241"], [ymd(-1), "famous", "3"]]);
});

test("the history stops at the newest 400 rounds", async (t) => {
  const env = setup();
  const send = browser(env);
  const start = Date.now();
  t.mock.timers.enable({ apis: ["Date"], now: start });
  let last;
  for (let d = 0; d < 402; d++) {
    t.mock.timers.setTime(start + d * 864e5);
    last = await send(round());
  }
  assert.equal(last.history.length, 400);
  assert.equal(last.history[0][0], ymd());
  assert.equal(last.history[399][0], ymd(-399));
});

test("the cookie keeps the player: private to the service, 400 days, renewed", async () => {
  const env = setup();
  const player = round().player;
  for (const n of [1, 2]) {
    const set = (await call(env, round(), n === 2 ? { cookie: `x=1; ${(await call(env, round())).headers.get("set-cookie").split(";")[0]}` } : {})).headers.get("set-cookie");
    assert.ok(set.split(";")[0].endsWith(`=${player}`));
    for (const rule of [/;\s*HttpOnly/i, /;\s*Secure/i, /;\s*SameSite=Lax/i, /;\s*Path=\/(;|$)/i, /;\s*Max-Age=34560000/i]) assert.match(set, rule);
    assert.doesNotMatch(set, /domain=/i);
  }
});

test("the cookie wins over the body's player, on both paths", async () => {
  const env = setup();
  const send = browser(env);
  await send(round({ player: id(1) }));
  await call(env, round({ player: id(2) }));
  // Browser storage was cleared, so the page made a new id. A bad one or none is fine too.
  for (const player of [id(2), "bad", undefined]) {
    const a = await send(round({ player, scores: Array(9).fill(3) }));
    assert.deepEqual([a.counted, a.yours], [false, round().scores]);
  }
  assert.deepEqual(await send({ player: id(2) }, forget), { forgotten: 1 });
  assert.equal((await (await call(env, round({ player: id(2) }))).json()).counted, false, "the other player's round is still there");
});

test("forget deletes the player's rounds, clears the cookie, and keeps the day's totals", async () => {
  const env = setup();
  const player = id(1);
  await call(env, round({ player }));
  await call(env, round({ player, mode: "major" }));
  await call(env, round({ player: id(2) }));
  await tick(env);
  const res = await call(env, { player }, forget);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("set-cookie"), /=;.*max-age=0/i);
  assert.deepEqual(await res.json(), { forgotten: 2 });
  assert.ok(!dump(env).includes(player));
  assert.ok(dump(env).includes(id(2)));
  assert.deepEqual(await (await call(env, { player }, forget)).json(), { forgotten: 0 });
  assert.equal((await totals(env)).rounds, 2);
});

test("a round after a forget is counted once, and so is the one forgotten before the job ran", async () => {
  for (const ranFirst of [true, false]) {
    const env = setup();
    await call(env, round({ player: id(1), scores: Array(9).fill(1) }));
    await call(env, round({ player: id(2), scores: Array(9).fill(2) })); // the newest row
    if (ranFirst) await tick(env);
    await call(env, { player: id(2) }, forget);
    await call(env, round({ player: id(3), scores: Array(9).fill(3) }));
    await tick(env);
    assert.deepEqual((await totals(env)).totals, { 9: 1, 18: 1, 27: 1 }, ranFirst ? "job, forget" : "forget, job");
  }
});

test("forget refuses what round refuses", async () => {
  const env = setup();
  await call(env, round());
  const before = dump(env);
  for (const body of [{}, { player: "abc" }, { player: [round().player] }, null]) assert.equal((await call(env, body, forget)).status, 400);
  assert.equal((await call(env, round(), { ...forget, origin: "https://example.com" })).status, 403);
  assert.equal((await call(env, null, { ...forget, method: "GET" })).status, 405);
  assert.equal((await call({ ...env, LIMITER: { limit: async () => ({ success: false }) } }, round(), forget)).status, 429);
  assert.equal(dump(env), before);
});

test("no answer or error says a player's id", async () => {
  const env = setup();
  const player = round().player;
  const bad = () => { throw new Error(`D1_ERROR: ${player}`); };
  const broken = setup({ DB: { prepare: bad, batch: bad, exec: bad } });
  for (const [e, body, opts] of [
    [env, round()], [env, round()], [env, round({ player: id(2) })], [env, round({ mode: "x" })], [env, { player: `${player}!` }, forget],
    [broken, round()], [broken, round(), forget], [env, round(), { path: `/${player}` }], [env, round(), forget],
  ]) {
    const res = await call(e, body, opts);
    assert.ok(!(await res.text()).includes(player));
    for (const [name, value] of res.headers) if (name !== "set-cookie") assert.ok(!value.includes(player), name);
    if (body.player !== player || !res.ok) assert.ok(!(res.headers.get("set-cookie") ?? "").includes(player), "another player's cookie");
  }
});

test("only the site may send", async () => {
  for (const origin of [null, "null", "https://example.com", "http://doglegdata.com", "https://doglegdata.com.example.com", "https://evildoglegdata.com", "https://x.workers.dev", "http://localhost:8080"]) {
    const env = setup();
    const before = dump(env);
    const res = await call(env, round(), { origin });
    assert.equal(res.status, 403, String(origin));
    assert.equal(res.headers.get("access-control-allow-origin"), null);
    assert.equal(dump(env), before);
  }
  for (const origin of ["https://doglegdata.com", "https://www.doglegdata.com"]) {
    const res = await call(setup(), round(), { origin });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("access-control-allow-origin"), origin);
    const pre = await call(setup(), null, { origin, method: "OPTIONS" });
    assert.ok(pre.ok);
    assert.equal(pre.headers.get("access-control-allow-origin"), origin);
    assert.match(pre.headers.get("access-control-allow-headers") ?? "", /content-type/i);
    for (const r of [res, pre]) assert.equal(r.headers.get("access-control-allow-credentials"), "true"); // the browser sends the cookie only then
  }
});

test("other paths and methods do nothing", async () => {
  assert.equal((await call(setup(), round(), { path: "/rounds" })).status, 404);
  assert.equal((await call(setup(), null, { method: "GET" })).status, 405);
});

test("the limit counts by address and stops a flood before the database", async () => {
  const keys = [];
  const env = setup({ LIMITER: { limit: async ({ key }) => { keys.push(key); return { success: keys.length <= 2 }; } } });
  const got = [];
  for (let i = 0; i < 4; i++) got.push((await call(env, round({ player: id(i) }))).status);
  assert.deepEqual(got, [200, 200, 429, 429]);
  assert.ok(keys.every((k) => k.includes(ip)));
  assert.equal((await totals({ ...env, LIMITER: undefined })).rounds, 2); // no limiter on the plan: still answers
});

test("no address or extra field is kept", async () => {
  const env = setup();
  await call(env, round({ handicap: 15, name: "Pat Example" }));
  await tick(env);
  const all = dump(env);
  assert.ok(all.includes("regular"), "the round is in the database");
  for (const s of [ip, "handicap", "Pat Example"]) assert.ok(!all.includes(s), s);
});

test("a database fault gives a clean error", async () => {
  const bad = () => { throw new Error("D1_ERROR: secret detail"); };
  const res = await call(setup({ DB: { prepare: bad, batch: bad, exec: bad } }), round());
  assert.equal(res.status, 503);
  assert.equal(res.headers.get("access-control-allow-origin"), "https://doglegdata.com");
  assert.ok(!(await res.text()).includes("secret detail"));
});

test("the settings keep it apart from the site, and its code logs nothing", () => {
  const file = ["wrangler.jsonc", "wrangler.json"].map((n) => fileURLToPath(new URL(n, HERE))).find(existsSync);
  const c = JSON.parse(readFileSync(file, "utf8").replace(/^\s*\/\/.*$/gm, "").replace(/,(\s*[}\]])/g, "$1"));
  assert.notEqual(c.name, "dogleg-data");
  assert.deepEqual(c.routes, [{ pattern: "scores.doglegdata.com", custom_domain: true }]);
  assert.deepEqual(c.triggers.crons, ["* * * * *"]);
  assert.equal(c.d1_databases[0].binding, "DB");
  // Request logs are on. Cloudflare leaves the body and the cookie out of them, so a log line of ours is the one way an id or a score could get in.
  assert.doesNotMatch(readFileSync(fileURLToPath(new URL(c.main, HERE)), "utf8"), /\bconsole\s*\./);
});
