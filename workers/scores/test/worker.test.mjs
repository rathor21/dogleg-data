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
const code = (i) => `code-${String(i).padStart(20, "0")}`;
const round = (over = {}) => ({ day: ymd(), mode: "regular", scores: [1, 2, 1, 2, 2, 1, 2, 4, 1], code: code(0), ...over });
const setup = (over = {}) => ({ DB: d1(), LIMITER: { limit: async () => ({ success: true }) }, ...over });
const tick = (env) => worker.scheduled({}, env, {});
const rows = (env, table) => env.DB.db.prepare(`SELECT * FROM ${table}`).all();

function send(env, body, { method = "POST", headers = {}, ...init } = {}) {
  return worker.fetch(
    new Request("https://scores.doglegdata.com/round", {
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
  await send(env, round({ code: code(1) }));
  await tick(env);
  await send(env, round({ code: code(2) }));
  const before = [rows(env, "summary"), rows(env, "folded")];
  env.DB.failAt = 1;
  await assert.rejects(tick(env));
  assert.deepEqual([rows(env, "summary"), rows(env, "folded")], before);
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

test("the job reads new rounds by id and never scans the stored ones", async () => {
  const env = setup();
  await tick(env);
  const plan = env.DB.batches[0].flatMap((sql) => env.DB.db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all()).map((p) => p.detail);
  assert.ok(plan.some((step) => step === "SEARCH rounds USING INTEGER PRIMARY KEY (rowid>?)"), plan.join("\n"));
  // SQLite prints SEARCH for max(id), which reads one row.
  assert.ok(!plan.some((step) => step.startsWith("SCAN rounds")), plan.join("\n"));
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

test("a round costs two row writes: the row and one index entry", () => {
  assert.equal(d1().db.prepare("PRAGMA index_list(rounds)").all().length, 1);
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
    await send(env, round({ code: code(i), scores }));
    if (i % 17 === 0) await tick(env);
  }
  await tick(env);
  const got = await (await send(env, round({ code: code(999) }))).json();
  assert.deepEqual(got, { rounds: 120, totals, one_putts: onePutts });
});

test("rounds still count when the job runs days late", async (t) => {
  const env = setup();
  const day = ymd();
  await send(env, round());
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() + 4 * 864e5 });
  await tick(env);
  assert.deepEqual(rows(env, "summary").map((r) => [r.day, r.rounds]), [[day, 1]]);
  assert.equal((await send(env, round({ day, code: code(2) }))).status, 400);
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

test("the preflight allows a JSON POST and costs neither a limit count nor a query", async () => {
  let counted = 0;
  const env = setup({ LIMITER: { limit: async () => { counted += 1; return { success: true }; } } });
  const res = await send(env, undefined, {
    method: "OPTIONS",
    headers: { "access-control-request-method": "POST", "access-control-request-headers": "content-type" },
  });
  assert.equal(res.status, 204);
  assert.match(res.headers.get("access-control-allow-methods"), /POST/);
  assert.match(res.headers.get("vary"), /origin/i);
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
