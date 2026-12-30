// The builder's tests for the score service: what contract.test.mjs leaves out.
//
//   node --test workers/scores/test/worker.test.mjs
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";

import worker from "../src/worker.mjs";

const SITE = "https://doglegdata.com";
const IP = "203.0.113.77";
const MIGRATIONS = new URL("../migrations/", import.meta.url);

/** SQLite behind the D1 calls the Worker makes. batches holds the SQL of each batch. */
function d1() {
  const db = new DatabaseSync(":memory:");
  for (const file of readdirSync(MIGRATIONS).sort()) db.exec(readFileSync(new URL(file, MIGRATIONS), "utf8"));
  const batches = [];
  return {
    db,
    batches,
    failAt: -1,
    prepare: (sql) => ({ sql, args: [], bind: (...args) => ({ sql, args }) }),
    async batch(list) {
      batches.push(list.map((s) => s.sql));
      db.exec("BEGIN");
      try {
        const out = list.map(({ sql, args }, i) => {
          if (i === this.failAt) throw new Error("D1_ERROR: the job died here");
          return { success: true, results: db.prepare(sql).all(...args) };
        });
        db.exec("COMMIT");
        return out;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
  };
}

const ymd = (days = 0) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10).replaceAll("-", "");
const id = (i) => `player-${String(i).padStart(20, "0")}`;
const round = (over = {}) => ({ day: ymd(), mode: "regular", scores: [1, 2, 1, 2, 2, 1, 2, 4, 1], player: id(0), ...over });
const setup = (over = {}) => ({ DB: d1(), LIMITER: { limit: async () => ({ success: true }) }, ...over });
const tick = (env) => worker.scheduled({}, env, {});
const rows = (env, table) => env.DB.db.prepare(`SELECT * FROM ${table}`).all();

function send(env, body, { method = "POST", path = "/round", headers = {}, ...init } = {}) {
  return worker.fetch(
    new Request(`https://scores.doglegdata.com${path}`, {
      method,
      headers: { origin: SITE, "content-type": "application/json", "cf-connecting-ip": IP, ...headers },
      body: body === undefined || typeof body === "string" || body instanceof ReadableStream ? body : JSON.stringify(body),
      ...init,
    }),
    env,
    {},
  );
}

test("a job that dies halfway leaves nothing, and the next one counts each round once", async () => {
  const env = setup();
  await send(env, round({ player: id(1) }));
  await tick(env);
  await send(env, round({ player: id(2) }));
  const before = [rows(env, "summary"), rows(env, "pending")];
  env.DB.failAt = 1;
  await assert.rejects(tick(env));
  assert.deepEqual([rows(env, "summary"), rows(env, "pending")], before);
  env.DB.failAt = -1;
  await tick(env);
  assert.equal(rows(env, "summary")[0].rounds, 2);
});

test("the job is one batch, so an overlapping job cannot run between its steps", async () => {
  const env = setup();
  await send(env, round());
  env.DB.batches.length = 0;
  await tick(env);
  assert.equal(env.DB.batches.length, 1);
});

const plan = (env, sql, ...args) => env.DB.db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(...args).map((p) => p.detail);

test("the job reads the waiting rounds and never the stored ones", async () => {
  const env = setup();
  await tick(env);
  const steps = env.DB.batches[0].flatMap((sql) => plan(env, sql));
  assert.ok(steps.some((step) => step.startsWith("SCAN pending")), steps.join("\n"));
  assert.ok(!steps.some((step) => /\brounds\b/.test(step)), steps.join("\n"));
});

test("a request finds the player's rows by key and sorts none of them", async () => {
  const env = setup();
  await send(env, round());
  await send(env, { player: id(0) }, { path: "/forget" });
  const steps = env.DB.batches.flat().flatMap((sql) => plan(env, sql));
  assert.ok(steps.includes("SEARCH rounds USING PRIMARY KEY (player=?)"), steps.join("\n"));
  assert.ok(!steps.some((step) => /SCAN (rounds|summary|pending)|TEMP B-TREE/.test(step)), steps.join("\n"));
});

test("a job with no new rounds writes nothing", async () => {
  const env = setup();
  await send(env, round());
  await tick(env);
  const changes = () => env.DB.db.prepare("SELECT total_changes() AS n").get().n;
  const before = changes();
  await tick(env);
  assert.equal(changes(), before);
});

test("a round costs three row writes: stored, queued, and taken off the queue", () => {
  const { db } = d1();
  assert.deepEqual(db.prepare("PRAGMA index_list(rounds)").all().map((i) => i.origin), ["pk"]);
  assert.equal(db.prepare("PRAGMA table_list(rounds)").get().wr, 1); // the key is the table
  assert.equal(db.prepare("PRAGMA index_list(pending)").all().length, 0);
});

test("a double tap queues one round, and a request that dies halfway leaves none", async () => {
  const env = setup();
  await Promise.all([1, 2, 3].map((n) => send(env, round({ scores: Array(9).fill(n) }))));
  assert.deepEqual([rows(env, "rounds").length, rows(env, "pending").length], [1, 1]);
  for (const step of [1, 2, 3]) {
    env.DB.failAt = step;
    assert.equal((await send(env, round({ player: id(step) }))).status, 503);
  }
  assert.deepEqual([rows(env, "rounds").length, rows(env, "pending").length], [1, 1]);
});

test("the queue holds nothing that names the player", async () => {
  const env = setup();
  await send(env, round());
  assert.deepEqual({ ...rows(env, "pending")[0] }, { day: ymd(), mode: "regular", scores: "121221241" });
});

test("one job folds famous putts and nines together", async () => {
  const env = setup();
  await send(env, round({ mode: "famous", scores: [1] }));
  await send(env, round());
  await tick(env);
  await send(env, round({ mode: "famous", scores: [2], player: id(1) }));
  await send(env, round({ player: id(1) }));
  await tick(env);
  const got = rows(env, "summary").map((r) => [r.mode, r.rounds, r.totals, r.one_putts]);
  assert.deepEqual(got, [
    ["famous", 2, '{"1":1,"2":1}', "[1,0,0,0,0,0,0,0,0]"],
    ["regular", 2, '{"16":2}', "[2,0,2,0,0,2,0,0,2]"],
  ]);
});

test("a damaged cookie counts as none, and one from another name is ignored", async () => {
  const env = setup();
  for (const cookie of ["__Host-player=<b>", "__Host-player=", "player=someone-else-000000", "a__Host-player=someone-else-000000", ";;="]) {
    assert.equal((await send(env, round(), { headers: { cookie } })).status, 200, cookie);
    assert.equal((await send(env, round({ player: "bad" }), { headers: { cookie } })).status, 400, cookie);
  }
  assert.deepEqual(rows(env, "rounds").map((r) => r.player), [id(0)]);
});

test("a refused call sets no cookie", async () => {
  for (const [env, body] of [[setup(), round({ mode: "x" })], [setup(), "{"], [{}, round()]]) {
    assert.equal((await send(env, body)).headers.get("set-cookie"), null);
  }
});

test("folds spread over many jobs match a plain count", async () => {
  const env = setup();
  const totals = {};
  const onePutts = Array(9).fill(0);
  for (let i = 0; i < 120; i++) {
    const scores = Array.from({ length: 9 }, (_, h) => 1 + ((i * 7 + h * h * 5 + i * h) % 9));
    const putts = scores.reduce((a, b) => a + b, 0);
    totals[putts] = (totals[putts] ?? 0) + 1;
    scores.forEach((p, h) => { if (p === 1) onePutts[h] += 1; });
    await send(env, round({ player: id(i), scores }));
    if (i % 17 === 0) await tick(env);
  }
  await tick(env);
  const got = await (await send(env, round({ player: id(999) }))).json();
  assert.deepEqual([got.rounds, got.totals, got.one_putts], [120, totals, onePutts]);
});

test("rounds still count when the job runs days late", async (t) => {
  const env = setup();
  const day = ymd();
  await send(env, round());
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() + 4 * 864e5 });
  await tick(env);
  assert.deepEqual(rows(env, "summary").map((r) => [r.day, r.rounds]), [[day, 1]]);
  assert.equal((await send(env, round({ day, player: id(2) }))).status, 400);
});

