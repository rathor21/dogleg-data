// The player's hands: what a pull means, how to call it off, and how much room the thumb has. CONTRACT.md, "The hands".
//
//   node --test site/nine-greens/tests/pull.test.mjs
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { beforeEach, test } from "node:test";

import * as G from "../greens.js";
import * as Hands from "../pull.js";

const { FT, IN } = G, NEW = G.rulesFor?.("20991231"), OLD = G.rulesFor?.("20261230"), H = 398, L = 14 * FT, ROWS = [["row 1", OLD], ["the newest row", NEW]];
const { listen } = Hands;
const aimOf = (right, back, rules, l = L, height = H) => Hands.pullAim({ right, back, height, L: l, rules });

// ---------------------------------------------------------------- the formula

test("row 1 aims as the first release did", () => {
  for (const l of [1.2, 4.3, 10.7, 19.5]) for (const height of [224, 398, 516]) for (let right = -120; right <= 120; right += 15) for (let back = -20; back <= 320; back += 17) {
    const px = Math.hypot(right, back), got = aimOf(right, back, OLD, l, height);
    if (back <= 5 || px < 10) assert.equal(got, null);
    else assert.ok(Math.abs(got.a + Math.atan2(right, back) * 0.6) < 1e-9 && Math.abs(got.m - Math.min(2.8 * l + 1, px / (height * 0.22) * l)) < 1e-9, `${right}, ${back}`);
  }
});

for (const [name, rules] of ROWS) test(`a pull is a putt anyone can predict, ${name}`, () => {
  for (const ft of [3, 8, 14, 25, 35, 64]) {
    let last = 0;
    for (let back = 40; back <= 300; back += 4) {
      const got = aimOf(0, back, rules, ft * FT);
      assert.ok(Math.abs(got.a) < 1e-9, "a straight pull aims to the side");
      assert.ok(got.m >= last && Number.isFinite(got.m), `${ft} ft: a farther pull is a shorter putt at ${back} px`);
      last = got.m;
    }
    const at = (x) => aimOf(x, 100, rules, ft * FT).a;
    for (let x = 2; x <= 100; x += 2) {
      assert.ok(Math.abs(at(x) + at(-x)) < 1e-9, "left and right differ");
      assert.ok(Math.abs(at(x)) > Math.abs(at(x - 2)), `${ft} ft: more thumb, less aim at ${x} px`);
    }
    assert.ok(Math.abs(at(100)) * ft * 12 > 60 * ft / 25, `${ft} ft: the line cannot turn far enough for a big break`);
  }
});

const DIR = new URL("../data/", import.meta.url), nineOf = async (f) => G.decodeNine(JSON.parse(readFileSync(new URL(f, DIR), "utf8")));
for (const [name, rules] of ROWS) test(`a pull inside the view reaches every first putt of the game, ${name}`, async () => {
  for (const f of readdirSync(DIR).filter((n) => !/^(days|famous)\.json$/.test(n))) for (const hole of (await nineOf(f)).holes) for (const [mode, { ball, hole: at }] of Object.entries(hole.putts)) {
    const row = mode === "major" ? mode : "regular", stimp = rules.stimp[row], v = G.solve(hole, ball, at, stimp, rules.cup[row]);
    if (!v) continue;
    const m = ((Math.hypot(...v) / G.dotSpeed(0, stimp)) ** 2 - 1) * FT, l = Math.hypot(at[0] - ball[0], at[1] - ball[1]);
    for (const height of [224, H]) assert.ok(aimOf(0, 0.75 * height, rules, l, height).m >= m, `${f} ${hole.number} ${mode}: the dot has to reach ${(m / FT).toFixed(0)} ft from ${(l / FT).toFixed(0)}, view ${height} px tall`);
  }
});

test("the thumb has room on long putts", async () => {
  const files = readdirSync(DIR).filter((f) => /-(front|back)\.json$/.test(f)), stimp = NEW.stimp.regular, cup = NEW.cup.regular;
  assert.equal(files.length, 28);
  const nines = await Promise.all(files.map(nineOf));
  for (const [ft, k, least] of [[14, 1, 8], [25, 3, 5]]) {
    const rooms = [];
    for (const { holes: { [k]: hole } } of nines) {
      const { ball, hole: at } = hole.putts.regular, v = G.solve(hole, ball, at, stimp, cup), dx = at[0] - ball[0], dy = at[1] - ball[1], l = Math.hypot(dx, dy), line = Math.atan2(dy, dx);
      const a = Math.atan(G.breakIn(ball, at, v) * IN / l), m = ((Math.hypot(...v) / G.dotSpeed(0, stimp)) ** 2 - 1) * FT;
      // The thumb travel that means this putt, found through the formula itself.
      const seek = (lo, hi, low) => { for (let n = 0; n < 40; n++) { const mid = (lo + hi) / 2; if (low(mid)) lo = mid; else hi = mid; } return (lo + hi) / 2; };
      let right = 0, back = 90;
      for (let n = 0; n < 5; n++) {
        back = seek(6, 500, (y) => (aimOf(right, y, NEW, l)?.m ?? 0) < m);
        right = seek(-300, 300, (x) => aimOf(x, back, NEW, l).a > a);
      }
      const drops = (x) => { const hit = aimOf(right + x, back, NEW, l), s = G.dotSpeed(hit.m / FT, stimp); return G.roll(hole, ball, [s * Math.cos(line + hit.a), s * Math.sin(line + hit.a)], at, stimp, cup).holed; };
      const edge = (way) => { let d = 0; while (d < 40 && drops(way * (d + 0.2))) d += 0.2; return d; };
      rooms.push(edge(1) + edge(-1));
    }
    const mean = rooms.reduce((x, y) => x + y, 0) / rooms.length;
    assert.ok(mean >= least, `${ft} ft: ${mean.toFixed(1)} px of room, and the target is ${least}`);
  }
});

