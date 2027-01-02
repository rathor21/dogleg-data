// The clip of a putt: which one it is, what it says, and the file. Run with: node --test site/nine-greens/tests/clip.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { loadGame } from "../course.js";
import { FT, LENGTHS, decodeNine, dotSpeed, gameRules, roll, rulesFor, solve } from "../greens.js";
import { film } from "../film.js";
import { clipWords, highlight } from "../highlight.js";
import { mp4 } from "../mp4.js";
import { nearCup } from "../rolling.js";
import { pack, unpack } from "../theirs.js";

const json = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), "utf8"));
const DAY = "20270106", entry = json("days").days.find((d) => d.date === DAY), rules = rulesFor(DAY);
const games = Object.fromEntries(await Promise.all(["regular", "major"].map(async (mode) => [mode, { holes: (await decodeNine(json(entry[mode]))).holes, lengths: LENGTHS[mode] }])));

/** A hole as play.js keeps it: the putt that goes in, or one with `pace` of it. */
function kept(mode, k, pace = 1) {
  const hole = games[mode].holes[k], { ball, hole: cup } = hole.putts[mode], row = gameRules(rules, mode), v = solve(hole, ball, cup, row.stimp, row.cup);
  const p = pack({ a: Math.atan2(v[1], v[0]), m: pace * ((Math.hypot(...v) / dotSpeed(0, row.stimp)) ** 2 - 1) * FT }, ball, cup), hand = unpack(p, ball, cup), s = dotSpeed(hand.m / FT, row.stimp);
  const r = roll(hole, ball, [s * Math.cos(hand.a), s * Math.sin(hand.a)], cup, row.stimp, row.cup);
  return { holed: r.holed, x: r.end[0] - cup[0], y: r.end[1] - cup[1], ft: games[mode].lengths[k], p, n: r.holed ? 1 : 2, end: r.end };
}
const pick = (mode, holes) => highlight({ mode, nine: games[mode], holes, rules });

test("the longest putt holed, rolled to where it went", () => {
  for (const mode of ["regular", "major"]) {
    const holes = Array.from({ length: 9 }, (_, k) => kept(mode, k, k % 2 ? 1 : 0.5)), got = pick(mode, holes), longest = Math.max(...holes.filter((h) => h.holed).map((h) => h.ft));
    assert.ok(holes.some((h) => h.holed) && holes.some((h) => !h.holed));
    assert.ok(got.holed && got.ft === longest, `${got.ft} of ${longest}`);
    assert.deepEqual(got.end, holes[got.k].end);
  }
});

test("no putt holed: the one that stopped nearest the cup", () => {
  const holes = Array.from({ length: 9 }, (_, k) => kept("regular", k, 0.3 + k * 0.05)), got = pick("regular", holes);
  assert.ok(holes.every((h) => !h.holed) && !got.holed);
  assert.equal(got.k, holes.map((h) => Math.hypot(h.x, h.y)).reduce((best, v, k, all) => (v < all[best] ? k : best), 0));
});

test("a putt the browser did not keep, or that ends another way here, is passed over", () => {
  const holes = Array.from({ length: 9 }, (_, k) => kept("regular", k)), best = pick("regular", holes).k;
  const without = (change) => pick("regular", holes.map((h, k) => (k === best ? { ...h, ...change } : h)));
  for (const change of [{ p: undefined }, { p: "<b>abc" }, { p: kept("regular", best, 0.4).p }, { ft: 99 }]) {
    const got = without(change);
    assert.ok(got && got.k !== best && got.holed, JSON.stringify(change));
  }
  assert.equal(pick("regular", holes.map(({ p, ...h }) => h)), null);
  assert.equal(pick("regular", []), null);
});

test("the words keep the end open until the ball has stopped", () => {
  const hole = { course: "Cog Hill", number: 4 }, of = (more, at = { mode: "regular", day: "January 6" }) => clipWords({ k: 3, hole, holed: true, ft: 25, left: 0, ...more }, at);
  assert.deepEqual(of({}), { before: "25 feet to the hole", after: "I holed a 25-footer", where: "Cog Hill, January 6" });
  assert.equal(of({ ft: 8 }).after, "I holed an 8-footer");
  assert.equal(of({ holed: false, left: 0.1016 }).after, "I left it 4 inches away");
  const famous = { ...hole, famous: { player: "J.J. Spaun", course: "Oakmont" } };
  assert.deepEqual(of({ hole: famous, ft: 64 }), { before: "J.J. Spaun’s 64-footer", after: "I holed J.J. Spaun’s 64-footer", where: "Oakmont, January 6" });
});

/** The boxes of a file as { name: [start of its body, end] }, those inside other boxes too. */
function boxes(b, from = 0, to = b.length, found = {}) {
  const view = new DataView(b.buffer, b.byteOffset);
  for (let at = from; at < to;) {
    const size = view.getUint32(at), name = String.fromCharCode(...b.subarray(at + 4, at + 8));
    assert.ok(size >= 8 && at + size <= to, `${name} leaves its parent`);
    found[name] = [at + 8, at + size];
    if (["moov", "trak", "mdia", "minf", "stbl", "dinf"].includes(name)) boxes(b, at + 8, at + size, found);
    at += size;
  }
  return found;
}

