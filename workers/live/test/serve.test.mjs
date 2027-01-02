// The Worker on Cloudflare's local runtime (workerd), with real WebSockets. Takes about
// a minute, most of it waiting for an idle object to leave memory. Needs npx and no account.
//
//   node --test workers/live/test/serve.test.mjs
import assert from "node:assert/strict";
import { after, before, test } from "node:test";

import { newCode } from "../../../site/nine-greens/groups.js";
import { PUTT, Player, SITE, match, serve, sleep } from "./serve.mjs";

const LOCAL = "http://127.0.0.1:8123";
let server;
before(async () => {
  server = await serve({ port: 8797, entry: "test/dev-entry.mjs", vars: [`EXTRA_ORIGINS:${LOCAL}`] });
});
after(() => server?.stop());

const get = (path, headers = {}) => fetch(server.base + path, { headers });
const built = () => server.log().match(/built with \d+ sockets/g) ?? [];

test("/ok answers the site and lets no other page read it", async () => {
  const ok = await get("/ok", { origin: SITE });
  assert.deepEqual([ok.status, await ok.json(), ok.headers.get("access-control-allow-origin")], [200, { ok: true, v: 1 }, SITE]);
  assert.equal((await get("/ok", { origin: "https://example.com" })).headers.get("access-control-allow-origin"), null);
});

test("only the site's pages get in, on a good code, with a WebSocket", async () => {
  const code = newCode();
  for (const [path, origin, status] of [
    [`/match/${code}`, SITE, 426], [`/match/${code}`, "https://example.com", 403], ["/match/SHORT", SITE, 404], [`/match/${code}/x`, SITE, 404], ["/", SITE, 404],
  ]) assert.equal((await get(path, { origin })).status, status, `${path} ${origin}`);
  await assert.rejects(new Player(server.base, code, { origin: "https://example.com" }).opened);
  const local = await new Player(server.base, code, { origin: LOCAL }).join();
  await local.leave();
});

test("two players: a match, a repeat strike, and a rematch", async () => {
  const { players: [a, b], m } = await match(server.base, 2);
  for (const p of [a, b]) {
    const go = p.frames.findIndex((f) => f.t === "go");
    assert.deepEqual([p.frames[go].m, p.frames[go].in, p.frames[go + 1].t, p.frames[go + 1].m], [m, 3000, "room", m]);
  }
  assert.equal(a.frames.find((f) => f.t === "go").seed, b.frames.find((f) => f.t === "go").seed);

  for (let h = 0; h < 5; h++) {
    for (const [by, signs] of [[a, "AAAAA" + h], [b, "BBBBB" + h]]) {
      const heard = Promise.all([a, b].map((p) => p.next("strike")));
      by.strike(m, h, signs);
      for (const { at, ...frame } of await heard) assert.deepEqual(frame, { t: "strike", m, h, seat: by.seat, p: signs });
    }
  }
  const again = a.next("room");
  a.strike(m, 2, "CCCCCC");
  const room = await again;
  assert.equal(room.strikes.length, 10);
  assert.deepEqual(room.strikes[4], [0, 2, "AAAAA2"]);

  const next = b.next("go");
  a.send({ t: "again", m });
  b.send({ t: "again", m });
  assert.ok((await next).m > m);
  await Promise.all([a.leave(), b.leave()]);
});

test("eight players: all strike at once, and a ninth is turned away", async () => {
  const { code, players, m } = await match(server.base, 8);
  assert.deepEqual(players.map((p) => p.seat), [0, 1, 2, 3, 4, 5, 6, 7]);
  const ninth = new Player(server.base, code);
  await ninth.opened;
  const no = ninth.next("no");
  ninth.send({ t: "hi", v: 1, day: ninth.day, key: ninth.key });
  assert.equal((await no).why, "full");
  assert.deepEqual(await ninth.closed, { code: 4000, reason: "full" });

  for (let h = 0; h < 5; h++) {
    const all = players.flatMap((p) => players.map((by) => p.next("strike", (f) => f.h === h && f.seat === by.seat)));
    for (const p of players) p.strike(m, h);
    await Promise.all(all);
  }
  const order = (p) => p.frames.filter((f) => f.t === "strike").map((f) => `${f.h}${f.seat}`).join();
  for (const p of players) assert.equal(order(p), order(players[0]), "everybody hears the same order");
  await Promise.all(players.map((p) => p.leave()));
});