// ---------------------------------------------------------------- the page's side of it

let canvas, seen, open;
class Canvas extends EventTarget {
  setPointerCapture() {}
  releasePointerCapture() {}
  hasPointerCapture() { return true; }
  getBoundingClientRect() { return { left: 0, top: 0, right: 358, bottom: H, width: 358, height: H, x: 0, y: 0 }; }
  focus() {}
}
beforeEach(() => {
  canvas = new Canvas();
  seen = { putts: [], shorts: 0, cancels: 0, aims: [] };
  open = true;
});
const watchHands = (rules) => listen(canvas, {
  view: () => (open ? { cam: { L, ux: 1, uy: 0 }, height: H, rules } : null),
  onAim: (aim) => seen.aims.push(aim), onPutt: (aim) => seen.putts.push(aim), onShort: () => { seen.shorts++; }, onCancel: () => { seen.cancels++; },
});
const fire = (type, more) => canvas.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), more));
const rest = (ms) => new Promise((done) => setTimeout(done, ms));
/** A thumb that goes through these points, four small moves to each, and stays a moment before it lifts. */
async function pull(points, last = "pointerup") {
  const at = { pointerId: 1, isPrimary: true, button: 0, buttons: 1, pointerType: "touch" }, start = [180, 120];
  fire("pointerdown", { ...at, clientX: start[0], clientY: start[1] });
  let [x, y] = [0, 0];
  for (const [tx, ty] of points) {
    for (let n = 1; n <= 4; n++) { fire("pointermove", { ...at, clientX: start[0] + x + (tx - x) * n / 4, clientY: start[1] + y + (ty - y) * n / 4 }); await rest(8); }
    [x, y] = [tx, ty];
  }
  for (let n = 0; n < 4; n++) { fire("pointermove", { ...at, clientX: start[0] + x, clientY: start[1] + y }); await rest(20); }
  if (last) fire(last, { ...at, buttons: 0, clientX: start[0] + x, clientY: start[1] + y });
}

for (const [name, rules] of ROWS) {
  test(`letting go hits the putt the thumb showed, ${name}`, async () => {
    watchHands(rules);
    await pull([[0, 60], [25, 100]]);
    assert.equal(seen.putts.length, 1);
    const [{ a, m }] = seen.putts, want = aimOf(-25, 100, rules);
    assert.ok(a > 0, "the thumb went right, so the line goes left");
    assert.ok(Math.abs(a - want.a) < 0.02 * Math.abs(want.a) + 1e-9 && Math.abs(m - want.m) < 0.02 * want.m, `${a}, ${m} is not ${want.a}, ${want.m}`);
    assert.equal(seen.aims.at(-1), null);
  });

  test(`back to where the thumb began is no putt, ${name}`, async () => {
    watchHands(rules);
    await pull([[10, 100], [1, 2]]);
    assert.deepEqual([seen.putts.length, seen.cancels, seen.shorts], [0, 1, 0]);
    await pull([[0, 90]]);
    assert.equal(seen.putts.length, 1, "the next pull is dead");
  });

  test(`a pull the browser takes away is no putt, ${name}`, async () => {
    watchHands(rules);
    await pull([[0, 100]], "pointercancel");
    assert.equal(seen.putts.length, 0);
    assert.equal(seen.aims.at(-1), null);
    fire("pointerup", { pointerId: 1, isPrimary: true, clientX: 180, clientY: 220 });
    assert.equal(seen.putts.length, 0);
  });

  test(`Escape calls off a pull and a keyboard aim, ${name}`, async () => {
    watchHands(rules);
    await pull([[0, 100]], null);
    fire("keydown", { key: "Escape" });
    fire("pointerup", { pointerId: 1, isPrimary: true, clientX: 180, clientY: 220 });
    assert.deepEqual([seen.putts.length, seen.cancels], [0, 1]);
    fire("keydown", { key: "ArrowLeft" });
    fire("keydown", { key: "Escape" });
    assert.deepEqual([seen.putts.length, seen.cancels, seen.aims.at(-1)], [0, 2, null]);
    fire("keydown", { key: "Escape" });
    assert.equal(seen.cancels, 2, "with nothing up there is nothing to call off");
  });

  test(`a second finger does not putt, ${name}`, async () => {
    watchHands(rules);
    await pull([[0, 100]], null);
    fire("pointerup", { pointerId: 2, isPrimary: false, clientX: 20, clientY: 20 });
    assert.equal(seen.putts.length, 0);
  });

  test(`a touch that hardly moves says to pull farther, ${name}`, async () => {
    watchHands(rules);
    await pull([[0, 6]]);
    assert.deepEqual([seen.putts.length, seen.shorts, seen.cancels], [0, 1, 0]);
  });

  test(`the keyboard aims and putts, ${name}`, () => {
    watchHands(rules);
    for (const key of ["Enter", "ArrowLeft", "ArrowLeft", "ArrowUp"]) fire("keydown", { key });
    assert.ok(seen.aims.at(-1).a > 0 && seen.aims.at(-1).m > L);
    fire("keydown", { key: "Enter", repeat: true });
    assert.equal(seen.putts.length, 0, "a held key hit the putt");
    fire("keydown", { key: "Enter" });
    assert.equal(seen.putts.length, 1);
  });
}

test("nothing happens while no putt may be hit", async () => {
  watchHands(NEW);
  open = false;
  await pull([[0, 100]]);
  fire("keydown", { key: "Enter" });
  assert.deepEqual([seen.putts.length, seen.shorts], [0, 0]);
});