test("refuses a body that is not JSON", async () => {
  const env = setup();
  assert.equal((await send(env, "day=20260101&mode=regular")).status, 400);
  assert.equal((await send(env)).status, 400);
  for (const type of ["text/plain", "application/x-www-form-urlencoded", "application/jsonp", ""]) {
    assert.equal((await send(env, round(), { headers: { "content-type": type } })).status, 400, type);
  }
  assert.equal(rows(env, "rounds").length, 0);
  assert.equal((await send(env, round(), { headers: { "content-type": "application/json; charset=utf-8" } })).status, 200);
});

test("stops reading a long body that gives no length", async () => {
  let sent = 0;
  const body = new ReadableStream({
    pull(c) {
      if (++sent > 1000) return c.close();
      c.enqueue(new TextEncoder().encode(" ".repeat(400)));
    },
  });
  const env = setup();
  assert.equal((await send(env, body, { duplex: "half" })).status, 413);
  assert.ok(sent < 20, `read ${sent} pieces`);
  assert.equal(env.DB.batches.length, 0);
});

test("refuses origins that look like the site, on the preflight too", async () => {
  for (const origin of [`${SITE}.evil.com`, `${SITE}:8443`, `${SITE}/`, "https://DOGLEGDATA.com", "https://games.doglegdata.com", `${SITE}, https://evil.com`]) {
    for (const method of ["POST", "OPTIONS"]) {
      const res = await send(setup(), method === "POST" ? round() : undefined, { method, headers: { origin } });
      assert.equal(res.status, 403, `${method} ${origin}`);
      assert.equal(res.headers.get("access-control-allow-origin"), null);
    }
  }
});

