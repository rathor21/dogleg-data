// The builder's tests for groups: /groups, /join, /leave, and what they add to /round and /forget.
// See analysis/023-nine-greens/SPEC_3.md, "The service".
//
//   node --test workers/scores/test/groups.test.mjs
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";

import worker from "../src/worker.mjs";

const SITE = "https://doglegdata.com";
const MIGRATIONS = new URL("../migrations/", import.meta.url);
const PATHS = ["/groups", "/join", "/leave"];
const CODE = "k3j9xqm2lrt8";

/** SQLite behind the D1 calls the Worker makes. asked holds the SQL of every statement. */
function d1() {
  const db = new DatabaseSync(":memory:");
  for (const file of readdirSync(MIGRATIONS).sort()) db.exec(readFileSync(new URL(file, MIGRATIONS), "utf8"));
  return {
    db,
    asked: [],
    failAt: -1,
    prepare: (sql) => ({ bind: (...args) => ({ sql, args }) }),
    async batch(list) {
      db.exec("BEGIN");
      try {
        const out = list.map(({ sql, args }, i) => {
          if (i === this.failAt) throw new Error(`D1_ERROR: died here with ${args}`);
          this.asked.push(sql);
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
const codeOf = (i) => `group${String(i).padStart(7, "0")}`;
const pass = { limit: async () => ({ success: true }) };
const setup = (over = {}) => ({ DB: d1(), LIMITER: pass, GROUP_LIMITER: pass, ...over });
const members = (env) => env.DB.db.prepare("SELECT code, player, name FROM members ORDER BY code, place").all().map((r) => Object.values(r));
const inGroup = (env, code) => members(env).filter((m) => m[0] === code).length;
const dump = (env) => JSON.stringify(["rounds", "pending", "summary", "members"].map((t) => env.DB.db.prepare(`SELECT * FROM ${t}`).all()));
const cookieOf = (player) => `__Host-player=${player}`;

function call(env, path, body, { method = "POST", origin = SITE, cookie, type = "application/json" } = {}) {
  const headers = { origin, "content-type": type, "cf-connecting-ip": "203.0.113.77" };
  if (cookie) headers.cookie = cookie;
  return worker.fetch(new Request(`https://scores.doglegdata.com${path}`, { method, headers, body: method === "POST" ? JSON.stringify(body) : undefined }), env, {});
}
async function ask(env, path, body, opts) {
  const res = await call(env, path, { day: ymd(), ...body }, opts);
  assert.equal(res.status, 200, `${path} ${JSON.stringify(body)}`);
  return res.json();
}
const join = (env, player, name, over) => ask(env, "/join", { player, code: CODE, name, ...over });
const read = (env, over) => ask(env, "/groups", { code: CODE, ...over });
const play = (env, player, putts = 2, over = {}) => ask(env, "/round", { mode: "regular", scores: Array(9).fill(putts), player, ...over });
const card = (putts) => String(putts).repeat(9);
const names = (group) => group.members.map((m) => m.name);

// ---------------------------------------------------------------- joining

test("the first to join starts the group, the second finds them there, and each sees who they are", async () => {
  const env = setup();
  await play(env, id(1), 1);
  assert.deepEqual(await join(env, id(1), "Sunny"), {
    groups: [{ code: CODE, joined: true, members: [{ name: "Sunny", you: true, cards: { [ymd()]: card(1) } }] }],
  });
  assert.deepEqual(await join(env, id(2), "Mike"), {
    groups: [{ code: CODE, joined: true, members: [
      { name: "Sunny", you: false, cards: { [ymd()]: card(1) } },
      { name: "Mike", you: true, cards: {} },
    ] }],
  });
  await play(env, id(2), 3);
  await play(env, id(2), 1); // a replay, which never changes the board
  const { groups: [seen] } = await read(env, { player: id(1) });
  assert.deepEqual(seen.members.map((m) => [m.you, m.cards[ymd()]]), [[true, card(1)], [false, card(3)]]);
});

test("members stand in the order they joined, within a day too, and one who comes back stands last", async () => {
  const env = setup();
  for (const [player, name] of [[9, "First"], [3, "Second"], [7, "Third"], [1, "Fourth"]]) await join(env, id(player), name);
  assert.deepEqual(names((await read(env)).groups[0]), ["First", "Second", "Third", "Fourth"]);
  await ask(env, "/leave", { player: id(3), code: CODE });
  await join(env, id(3), "Back");
  assert.deepEqual(names((await read(env)).groups[0]), ["First", "Third", "Fourth", "Back"]);
});

test("joining again changes the name and nothing else", async () => {
  const env = setup();
  await play(env, id(1), 2, { day: ymd(-1) });
  await play(env, id(1), 3);
  await join(env, id(1), "Sunny");
  await join(env, id(2), "Mike");
  const before = dump(env);
  const again = await join(env, id(1), "Sunny");
  assert.equal(dump(env), before);
  assert.deepEqual(again, await read(env, { player: id(1) }));
  const { groups: [group] } = await join(env, id(1), "Sunny R.", { day: ymd(-1) }); // an earlier day opens no older card
  assert.deepEqual(group.members, [
    { name: "Sunny R.", you: true, cards: {} },
    { name: "Mike", you: false, cards: {} },
  ]);
  assert.deepEqual((await read(env)).groups[0].members[0].cards, { [ymd()]: card(3) });
});

test("join gives the cookie that /round gives, and the other two give none", async () => {
  const env = setup();
  const set = async (path, body) => (await call(env, path, { day: ymd(), player: id(1), ...body })).headers.get("set-cookie");
  const round = await set("/round", { mode: "regular", scores: Array(9).fill(2) });
  assert.match(round, new RegExp(`^${cookieOf(id(1))};`));
  assert.equal(await set("/join", { code: CODE, name: "Sunny" }), round);
  assert.equal(await set("/groups", { code: CODE }), null);
  assert.equal(await set("/leave", { code: CODE }), null);
});

// ---------------------------------------------------------------- the board

test("the board holds the regular nines of the day asked for and the 7 before it", async (t) => {
  const env = setup(), start = Date.now();
  t.mock.timers.enable({ apis: ["Date"], now: start });
  await join(env, id(1), "Sunny");
  for (let d = 0; d < 11; d++) {
    t.mock.timers.setTime(start + d * 864e5);
    await play(env, id(1), 1 + (d % 9));
    await play(env, id(1), 9, { mode: "major" });
    await play(env, id(1), 9, { mode: "famous", scores: [9] });
  }
  const from = (first) => Object.fromEntries(Array.from({ length: 8 }, (_, i) => [ymd(first - 10 + i), card(1 + ((first + i) % 9))]));
  const cards = async (day) => (await read(env, { day })).groups[0].members[0].cards;
  assert.deepEqual(await cards(ymd()), from(3));
  assert.deepEqual(await cards(ymd(-1)), from(2));
  await join(env, id(2), "Mike");
  await play(env, id(2), 2, { mode: "major" });
  await play(env, id(2), 2, { mode: "famous", scores: [2] });
  assert.deepEqual((await read(env)).groups[0].members[1].cards, {}, "no regular nine, no card");
});

test("rounds from before a member joined stay private", async () => {
  const env = setup();
  for (const d of [-1, 0, 1]) await play(env, id(1), 2, { day: ymd(d) });
  const days = async (code) => Object.keys((await read(env, { code, day: ymd(1) })).groups[0].members[0].cards);
  for (const [i, first] of [-1, 0, 1].entries()) {
    await join(env, id(1), "Sunny", { code: codeOf(i), day: ymd(first) });
    assert.deepEqual(await days(codeOf(i)), [-1, 0, 1].filter((d) => d >= first).map(ymd), `joined on day ${first}`);
  }
});

test("the caller's groups come by code, and the one they only look at comes last", async () => {
  const env = setup();
  for (const code of ["m00000000000", "b00000000000", "z00000000000"]) await join(env, id(1), "Sunny", { code });
  await join(env, id(2), "Mike", { code: "a00000000000" });
  const seen = async (code) => (await ask(env, "/groups", { player: id(1), code })).groups.map((g) => [g.code[0], g.joined, names(g)]);
  const own = [["b", true, ["Sunny"]], ["m", true, ["Sunny"]], ["z", true, ["Sunny"]]];
  assert.deepEqual(await seen("a00000000000"), [...own, ["a", false, ["Mike"]]]);
  assert.deepEqual(await seen("m00000000000"), own);
  assert.deepEqual(await seen("c00000000000"), [...own, ["c", false, []]]);
  assert.deepEqual(await seen(undefined), own);
});

test("somebody with only the link sees the group, is nobody in it, and leaves no trace", async () => {
  const env = setup();
  await play(env, id(1));
  await join(env, id(1), "Sunny");
  await join(env, id(1), "Sunny", { code: codeOf(1) });
  const before = dump(env);
  const res = await call(env, "/groups", { day: ymd(), code: CODE });
  assert.deepEqual(await res.json(), { groups: [{ code: CODE, joined: false, members: [{ name: "Sunny", you: false, cards: { [ymd()]: card(2) } }] }] });
  assert.equal(res.headers.get("set-cookie"), null);
  assert.deepEqual(await read(env, { code: codeOf(2) }), { groups: [{ code: codeOf(2), joined: false, members: [] }] });
  for (const nothing of [{ code: undefined }, { code: null, player: null }]) assert.deepEqual(await read(env, nothing), { groups: [] });
  assert.equal(dump(env), before);
  for (const path of ["/join", "/leave"]) assert.equal((await call(env, path, { day: ymd(), code: CODE, name: "Mike" })).status, 400, path);
});

test("the cookie's player wins over the body's on every path", async () => {
  const env = setup(), mine = { cookie: cookieOf(id(1)) };
  await join(env, id(2), "Mike");
  await ask(env, "/join", { player: id(2), code: CODE, name: "Sunny" }, mine);
  assert.deepEqual(members(env), [[CODE, id(2), "Mike"], [CODE, id(1), "Sunny"]]);
  for (const player of [id(2), "bad", undefined]) {
    const { groups: [group] } = await ask(env, "/groups", { player }, mine);
    assert.deepEqual(group.members.map((m) => m.you), [false, true]);
  }
  await ask(env, "/leave", { player: id(2), code: CODE }, mine);
  assert.deepEqual(members(env), [[CODE, id(2), "Mike"]]);
});

test("a round's answer lists the player's groups by code", async () => {
  const env = setup();
  assert.deepEqual((await play(env, id(1))).groups, []);
  for (const i of [2, 1, 3]) await join(env, id(1), "Sunny", { code: codeOf(i) });
  await join(env, id(2), "Mike", { code: codeOf(4) });
  assert.deepEqual((await play(env, id(1))).groups, [1, 2, 3].map(codeOf));
});

// ---------------------------------------------------------------- leaving

test("leaving takes the name out of that group alone, and twice is the same as once", async () => {
  const env = setup();
  await join(env, id(1), "Sunny");
  await join(env, id(1), "Sunny", { code: codeOf(1) });
  await join(env, id(2), "Mike");
  for (const time of ["once", "twice"]) {
    const { groups } = await ask(env, "/leave", { player: id(1), code: CODE });
    assert.deepEqual(groups.map((g) => [g.code, g.joined, names(g)]), [[codeOf(1), true, ["Sunny"]], [CODE, false, ["Mike"]]], time);
  }
  assert.deepEqual(members(env), [[codeOf(1), id(1), "Sunny"], [CODE, id(2), "Mike"]]);
});

test("forget deletes the player's names in every group, and counts rounds only", async () => {
  const env = setup();
  await play(env, id(1));
  for (const code of [CODE, codeOf(1), codeOf(2)]) await join(env, id(1), "Sunny", { code });
  await join(env, id(2), "Mike");
  env.DB.failAt = 1;
  assert.equal((await call(env, "/forget", { player: id(1) })).status, 503);
  env.DB.failAt = -1;
  assert.equal((await play(env, id(1))).counted, false, "half a forget took the round and left the names");
  assert.deepEqual(await ask(env, "/forget", { player: id(1) }), { forgotten: 1 });
  assert.deepEqual(members(env), [[CODE, id(2), "Mike"]]);
  assert.ok(!dump(env).includes(id(1)));
  await join(env, id(3), "Ann");
  assert.deepEqual(await ask(env, "/forget", { player: id(3) }), { forgotten: 0 });
  assert.deepEqual(members(env), [[CODE, id(2), "Mike"]]);
});

// ---------------------------------------------------------------- the caps

test("a group holds 100, and a member of a full one can still change their name", async () => {
  const env = setup();
  for (let i = 0; i < 100; i++) assert.equal((await join(env, id(i), `P${i}`)).groups[0].joined, true);
  const before = dump(env);
  const { groups: [full] } = await join(env, id(100), "Late");
  assert.deepEqual([full.joined, full.members.length, names(full).includes("Late")], [false, 100, false]);
  assert.equal(dump(env), before);
  const { groups: [renamed] } = await join(env, id(4), "New name");
  assert.deepEqual([renamed.joined, renamed.members.length, names(renamed)[4]], [true, 100, "New name"]);
  await ask(env, "/leave", { player: id(0), code: CODE });
  assert.equal((await join(env, id(100), "Late")).groups[0].joined, true);
  assert.equal(inGroup(env, CODE), 100);
});

test("a player is in 10 groups at most", async () => {
  const env = setup();
  for (let i = 0; i < 10; i++) assert.ok((await join(env, id(1), "Sunny", { code: codeOf(i) })).groups.every((g) => g.joined));
  const before = dump(env);
  const { groups } = await join(env, id(1), "Sunny", { code: codeOf(10) });
  assert.deepEqual(groups.map((g) => g.joined), [...Array(10).fill(true), false]);
  assert.deepEqual(groups[10], { code: codeOf(10), joined: false, members: [] });
  assert.equal(dump(env), before);
  assert.equal(names((await join(env, id(1), "New name", { code: codeOf(5) })).groups[5])[0], "New name");
  await ask(env, "/leave", { player: id(1), code: codeOf(0) });
  assert.equal((await join(env, id(1), "Sunny", { code: codeOf(10) })).groups.length, 10);
});

test("both caps hold when many join at once", async () => {
  const env = setup();
  for (let i = 0; i < 98; i++) await join(env, id(i), `P${i}`);
  const late = await Promise.all([130, 131, 132, 133, 134].map((i) => join(env, id(i), `P${i}`)));
  assert.equal(late.filter((a) => a.groups[0].joined).length, 2);
  assert.equal(inGroup(env, CODE), 100);
  await Promise.all(Array.from({ length: 15 }, (_, i) => join(env, id(199), "Sunny", { code: codeOf(i) })));
  assert.equal((await ask(env, "/groups", { player: id(199) })).groups.length, 10);
});

// ---------------------------------------------------------------- what a caller may send

test("a name keeps the letters of any script, with one space between words", async () => {
  const env = setup();
  for (const [typed, kept] of [
    ["  Big   Mike ", "Big Mike"], ["J.R. O'Neil-Ray", "J.R. O'Neil-Ray"], ["D’Arcy", "D’Arcy"], ["7", "7"], ["Łukasz", "Łukasz"],
    ["Jose\u0301", "José"], ["सनी", "सनी"], ["二郎", "二郎"], ["محمد ٣", "محمد ٣"], ["a".repeat(16), "a".repeat(16)],
    ["\u{20000}".repeat(16), "\u{20000}".repeat(16)], ["e\u0301".repeat(16), "é".repeat(16)], [`  ${"a  ".repeat(8)}  `, "a a a a a a a a"],
  ]) {
    assert.equal(names((await join(env, id(1), typed)).groups[0])[0], kept, JSON.stringify(typed));
  }
});

test("any other name is refused, and nothing is stored", async () => {
  const env = setup();
  for (const name of [
    "", " ", ".", "- '", "a".repeat(17), "\u{20000}".repeat(17), "\u0301", "<b>", "a<b", "a>b", "a&b", 'a"b', "a`b", "a/b", "a@b", "a_b", "a,b", "a!", "a\\b", "a(b)",
    "a\nb", "a\n", "\ta", "a\u0000", "a\u007fb", "a\u00a0b", "a\u2003b", "a\u200bb", "a\u200db", "a\u200eb", "a\u202eb", "a\u2066b", "a\u00adb", "\ufeffa",
    "\u3164", "a\u3164", "\u115fa", "a\uffa0", "a\u034f", "a\ufe0f", "a\u{e0041}", "a\u{e0100}", "a\ud83d", "⛳", "Mike 🏌", "½", "Ⅷ", "a—b",
    undefined, null, 7, true, ["Mike"], { name: "Mike" },
  ]) {
    assert.equal((await call(env, "/join", { day: ymd(), player: id(1), code: CODE, name })).status, 400, JSON.stringify(name));
  }
  assert.deepEqual(members(env), []);
});

test("a code is 12 small letters and digits, and the day is open, on every path", async () => {
  const env = setup();
  await join(env, id(1), "Sunny");
  const before = dump(env);
  const good = { day: ymd(), player: id(1), code: CODE, name: "Mike" };
  const codes = ["", "k3j9xqm2lrt", `${CODE}a`, CODE.toUpperCase(), `${CODE}\n`, "k3j9xqm2lrt-", "k3j9 qm2lrt8", "é3j9xqm2lrt8", "%".repeat(12), 123456789012, [CODE], true];
  const days = [ymd(-2), ymd(2), "20270230", Number(ymd()), new Date().toISOString().slice(0, 10), [ymd()], "", null, undefined];
  const bad = [...codes.map((code) => ({ ...good, code })), ...days.map((day) => ({ ...good, day })), ...["abc", "a".repeat(65), "<b>", 7, [id(1)]].map((player) => ({ ...good, player }))];
  for (const path of PATHS) {
    for (const body of bad) assert.equal((await call(env, path, body)).status, 400, `${path} ${JSON.stringify(body)}`);
    for (const d of [-1, 1]) assert.equal((await call(env, path, { ...good, day: ymd(d), code: codeOf(1) })).status, 200);
    await ask(env, "/leave", { player: id(1), code: codeOf(1) });
  }
  for (const path of ["/join", "/leave"]) for (const code of [undefined, null]) assert.equal((await call(env, path, { ...good, code })).status, 400);
  assert.equal(dump(env), before);
});

test("the group paths take JSON as text, so a browser sends it without asking first, and still from the site alone", async () => {
  const env = setup(), body = { day: ymd(), code: CODE, player: id(1), name: "Sunny" };
  for (const path of ["/join", "/groups", "/leave"]) for (const type of ["text/plain;charset=UTF-8", "application/json"]) assert.equal((await call(env, path, body, { type })).status, 200, `${path} ${type}`);
  const before = dump(env);
  for (const path of PATHS) {
    assert.equal((await call(env, path, body, { type: "text/plain", origin: "https://evil.example" })).status, 403);
    assert.equal((await call(env, path, body, { type: "application/x-www-form-urlencoded" })).status, 400);
  }
  for (const path of ["/round", "/forget"]) assert.equal((await call(env, path, body, { type: "text/plain" })).status, 400);
  assert.equal(dump(env), before);
});

test("only the site may call, and only with POST", async () => {
  const env = setup(), body = { day: ymd(), player: id(1), code: CODE, name: "Sunny" };
  for (const path of PATHS) {
    for (const origin of ["https://example.com", "null", `${SITE}.evil.com`, "http://localhost:8080"]) {
      const res = await call(env, path, body, { origin });
      assert.deepEqual([res.status, res.headers.get("access-control-allow-origin")], [403, null], `${path} ${origin}`);
    }
    assert.equal((await call(env, path, undefined, { method: "GET" })).status, 405);
    const preflight = await call(env, path, undefined, { method: "OPTIONS" });
    assert.deepEqual([preflight.status, preflight.headers.get("access-control-allow-origin")], [204, SITE]);
  }
  assert.deepEqual(env.DB.asked, []);
});

// ---------------------------------------------------------------- what stays inside

test("no answer, error or log line holds a player's id", async (t) => {
  const lines = [];
  for (const level of ["log", "info", "warn", "error", "debug"]) t.mock.method(console, level, (...a) => lines.push(a));
  const env = setup(), full = { limit: async () => ({ success: false }) };
  await play(env, id(1));
  await join(env, id(1), "Sunny");
  const broken = setup();
  broken.DB.failAt = 0;
  for (const path of PATHS) {
    for (const [e, over] of [[env, {}], [env, { player: id(1) }], [env, { code: "x" }], [env, { player: `${id(2)}!` }], [env, { name: id(2) }], [broken, {}], [setup({ GROUP_LIMITER: full }), {}]]) {
      const res = await call(e, path, { day: ymd(), player: id(2), code: CODE, name: "Mike", ...over });
      const text = (await res.text()) + JSON.stringify([...res.headers].filter(([name]) => name !== "set-cookie"));
      assert.doesNotMatch(text, /player-|0000/, `${path} ${JSON.stringify(over)}`);
    }
  }
  const { groups: [group] } = await read(env, { player: id(1) });
  for (const member of group.members) assert.deepEqual(Object.keys(member), ["name", "you", "cards"]);
  assert.deepEqual(lines, []);
});

test("the group paths have a limit of their own, by address", async () => {
  const counted = [];
  const limiter = (name, success) => ({ limit: async ({ key }) => { counted.push(`${name} ${key}`); return { success }; } });
  const body = { day: ymd(), player: id(1), code: CODE, name: "Sunny", mode: "regular", scores: Array(9).fill(2) };
  const all = async (env) => Object.fromEntries(await Promise.all([...PATHS, "/round", "/forget"].map(async (path) => [path, (await call(env, path, body)).status])));
  const env = setup({ LIMITER: limiter("LIMITER", false), GROUP_LIMITER: limiter("GROUP_LIMITER", true) });
  assert.deepEqual(await all(env), { "/groups": 200, "/join": 200, "/leave": 200, "/round": 429, "/forget": 429 });
  assert.deepEqual(counted.sort(), [...Array(3).fill("GROUP_LIMITER 203.0.113.77"), ...Array(2).fill("LIMITER 203.0.113.77")]);
  const other = setup({ LIMITER: limiter("LIMITER", true), GROUP_LIMITER: limiter("GROUP_LIMITER", false) });
  assert.deepEqual(await all(other), { "/groups": 429, "/join": 429, "/leave": 429, "/round": 200, "/forget": 200 });
});

test("without a group limiter, or with one that fails, the group still works", async () => {
  for (const GROUP_LIMITER of [undefined, { limit: async () => { throw new Error("not on this plan"); } }]) {
    const env = setup({ GROUP_LIMITER, LIMITER: { limit: async () => assert.fail("spent the limit of /round") } });
    assert.equal((await join(env, id(1), "Sunny")).groups[0].joined, true);
  }
});

test("the settings give the group paths 60 calls a minute, counted apart", () => {
  const text = readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, "");
  const [round, group] = ["LIMITER", "GROUP_LIMITER"].map((name) => JSON.parse(text).ratelimits.find((r) => r.name === name));
  assert.deepEqual([round.simple, group.simple], [{ limit: 10, period: 60 }, { limit: 60, period: 60 }]);
  assert.notEqual(round.namespace_id, group.namespace_id);
});

test("a database fault gives a plain 503 and stores nothing", async () => {
  const env = setup();
  await join(env, id(1), "Sunny");
  const before = dump(env);
  for (const [path, steps] of [["/groups", [0]], ["/join", [0, 1, 2]], ["/leave", [0, 1]]]) {
    for (const step of steps) {
      env.DB.failAt = step;
      const res = await call(env, path, { day: ymd(), player: id(1), code: CODE, name: "Mike" });
      assert.deepEqual([res.status, await res.json(), res.headers.get("set-cookie")], [503, { error: "try again later" }, null], `${path} ${step}`);
      assert.equal(res.headers.get("access-control-allow-origin"), SITE);
    }
  }
  assert.equal(dump(env), before);
});

test("no call reads a whole table, and a board reads the members' rows and nothing else", async () => {
  const env = setup(), plan = (sql) => env.DB.db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all().map((p) => p.detail);
  await play(env, id(1));
  await join(env, id(1), "Sunny");
  await ask(env, "/leave", { player: id(1), code: CODE });
  await ask(env, "/forget", { player: id(1) });
  const all = env.DB.asked.flatMap(plan);
  assert.ok(!all.some((s) => /^SCAN (members|rounds|summary|pending)/.test(s)), all.join("\n"));
  env.DB.asked.length = 0;
  await read(env);
  const board = env.DB.asked.flatMap(plan), tables = board.filter((s) => /^(SEARCH|SCAN) (?!mine|CONSTANT)/.test(s));
  assert.equal(tables.length, 2, board.join("\n"));
  assert.match(tables[0], /^SEARCH members USING .*members_by_player \(player=\?\)/);
  assert.match(tables[1], /^SEARCH m USING PRIMARY KEY \(code=\?\)/);
  assert.ok(!board.some((s) => /ORDER BY/.test(s)), board.join("\n")); // a sort reads every row again
});

/** The same numbers on each run. */
function dice(seed) {
  return (n) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 2 ** 32) * n);
  };
}

// A member's row repeats cards that rounds holds. Whatever happened, and in whatever order, the two must agree.
test("after any history each board is what the rounds say", async (t) => {
  const START = Date.UTC(2027, 0, 20, 12);
  t.mock.timers.enable({ apis: ["Date"], now: START });
  let boards = 0, cards = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const env = setup(), roll = dice(seed), who = () => id(roll(5)), group = () => codeOf(roll(3));
    t.mock.timers.setTime(START);
    for (let move = 0; move < 120; move++) {
      const day = ymd(roll(3) - 1), player = who(), what = roll(20);
      if (what < 9) await call(env, "/round", { day, mode: what < 7 ? "regular" : "major", scores: Array.from({ length: 9 }, () => 1 + roll(4)), player });
      else if (what < 13) await join(env, player, "Sunny", { day, code: group() });
      else if (what < 15) await ask(env, "/leave", { day, player, code: group() });
      else if (what === 15) await ask(env, "/forget", { player });
      else t.mock.timers.setTime(Date.now() + [1, 1, 1, 9][what - 16] * 864e5);
      const rows = env.DB.db.prepare("SELECT * FROM members ORDER BY place").all();
      const wanted = env.DB.db.prepare("SELECT day, scores FROM rounds WHERE player = ? AND mode = 'regular' AND day >= ? AND day BETWEEN ? AND ? ORDER BY day");
      for (const off of [-1, 0, 1]) for (const code of [0, 1, 2].map(codeOf)) {
        const { groups: [board] } = await read(env, { code, day: ymd(off) });
        const want = rows.filter((m) => m.code === code).map((m) => Object.fromEntries(wanted.all(m.player, m.since, ymd(off - 7), ymd(off)).map((w) => [w.day, w.scores])));
        assert.deepEqual(board.members.map((m) => m.cards), want, `seed ${seed}, move ${move}, ${code} on ${ymd(off)}`);
        boards++;
        cards += want.reduce((n, c) => n + Object.keys(c).length, 0);
      }
      assert.ok(rows.every((m) => Object.keys(JSON.parse(m.cards)).length <= 12), "a row keeps cards for ever");
    }
  }
  assert.ok(boards > 10_000 && cards > 10_000, `${boards} boards and ${cards} cards are too few to tell`);
});
