// 023 done contract: the score service behind "You vs. everyone". Written by the evaluator.
// See analysis/023-nine-greens/CONTRACT.md, "The score service".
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
const round = (over = {}) => ({ day: ymd(), mode: "regular", scores: [1, 2, 1, 2, 2, 1, 2, 4, 1], code: "c".repeat(22), ...over });
const code = (i) => `code-${String(i).padStart(20, "0")}`;
const ip = "203.0.113.77";

function setup(over = {}) {
  return { DB: d1(), LIMITER: { limit: async () => ({ success: true }) }, ...over };
}
async function call(env, body, { origin = "https://doglegdata.com", method = "POST", path = "/round", raw } = {}) {
  const headers = { "content-type": "application/json", "cf-connecting-ip": ip };
  if (origin) headers.origin = origin;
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
/** The day's totals, as the next player's answer gives them. */
async function totals(env, over = {}) {
  await tick(env);
  const res = await call(env, round({ code: `probe-${"x".repeat(16)}`, ...over }));
  assert.equal(res.status, 200);
  return res.json();
}

test("a round is stored and the day's totals come back after the job runs", async () => {
  const env = setup();
  for (let i = 0; i < 3; i++) assert.equal((await call(env, round({ code: code(i) }))).status, 200);
  assert.equal((await call(env, round({ code: code(3), scores: [2, 2, 2, 2, 2, 2, 2, 2, 2] }))).status, 200);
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

test("the same code twice stores one round, the first", async () => {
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
  await call(env, round({ code: code(1) }));
  await tick(env); await tick(env);
  await call(env, round({ code: code(2) }));
  await Promise.all([tick(env), tick(env)]);
  assert.equal((await totals(env)).rounds, 2);
});

test("days and modes are counted apart", async () => {
  const env = setup();
  await call(env, round({ code: code(1) }));
  await call(env, round({ code: code(1), mode: "major" }));
  await call(env, round({ code: code(1), day: ymd(-1) }));
  await call(env, round({ code: code(2), mode: "major" }));
  for (const i of [2, 3]) await call(env, round({ code: code(i), day: ymd(-1) }));
  assert.equal((await totals(env, { mode: "major" })).rounds, 2);
  assert.equal((await totals(env, { day: ymd(-1) })).rounds, 3);
  assert.equal((await totals(env)).rounds, 1);
});

test("a player's request does not read every round", async () => {
  const env = setup();
  const seen = [];
  const { prepare } = env.DB;
  for (let i = 0; i < 40; i++) await call(env, round({ code: code(i) }));
  await tick(env);
  env.DB.prepare = (sql) => {
    const wrap = (s) => ({ ...s, bind: (...a) => wrap(s.bind(...a)), go: () => { const r = s.go(); seen.push(r.results.length); return r; },
      run: async () => { const r = await s.run(); seen.push(r.results.length); return r; },
      all: async () => { const r = await s.all(); seen.push(r.results.length); return r; } });
    assert.doesNotMatch(sql, /\b(count|sum|group_concat|json_group_array)\s*\(|\bgroup\s+by\b/i, "the request adds up rounds itself");
    return wrap(prepare(sql));
  };
  assert.equal((await call(env, round({ code: code(99) }))).status, 200);
  assert.ok(Math.max(0, ...seen) <= 2, `read ${Math.max(...seen)} rows`);
});

for (const [why, over] of [
  ["two days ago", { day: ymd(-2) }], ["two days ahead", { day: ymd(2) }], ["no such day", { day: "20270230" }],
  ["a day with dashes", { day: new Date().toISOString().slice(0, 10) }], ["a day as a number", { day: Number(ymd()) }],
  ["practice", { mode: "practice" }], ["an unknown mode", { mode: "toString" }], ["no mode", { mode: undefined }],
  ["eight holes", { scores: Array(8).fill(2) }], ["ten holes", { scores: Array(10).fill(2) }],
  ["a zero", { scores: [0, 2, 2, 2, 2, 2, 2, 2, 2] }], ["a ten", { scores: [10, 2, 2, 2, 2, 2, 2, 2, 2] }],
  ["half a putt", { scores: [1.5, 2, 2, 2, 2, 2, 2, 2, 2] }], ["text scores", { scores: Array(9).fill("2") }],
  ["scores as text", { scores: "222222222" }], ["no code", { code: undefined }], ["a short code", { code: "abc" }],
  ["a long code", { code: "a".repeat(65) }], ["a code with markup", { code: "<script>alert(1)</script>" }], ["a code list", { code: ["c".repeat(22)] }],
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
  for (let i = 0; i < 4; i++) got.push((await call(env, round({ code: code(i) }))).status);
  assert.deepEqual(got, [200, 200, 429, 429]);
  assert.ok(keys.every((k) => k.includes(ip)));
  assert.equal((await totals({ ...env, LIMITER: undefined })).rounds, 2); // no limiter on the plan: still answers
});

test("no address, cookie or extra field is kept", async () => {
  const env = setup();
  const res = await call(env, round({ handicap: 15, name: "Pat Example" }));
  assert.equal(res.headers.get("set-cookie"), null);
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

test("the settings keep it apart from the site and log no requests", () => {
  const file = ["wrangler.jsonc", "wrangler.json"].map((n) => fileURLToPath(new URL(n, HERE))).find(existsSync);
  const c = JSON.parse(readFileSync(file, "utf8").replace(/^\s*\/\/.*$/gm, "").replace(/,(\s*[}\]])/g, "$1"));
  assert.notEqual(c.name, "dogleg-data");
  assert.deepEqual(c.routes, [{ pattern: "scores.doglegdata.com", custom_domain: true }]);
  assert.deepEqual(c.triggers.crons, ["* * * * *"]);
  assert.equal(c.d1_databases[0].binding, "DB");
  const o = c.observability ?? {};
  assert.ok(!o.enabled || o.logs?.invocation_logs === false, "request logs hold the player's address");
});
