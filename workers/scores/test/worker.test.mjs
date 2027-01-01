// The builder's tests for the score service: what contract.test.mjs leaves out.
//
//   node --test workers/scores/test/worker.test.mjs
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";

import { extraOf, sendRound } from "../../../site/nine-greens/service.js";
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

test("the count is one batch, so an overlapping job cannot run between its steps", async () => {
  const env = setup();
  await send(env, round());
  env.DB.batches.length = 0;
  await tick(env);
  assert.equal(env.DB.batches.filter((batch) => batch.some((sql) => /\bpending\b/.test(sql))).length, 1);
  assert.match(env.DB.batches[0].at(-1), /^DELETE FROM pending/);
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

// ---------------------------------------------------------------- what comes beside the scores

const DETAIL = [1, 2, 1, 2, 2, 1, 2, 4, 1].map((n, i) => (n === 1 ? [5 + i, 0, 0, 1, null, null] : [5 + i, -1.25, 0.5, 0, -3.1, i ? 4.5 : null]));
const EXTRA = { rules: 2, level: 8, miss_ft: 1.35, secs: 212, detail: DETAIL };
const kept = (env) => rows(env, "rounds").map(({ rules, level, miss_ft, secs, detail }) => ({ rules, level, miss_ft, secs, detail: JSON.parse(detail) }));
const NONE = { rules: null, level: null, miss_ft: null, secs: null, detail: null };

test("the migration keeps the rounds that are there and leaves their new columns null", () => {
  const db = new DatabaseSync(":memory:"), run = (file) => db.exec(readFileSync(new URL(file, MIGRATIONS), "utf8"));
  run("0001_rounds.sql");
  db.exec(`INSERT INTO rounds VALUES ('${id(1)}', '20261230', 'regular', '121221241'), ('${id(2)}', '20261231', 'famous', '3')`);
  db.exec("INSERT INTO pending VALUES ('20261231', 'famous', '3')");
  db.exec("INSERT INTO summary VALUES ('20261230', 'regular', 1, '{\"16\":1}', '[1,0,1,0,0,1,0,0,1]')");
  const before = ["rounds", "pending", "summary"].map((t) => db.prepare(`SELECT * FROM ${t}`).all());
  run("0002_details.sql");
  const after = ["rounds", "pending", "summary"].map((t) => db.prepare(`SELECT * FROM ${t}`).all());
  assert.deepEqual(after[0].map((r) => ({ ...r })), before[0].map((r) => ({ ...r, ...NONE })));
  assert.deepEqual(after.slice(1), before.slice(1));
  db.exec(`INSERT INTO rounds (player, day, mode, scores) VALUES ('${id(3)}', '20261231', 'major', '222222222')`); // the old Worker's insert
  assert.equal(db.prepare("SELECT count(*) AS n FROM rounds").get().n, 3);
});

test("a round keeps its extras, and the answer is the same as without them", async () => {
  const [env, plain] = [setup(), setup()];
  const answers = [await send(env, round({ extra: EXTRA })), await send(plain, round())];
  const [a, b] = await Promise.all(answers.map((r) => r.json()));
  assert.deepEqual(a, b);
  assert.deepEqual([kept(env), kept(plain)], [[EXTRA], [NONE]]);
});

test("each extra but the rules may be missing or null", async () => {
  const env = setup();
  await send(env, round({ extra: { rules: 1 } }));
  await send(env, round({ mode: "famous", scores: [2], extra: { rules: 2, level: null, miss_ft: 3, secs: 0, detail: [[18, 2, -2.2, 0, null, null]] } }));
  assert.deepEqual(kept(env), [{ rules: 2, level: null, miss_ft: 3, secs: 0, detail: [[18, 2, -2.2, 0, null, null]] }, { ...NONE, rules: 1 }]);
});

test("a bad extra never loses the round, and nothing of it is kept", async () => {
  const hole = (i, h) => DETAIL.map((d, at) => (at === i ? h : d));
  const bad = [
    null, 7, "x", [], {}, { ...EXTRA, rules: undefined }, { ...EXTRA, rules: "2" }, { ...EXTRA, rules: 0 }, { ...EXTRA, rules: 100 }, { ...EXTRA, rules: 1.5 },
    { ...EXTRA, level: -11 }, { ...EXTRA, level: 32 }, { ...EXTRA, level: 3.5 }, { ...EXTRA, level: "8" },
    { ...EXTRA, miss_ft: -0.1 }, { ...EXTRA, miss_ft: 1000 }, { ...EXTRA, miss_ft: [1] }, { ...EXTRA, secs: -1 }, { ...EXTRA, secs: 86401 }, { ...EXTRA, secs: 1.5 },
    { ...EXTRA, detail: "[]" }, { ...EXTRA, detail: {} }, { ...EXTRA, detail: [] }, { ...EXTRA, detail: DETAIL.slice(1) }, { ...EXTRA, detail: [...DETAIL, DETAIL[0]] },
    ...[null, "x", [], [14, -1, 1, 0, 1], [14, -1, 1, 0, 1, 1, 1], [0, -1, 1, 0, 1, 1], [201, -1, 1, 0, 1, 1], ["14", -1, 1, 0, 1, 1], [14, -1000, 1, 0, 1, 1], [14, -1, null, 0, 1, 1],
      [14, -1, 1, 0, 1000, 1], [14, -1, 1, 0, 1, "<b>"], [14, -1, 1, false, 1, 1], [14, 0, 0, 1, null, null]].map((h) => ({ ...EXTRA, detail: hole(1, h) })), // hole 2 took two putts
    ...[[5, 0, 0, 0, null, null], [5, 1, 0, 1, null, null], [5, 0, 0, 1, 1, null]].map((h) => ({ ...EXTRA, detail: hole(0, h) })), // and hole 1 took one
  ];
  for (const extra of bad) {
    const env = setup(), res = await send(env, round({ extra })), got = await res.json();
    assert.deepEqual([res.status, got.counted, kept(env)], [200, true, [NONE]], JSON.stringify(extra));
  }
  const endless = setup();
  await send(endless, `${JSON.stringify(round()).slice(0, -1)},"extra":{"rules":2,"miss_ft":1e999}}`);
  assert.deepEqual(kept(endless), [NONE]);
  const famous = setup();
  await send(famous, round({ mode: "famous", scores: [1], extra: { rules: 2, level: 4 } }));
  assert.deepEqual(kept(famous), [NONE], "a famous putt has no level");
});

test("the longest round the page can send stays under 1,000 bytes, and the Worker keeps all of it", async () => {
  const scores = Array(9).fill(9), far = -998.99, FT = 0.3048;
  const holes = scores.map((n) => ({ holed: false, x: far * FT, y: far * FT, ft: 199.99, pace: far, aim: far, n }));
  const entry = { d: ymd(), m: "regular", s: scores, h: -10 }, extra = extraOf(entry, { holes, rules: 99, secs: 86400 });
  let body;
  globalThis.location = { hostname: "doglegdata.com" };
  globalThis.fetch = async (_, init) => { body = init.body; throw new Error("no network here"); };
  await sendRound(entry, "x".repeat(64), extra);
  const bytes = new TextEncoder().encode(body).length;
  assert.ok(bytes < 1000, `${bytes} bytes`);
  const env = setup();
  assert.equal((await send(env, body)).status, 200);
  assert.deepEqual(kept(env), [extra]);
  assert.equal(extra.detail[0].join(), "199.99,-998.99,-998.99,0,-998.99,-998.99");
  for (const key of ["x", "y", "ft"]) { // from a damaged storage
    const broken = extraOf(entry, { holes: holes.map((h) => ({ ...h, [key]: 1.2345678901234567e300 })), rules: 99, secs: 86400 });
    assert.equal(broken.detail, null, key);
  }
});

test("sending the round again fills in extras once, for the same scores, and counts nothing", async () => {
  const env = setup(), again = async (over) => (await send(env, round(over))).json();
  assert.equal((await again({})).counted, true);
  assert.equal((await again({ scores: Array(9).fill(2), extra: { rules: 1 } })).counted, false);
  assert.deepEqual(kept(env), [NONE], "another score's extras do not fit this round");
  const got = await again({ extra: EXTRA });
  assert.deepEqual([got.counted, got.yours, kept(env)], [false, round().scores, [EXTRA]]);
  await again({ extra: { ...EXTRA, secs: 9, level: 30 } });
  await again({});
  assert.deepEqual([kept(env), rows(env, "pending").length], [[EXTRA], 1]);
});

test("a player who deletes their scores takes the extras along", async () => {
  const env = setup();
  await send(env, round({ extra: EXTRA }));
  assert.deepEqual(Object.keys(rows(env, "pending")[0]), ["day", "mode", "scores"]);
  await send(env, { player: id(0) }, { path: "/forget" });
  assert.deepEqual(rows(env, "rounds"), []);
});

// ---------------------------------------------------------------- GET /stats

const readStats = (env, init = {}) => worker.fetch(new Request("https://scores.doglegdata.com/stats", init), env, {});
const insert = (env, player, over = {}) => {
  const r = { day: "20270101", mode: "regular", scores: "121221241", rules: 2, level: 8, miss_ft: 1.35, secs: 200, detail: JSON.stringify(DETAIL), ...over };
  env.DB.db.prepare("INSERT INTO rounds (player, day, mode, scores, rules, level, miss_ft, secs, detail) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .run(player, r.day, r.mode, r.scores, r.rules, r.level, r.miss_ft, r.secs, r.detail);
};

test("the numbers over all players, from anywhere, with no id in them", async () => {
  const env = setup();
  for (let i = 0; i < 20; i++) {
    const long = i % 4 === 0;
    insert(env, id(i), long ? { level: 31, miss_ft: 2.6, detail: JSON.stringify(DETAIL.map((d) => (d[3] ? d : [d[0], 3, 4, 0, 2, 0]))) } : {});
  }
  for (let i = 0; i < 20; i++) insert(env, id(i), { mode: "famous", scores: "3", rules: null, level: null, miss_ft: null, secs: null, detail: null });
  await tick(env);
  const res = await readStats(env), text = await res.text(), { made, groups, left_out } = JSON.parse(text);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("access-control-allow-origin"), "*");
  assert.match(res.headers.get("cache-control"), /^public, max-age=\d+$/);
  assert.ok(!/player/.test(text.replaceAll('"players"', "")));
  assert.ok(Date.now() - Date.parse(made) < 60000);
  assert.deepEqual(left_out, { groups: 0, rounds: 0, lengths: 0 });
  assert.deepEqual(groups[0], { mode: "famous", rules: null, rounds: 20, players: 20, putts: { 3: 20 }, levels: {}, miss_ft: {}, average_miss_ft: null, one_putt_rate: 0, three_putt_rate: 1, lengths: [] });
  const { lengths, ...regular } = groups[1];
  assert.deepEqual(regular, {
    mode: "regular", rules: 2, rounds: 20, players: 20, putts: { 16: 20 }, levels: { 8: 15, 31: 5 }, miss_ft: { 1: 15, 2.5: 5 },
    average_miss_ft: 1.663, one_putt_rate: 0.444, three_putt_rate: 0.111,
  });
  assert.deepEqual(lengths.map((l) => l.ft), [5, 6, 7, 8, 9, 10, 11, 12, 13]);
  assert.deepEqual(lengths[0], { ft: 5, rounds: 20, players: 20, misses: 0, average_putts: 1, one_putt_rate: 1, three_putt_rate: 0, leave_ft: null, short_rate: null });
  assert.deepEqual(lengths[7], { ft: 12, rounds: 20, players: 20, misses: 20, average_putts: 4, one_putt_rate: 0, three_putt_rate: 1, leave_ft: 2.26, short_rate: 0.75 });
});

test("a small group stays out, with a count of what was left out", async () => {
  const env = setup(), days = (n) => `202701${String(n + 1).padStart(2, "0")}`;
  for (let i = 0; i < 27; i++) insert(env, id(i % 9), { day: days(i), mode: "major" }); // nine players
  for (let i = 0; i < 19; i++) insert(env, id(i), { rules: 1 }); // 19 rounds
  for (let i = 0; i < 20; i++) insert(env, id(i % 10), { day: days(i + 1), detail: i ? null : JSON.stringify(DETAIL) }); // ten players, one with lengths
  await tick(env);
  const { groups, left_out } = await (await readStats(env)).json();
  assert.deepEqual(groups.map((g) => [g.mode, g.rules, g.rounds, g.players, g.lengths]), [["regular", 2, 20, 10, []]]);
  assert.deepEqual(left_out, { groups: 2, rounds: 46, lengths: 9 });
});

test("misses by a few players stay out of a group that many played", async () => {
  const env = setup(), holed = JSON.stringify([[18, 0, 0, 1, null, null]]), missed = JSON.stringify([[18, -2, 0, 0, -3, 0]]);
  for (let i = 0; i < 20; i++) insert(env, id(i), { mode: "famous", scores: "1", level: null, miss_ft: null, detail: holed });
  for (let i = 0; i < 27; i++) insert(env, id(i % 9), { mode: "famous", scores: "2", level: null, miss_ft: 2, detail: missed, day: `202702${i + 10}` });
  await tick(env);
  const { groups: [g] } = await (await readStats(env)).json();
  assert.deepEqual([g.rounds, g.players, g.miss_ft, g.average_miss_ft], [47, 20, {}, null]);
  assert.deepEqual(g.lengths, [{ ft: 18, rounds: 47, players: 20, misses: 27, average_putts: 1.574, one_putt_rate: 0.426, three_putt_rate: 0, leave_ft: null, short_rate: null }]);
});

test("before the first job the answer has the same shape and no numbers", async () => {
  const empty = { made: null, groups: [], left_out: { groups: 0, rounds: 0, lengths: 0 } };
  const env = setup();
  assert.deepEqual(await (await readStats(env)).json(), empty);
  await tick(env);
  const { made, ...rest } = await (await readStats(env)).json();
  assert.ok(made);
  assert.deepEqual({ made: null, ...rest }, empty);
});

test("the numbers are worked out once an hour at most, by one job, and less often with many rounds", async (t) => {
  const start = Date.now(), env = setup(), scans = () => env.DB.batches.flat().filter((sql) => /FROM rounds/.test(sql) && /GROUP BY/.test(sql)).length;
  t.mock.timers.enable({ apis: ["Date"], now: start });
  await Promise.all([tick(env), tick(env)]);
  assert.equal(scans(), 3);
  t.mock.timers.setTime(start + 3599_000);
  await tick(env);
  assert.equal(scans(), 3);
  env.DB.db.exec(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 8000)
    INSERT INTO rounds (player, day, mode, scores) SELECT 'player-' || printf('%020d', i), '20270101', 'regular', '222222222' FROM n`);
  t.mock.timers.setTime(start + 3600_000);
  await tick(env);
  assert.equal(scans(), 6);
  assert.equal(rows(env, "stats")[0].due, start + 4 * 3600_000); // 8,000 rounds at 30 reads each, 80,000 an hour
});

test("a fault in the numbers leaves the day's totals right, and waits an hour", async () => {
  const env = setup();
  await send(env, round());
  env.DB.db.exec("UPDATE rounds SET detail = 'broken'");
  await assert.rejects(tick(env));
  assert.equal(rows(env, "summary")[0].rounds, 1);
  await tick(env);
  assert.equal((await readStats(env)).status, 200);
});

test("a read of the numbers costs one row and no limit count, and only GET works", async () => {
  const env = setup({ LIMITER: { limit: async () => assert.fail("counted") } });
  await readStats(env);
  assert.deepEqual(env.DB.batches.flat().flatMap((sql) => plan(env, sql)), ["SEARCH stats USING INTEGER PRIMARY KEY (rowid=?)"]);
  for (const method of ["POST", "PUT", "DELETE"]) assert.equal((await readStats(env, { method, headers: { origin: SITE } })).status, 405, method);
  const down = await readStats({});
  assert.deepEqual([down.status, down.headers.get("cache-control"), await down.json()], [503, "no-store", { error: "try again later" }]);
});
