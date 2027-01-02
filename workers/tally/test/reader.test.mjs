// The reader behind the publisher's reports, on SQLite.
//
//   node --test workers/tally/test/reader.test.mjs
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";

import worker, { reader } from "../src/worker.mjs";
import { d1 } from "./d1.mjs";

function setup() {
  const DB = d1(), scores = new DatabaseSync(":memory:");
  DB.db.exec("INSERT INTO counts VALUES ('2027-01-02', 'visit', '/', 'first', 'x', 'phone', 'US', 7), ('2027-01-04', 'visit', '/', 'first', 'x', 'phone', 'US', 9)");
  scores.exec("CREATE TABLE rounds (player TEXT, day TEXT, mode TEXT); INSERT INTO rounds VALUES ('a', '20270101', 'regular'), ('a', '20270102', 'regular'), ('a', '20270102', 'famous')");
  const SCORES = { prepare: (sql) => ({ bind: (...args) => ({ all: async () => ({ results: scores.prepare(sql).all(...args) }) }) }) };
  return { DB, SCORES, ANALYTICS_TOKEN: "secret-token" };
}
const ask = (env, path, init) => reader.fetch(new Request(`https://relay.example${path}`, init), env);

test("the report counts the days before its end, and the players who came back", async () => {
  const response = await ask(setup(), "/traffic/report?days=28&end=2027-01-04");
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.range.end, "2027-01-03");
  assert.equal(data.visits[0].visits, 7);
  assert.equal(data.players.back_next_day, 1);
  assert.deepEqual(data.habits.nines, [{ since: 0, nines: 1, players: 1, famous: 0, major: 0, other: 0 }, { since: 1, nines: 1, players: 1, famous: 1, major: 0, other: 1 }]);
  assert.deepEqual(data.habits.firsts, [{ day: "2027-01-01", players: 1, back_next_day: 1, back_in_week: 1 }]);
  assert.doesNotMatch(JSON.stringify(data.habits), /"player"/); // totals only
});

test("a score database that fails leaves the rest of the report", async () => {
  const env = setup();
  env.SCORES = { prepare: () => ({ bind: () => ({ all: async () => { throw new Error("no such table"); } }) }) };
  const data = await (await ask(env, "/traffic/report?days=28&end=2027-01-04")).json();
  assert.equal(data.visits[0].visits, 7);
  assert.equal(data.players.error, "no such table");
  assert.equal(data.habits.error, "no such table");
});

test("visits come from Cloudflare for the days asked, and a refusal says so without the token", async (t) => {
  const real = globalThis.fetch, calls = [];
  t.after(() => { globalThis.fetch = real; });
  let answer = Response.json({ data: { viewer: { accounts: [] } } });
  globalThis.fetch = async (url, init) => (calls.push([url, init]), answer);
  const path = "/traffic/visits?start=2026-12-07&end=2027-01-03";
  assert.deepEqual(await (await ask(setup(), path)).json(), { data: { viewer: { accounts: [] } } });
  const [url, { headers, body }] = calls[0];
  assert.equal(url, "https://api.cloudflare.com/client/v4/graphql");
  assert.equal(headers.authorization, "Bearer secret-token");
  assert.deepEqual([JSON.parse(body).variables.start, JSON.parse(body).variables.end], ["2026-12-07", "2027-01-03"]);
  answer = new Response("Authentication failed", { status: 400 });
  const refused = await ask(setup(), path), text = await refused.text();
  assert.equal(refused.status, 502);
  assert.match(text, /Cloudflare answered 400: Authentication failed/);
  assert.doesNotMatch(text, /secret-token/);
});

test("anything but the two questions is refused, and nothing is read or written", async () => {
  const env = setup();
  env.DB = env.SCORES = { prepare: () => assert.fail("asked a database") };
  for (const path of ["/", "/tally", "/traffic/report", "/traffic/report?days=0&end=2027-01-04", "/traffic/report?days=28&end=2027-13-40", "/traffic/report?days=28&end=1'%20OR%201", "/traffic/visits?start=2027-01-01", "/traffic/sql?sql=DELETE"]) {
    assert.equal((await ask(env, path)).status, 400, path);
  }
});

test("the public address does not lead to the reader", async () => {
  const response = await worker.fetch(new Request("https://doglegdata.com/traffic/report?days=28&end=2027-01-04"), setup());
  assert.equal(response.status, 405);
  assert.equal(await response.text(), "");
});