test("the preflight allows a JSON POST with the cookie, and costs neither a limit count nor a query", async () => {
  let counted = 0;
  const env = setup({ LIMITER: { limit: async () => { counted += 1; return { success: true }; } } });
  const res = await send(env, undefined, {
    method: "OPTIONS",
    headers: { "access-control-request-method": "POST", "access-control-request-headers": "content-type" },
  });
  assert.equal(res.status, 204);
  assert.match(res.headers.get("access-control-allow-methods"), /POST/);
  assert.match(res.headers.get("vary"), /origin/i);
  assert.equal(res.headers.get("access-control-allow-credentials"), "true");
  assert.deepEqual([counted, env.DB.batches.length], [0, 0]);
});

test("the page can read every refusal", async () => {
  const full = setup({ LIMITER: { limit: async () => ({ success: false }) } });
  const answers = [
    [400, await send(setup(), "{")],
    [405, await send(setup(), undefined, { method: "PUT" })],
    [413, await send(setup(), "x".repeat(5000))],
    [429, await send(full, round())],
    [503, await send({}, round())],
  ];
  for (const [status, res] of answers) {
    assert.equal(res.status, status);
    assert.equal(res.headers.get("access-control-allow-origin"), SITE);
    assert.equal(res.headers.get("access-control-allow-credentials"), "true");
    assert.equal(typeof (await res.json()).error, "string");
  }
});

test("a limiter that fails lets the round through", async () => {
  const env = setup({ LIMITER: { limit: async () => { throw new Error("no limiter on this plan"); } } });
  assert.equal((await send(env, round())).status, 200);
  assert.equal(rows(env, "rounds").length, 1);
});

test("the address reaches no answer and no log line", async (t) => {
  const lines = [];
  for (const level of ["log", "info", "warn", "error", "debug"]) t.mock.method(console, level, (...a) => lines.push(a));
  const broken = { batch: async () => { throw new Error(`fault for ${IP}`); }, prepare: () => ({ bind: () => ({}) }) };
  const full = { limit: async () => ({ success: false }) };
  for (const env of [setup(), setup({ LIMITER: full }), setup({ DB: broken })]) {
    const res = await send(env, round());
    assert.ok(!(JSON.stringify([...res.headers]) + (await res.text())).includes(IP));
  }
  assert.deepEqual(lines, []);
});