test("the file: every frame where the index says, and the index first", () => {
  const frames = Array.from({ length: 70 }, (_, k) => ({ data: new Uint8Array(5 + k % 7).fill(k), key: k % 60 === 0 }));
  const file = mp4({ frames, avcC: Uint8Array.of(1, 66, 192, 40), width: 1080, height: 1350, fps: 30, colorSpace: { primaries: "bt709", transfer: "bt709", matrix: "bt709", fullRange: false } });
  const at = boxes(file), view = new DataView(file.buffer), n = (name, k) => view.getUint32(at[name][0] + 4 * k);
  assert.ok(at.moov[0] < at.mdat[0], "a message app starts before it has the whole file");
  assert.equal(n("stsz", 2), 70);
  let from = n("stco", 2);
  assert.equal(from, at.mdat[0]);
  frames.forEach(({ data }, k) => {
    assert.equal(n("stsz", 3 + k), data.length);
    assert.deepEqual(file.subarray(from, from + data.length), data);
    from += data.length;
  });
  assert.equal(from, file.length);
  assert.deepEqual([n("stss", 1), n("stss", 2), n("stss", 3)], [2, 1, 61]);
  assert.equal(n("mvhd", 4) / n("mvhd", 3), 70 / 30, "seconds");
});

/** Stands in for the canvas and the encoder of a browser. The encoder is done with a frame at once, and the page hears so in its next turn, as in a real one. Counts the grounds painted, the frames encoded, and the times the film was drawn on while a frame of its own still showed it. */
function browser() {
  const seen = { grounds: 0, frames: [], copies: 0 }, open = new Set();
  const context = (canvas) => new Proxy({ canvas, createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), measureText: () => ({ width: 500 }), getTransform: () => ({}) }, {
    get: (of, name) => of[name] ?? ((...a) => {
      if (/^(fill|stroke|drawImage|fillRect|fillText)$/.test(name) && open.size && !canvas.ground) seen.copies++;
      if (name === "drawImage" && !a[0].ground) seen.grounds += a[0].ground = 1;
    }),
  });
  const element = () => { const canvas = { children: [] }; canvas.getContext = () => (canvas.c ??= context(canvas)); return canvas; };
  const fakes = {
    document: { createElement: element, fonts: { load: async () => {} } },
    Path2D: class { moveTo() {} lineTo() {} closePath() {} rect() {} ellipse() {} },
    VideoFrame: class { constructor(from, { timestamp }) { this.timestamp = timestamp; open.add(this); } close() { open.delete(this); } },
    MessageChannel: class { port1 = { close() {} }; port2 = { postMessage: () => setImmediate(() => this.port1.onmessage()) }; }, // in line with the encoder's own
    VideoEncoder: class {
      state = "configured"; encodeQueueSize = 0;
      constructor({ output }) { this.output = output; }
      configure() {}
      encode({ timestamp }, { keyFrame }) {
        const held = {};
        open.add(held);
        this.encodeQueueSize++;
        seen.frames.push(timestamp);
        setImmediate(() => {
          open.delete(held);
          this.encodeQueueSize--;
          this.output({ byteLength: 4, type: keyFrame ? "key" : "delta", copyTo() {} }, { decoderConfig: { description: Uint8Array.of(1, 66, 192, 40) } });
        });
      }
      flush() { return new Promise((done) => { setImmediate(done); }); }
      close() { this.state = "closed"; }
    },
  };
  for (const [name, fake] of Object.entries(fakes)) globalThis[name] = fake;
  return { seen, done() { for (const name of Object.keys(fakes)) delete globalThis[name]; } };
}

test("the film paints a ground once for each view, and never draws on a picture that a frame still shows", async () => {
  for (const [mode, pace] of [["regular", 1], ["major", 1], ["regular", 0.5], ["regular", 0.2]]) {
    const putt = pick(mode, Array.from({ length: 9 }, (_, k) => kept(mode, k, pace))), heard = [];
    globalThis.fetch = async (url) => ({ ok: true, json: async () => JSON.parse(readFileSync(new URL(url), "utf8")) });
    putt.hole = (await loadGame(mode, entry, new Map())).holes[putt.k]; // ready to be drawn
    const { seen, done } = browser();
    try {
      const file = await film({ putt, words: clipWords(putt, { mode, day: "January 6" }), tint: { ball: "#fff", flag: "#c8141e" } }, { video: { width: 1080, height: 1350, framerate: 30 }, heard: (part) => heard.push(part) });
      assert.equal(putt.holed, pace === 1);
      assert.equal(seen.grounds, nearCup(putt.path, putt.cup, putt.holed) ? 2 : 1, `${mode}: grounds painted`);
      assert.equal(seen.copies, 0, `${mode}: draws that make the browser copy the whole canvas first`);
      assert.ok(seen.frames.length > 90 && seen.frames.every((t, k) => t === Math.round(k * 1e6 / 30)), "every frame is a thirtieth of a second after the one before");
      assert.ok(heard.every((v, k) => v <= 1 && v >= (heard[k - 1] ?? 0)) && heard.at(-1) > 0.9, "the bar only goes forward");
      assert.ok(file.size > 0);
    } finally { done(); }
  }
});