test("a drop in the middle of a hole: the friend plays on, and the key brings seat and putts back", async () => {
  const { code, players: [a, b], m } = await match(server.base, 2);
  const gone = a.next("room", (r) => !r.players[1].here);
  await b.leave();
  await gone;
  a.strike(m, 0);
  await a.next("strike");
  const back = await new Player(server.base, code, { key: b.key }).join();
  const room = back.frames.at(-1);
  assert.deepEqual([room.seat, room.m, room.state, room.strikes], [1, m, "play", [[0, 0, PUTT]]]);
  const heard = a.next("strike");
  back.strike(m, 0);
  assert.equal((await heard).seat, 1);
  await Promise.all([a.leave(), back.leave()]);
});

test("the same key in a second tab takes the seat, and the first is told", async () => {
  const { code, players: [a, b] } = await match(server.base, 2);
  const second = await new Player(server.base, code, { key: b.key }).join();
  assert.equal(second.seat, 1);
  assert.deepEqual(await b.closed, { code: 4000, reason: "moved" });
  await sleep(200);
  assert.equal(a.frames.at(-1).players[1].here, true, "the old socket's end does not empty the seat");
  await Promise.all([a.leave(), second.leave()]);
});

test("bad frames, binary frames and a flood are cut off", async () => {
  const code = newCode();
  for (const bad of ["{", new Uint8Array(4), "x".repeat(600)]) {
    const p = await new Player(server.base, code).join();
    p.ws.send(bad);
    assert.deepEqual(await p.closed, { code: 4000, reason: "bad" });
  }
  const loud = await new Player(server.base, code).join();
  for (let i = 0; i < 60; i++) loud.send({ t: "start" });
  assert.deepEqual(await loud.closed, { code: 4000, reason: "bad" });
});

test("out of memory: the object is thrown away in the middle of a hole, and nobody notices", async () => {
  const before = built().length;
  const { code, players: [a, b], m } = await match(server.base, 2);
  a.strike(m, 0);
  await b.next("strike");
  assert.equal(built().length, before + 1);

  // Workerd drops an idle object after 10 s. A ping is answered without it.
  await sleep(12_000);
  const pong = a.next("pong");
  a.send("ping");
  await pong;
  assert.equal(built().length, before + 1, "the ping woke nothing");

  const heard = a.next("strike");
  b.strike(m, 0, "BBBBBB");
  assert.equal((await heard).p, "BBBBBB");
  assert.deepEqual(built().slice(before), ["built with 0 sockets", "built with 2 sockets"], "the object was built again");
  const room = b.next("room");
  b.strike(m, 0);
  assert.deepEqual((await room).strikes, [[0, 0, PUTT], [1, 0, "BBBBBB"]]);

  // And once more with a closing socket as the thing that wakes it.
  await sleep(12_000);
  const left = a.next("room");
  await b.leave();
  assert.equal((await left).players[1].here, false);
  assert.equal(built().length, before + 3);
  const back = await new Player(server.base, code, { key: b.key }).join();
  assert.deepEqual([back.seat, back.frames.at(-1).strikes.length], [1, 2]);

  // Asleep with one socket: its own closing brings the only copy, and the key still works.
  await back.leave();
  await sleep(12_000);
  await a.leave();
  const last = await new Player(server.base, code, { key: a.key }).join();
  assert.deepEqual([last.seat, last.frames.at(-1).strikes.length], [0, 2]);
  await last.leave();
});

test("no error was printed", () => {
  assert.doesNotMatch(server.log(), /\[ERROR\]|Uncaught|exception/i);
});
